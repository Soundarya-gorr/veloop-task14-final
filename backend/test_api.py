"""Isolated backend API tests. Run: python -m unittest test_api.py -v (from backend/)."""
import os
import unittest

os.environ["DATABASE_URL"] = "sqlite:///:memory:"
os.environ["JWT_SECRET_KEY"] = "test-only-secret-key-with-at-least-32-characters"
os.environ["CLIENT_ORIGIN"] = "http://localhost:5173"

import app as app_module
from app import (
    app, db, initialize_database, User, UserProfileMetadata,
    UserProgress, RewardBalance, Referral,
)
from werkzeug.security import generate_password_hash


class ProfileApiTests(unittest.TestCase):
    def setUp(self):
        with app.app_context():
            db.drop_all()
            initialize_database()
            app_module._auth_attempts.clear()
        app.config.update(TESTING=True)
        self.client = app.test_client()
        response = self.client.post("/register", json={
            "name": "Test User",
            "email": "user@example.test",
            "password": "test-password-123",
        })
        self.assertEqual(response.status_code, 201)
        login = self.client.post("/login", json={
            "email": "user@example.test",
            "password": "test-password-123",
        })
        self.assertEqual(login.status_code, 200)
        self.user_token = login.get_json()["token"]
        self.user_id = login.get_json()["user"]["id"]
        self.user_headers = {"Authorization": f"Bearer {self.user_token}"}

    def create_admin(self):
        with app.app_context():
            admin = User(
                name="Test Admin",
                email="admin@example.test",
                password_hash=generate_password_hash("admin-password-123"),
                role="admin",
            )
            db.session.add(admin)
            db.session.flush()
            db.session.add(UserProfileMetadata(
                user_id=admin.id,
                referral_code="VLPADMIN0001",
                account_status="Active",
            ))
            db.session.add(UserProgress(user_id=admin.id, xp=0))
            db.session.add(RewardBalance(user_id=admin.id))
            db.session.commit()
        response = self.client.post("/login", json={
            "email": "admin@example.test",
            "password": "admin-password-123",
        })
        self.assertEqual(response.status_code, 200)
        return {"Authorization": f"Bearer {response.get_json()['token']}"}

    def test_profile_summary_is_authenticated_and_empty_state_is_real(self):
        no_token = self.client.get("/profile/summary")
        self.assertEqual(no_token.status_code, 401)
        response = self.client.get("/profile/summary", headers=self.user_headers)
        self.assertEqual(response.status_code, 200)
        payload = response.get_json()
        self.assertEqual(payload["profile"]["id"], self.user_id)
        self.assertEqual(payload["rewards"]["ve_balance"], 0)
        self.assertEqual(payload["rewards"]["xp"], 0)
        self.assertEqual(payload["achievements"], [])
        self.assertEqual(payload["recent_activity"], [])
        self.assertEqual(payload["withdrawals"]["total_requests"], 0)
        self.assertEqual(payload["referrals"]["total"], 0)
        self.assertTrue(payload["level_progress"]["configured"])

    def test_regular_user_cannot_access_admin_api(self):
        response = self.client.get("/admin/dashboard", headers=self.user_headers)
        self.assertEqual(response.status_code, 403)

    def test_admin_reward_and_xp_adjustments_are_persisted_and_audited(self):
        admin_headers = self.create_admin()
        reward = self.client.post(
            f"/admin/users/{self.user_id}/rewards",
            headers=admin_headers,
            json={"balance_type": "ve_balance", "amount": 125, "description": "Test credit"},
        )
        self.assertEqual(reward.status_code, 200)
        xp = self.client.post(
            f"/admin/users/{self.user_id}/xp",
            headers=admin_headers,
            json={"amount": 50, "reason": "Test XP award"},
        )
        self.assertEqual(xp.status_code, 200)
        profile = self.client.get("/profile/summary", headers=self.user_headers).get_json()
        self.assertEqual(profile["rewards"]["ve_balance"], 125)
        self.assertEqual(profile["rewards"]["xp"], 50)
        logs = self.client.get("/admin/audit-logs", headers=admin_headers).get_json()["logs"]
        self.assertGreaterEqual(len(logs), 2)

    def test_level_configuration_endpoint_is_admin_only(self):
        user_response = self.client.get("/admin/levels", headers=self.user_headers)
        self.assertEqual(user_response.status_code, 403)
        admin_headers = self.create_admin()
        response = self.client.get("/admin/levels", headers=admin_headers)
        self.assertEqual(response.status_code, 200)
        self.assertGreaterEqual(len(response.get_json()["levels"]), 2)


    def test_admin_profile_name_change_is_validated_and_audited(self):
        admin_headers = self.create_admin()
        response = self.client.patch(f"/admin/users/{self.user_id}/profile", headers=admin_headers, json={
            "name": "Updated Test User", "reason": "Corrected demo display name"
        })
        self.assertEqual(response.status_code, 200)
        me = self.client.get("/me", headers=self.user_headers).get_json()["user"]
        self.assertEqual(me["name"], "Updated Test User")
        logs = self.client.get("/admin/audit-logs", headers=admin_headers).get_json()["logs"]
        self.assertTrue(any(item["action"] == "User display name updated" for item in logs))

    def test_suspending_user_blocks_protected_user_endpoints(self):
        admin_headers = self.create_admin()
        response = self.client.patch(
            f"/admin/users/{self.user_id}/status",
            headers=admin_headers,
            json={"status": "Suspended", "reason": "Test suspension"},
        )
        self.assertEqual(response.status_code, 200)
        blocked = self.client.get("/profile/summary", headers=self.user_headers)
        self.assertEqual(blocked.status_code, 403)


    def test_user_withdrawal_reserves_balance_and_rejection_refunds(self):
        admin_headers = self.create_admin()
        credit = self.client.post(
            f"/admin/users/{self.user_id}/rewards",
            headers=admin_headers,
            json={"balance_type": "ve_balance", "amount": 100, "description": "Test withdrawal funding"},
        )
        self.assertEqual(credit.status_code, 200)

        created = self.client.post(
            "/profile/withdrawals",
            headers=self.user_headers,
            json={"amount": 40, "currency": "VE"},
        )
        self.assertEqual(created.status_code, 201)
        self.assertTrue(created.get_json()["withdrawal"]["funds_reserved"])

        after_reservation = self.client.get("/rewards", headers=self.user_headers).get_json()["rewards"]
        self.assertEqual(after_reservation["ve_balance"], 60)

        withdrawal_id = created.get_json()["withdrawal"]["id"]
        rejected = self.client.patch(
            f"/admin/withdrawals/{withdrawal_id}",
            headers=admin_headers,
            json={"status": "Rejected", "admin_note": "Test rejection reason"},
        )
        self.assertEqual(rejected.status_code, 200)

        after_refund = self.client.get("/rewards", headers=self.user_headers).get_json()["rewards"]
        self.assertEqual(after_refund["ve_balance"], 100)
        history = self.client.get("/profile/withdrawals", headers=self.user_headers).get_json()["withdrawals"]
        self.assertEqual(history[0]["status"], "Rejected")
        self.assertEqual([entry["to_status"] for entry in history[0]["status_history"]], ["Pending", "Rejected"])

    def test_referral_registration_creates_pending_relationship(self):
        summary = self.client.get("/profile/summary", headers=self.user_headers).get_json()
        referral_code = summary["profile"]["referral_code"]
        registered = self.client.post("/register", json={
            "name": "Referred User",
            "email": "referred@example.test",
            "password": "referred-password-123",
            "referral_code": referral_code,
        })
        self.assertEqual(registered.status_code, 201)
        referrals = self.client.get("/profile/referrals", headers=self.user_headers).get_json()["referrals"]
        self.assertEqual(len(referrals), 1)
        self.assertEqual(referrals[0]["status"], "Pending")
        self.assertEqual(referrals[0]["referred_user_name"], "Referred User")

    def test_achievement_definitions_are_admin_managed_and_xp_driven(self):
        blocked = self.client.get("/admin/achievement-definitions", headers=self.user_headers)
        self.assertEqual(blocked.status_code, 403)
        admin_headers = self.create_admin()
        created = self.client.post("/admin/achievement-definitions", headers=admin_headers, json={
            "title": "First 100 XP", "description": "Reach 100 XP", "icon": "star", "required_xp": 100
        })
        self.assertEqual(created.status_code, 201)
        before = self.client.get("/profile/achievements", headers=self.user_headers).get_json()["achievements"]
        self.assertEqual(before[0]["status"], "In Progress")
        adjusted = self.client.post(f"/admin/users/{self.user_id}/xp", headers=admin_headers, json={
            "amount": 100, "reason": "Verified test XP award"
        })
        self.assertEqual(adjusted.status_code, 200)
        after = self.client.get("/profile/achievements", headers=self.user_headers).get_json()["achievements"]
        self.assertEqual(after[0]["status"], "Completed")
        self.assertTrue(after[0]["is_unlocked"])


    def test_profile_activity_endpoint_returns_only_activity_list(self):
        admin_headers = self.create_admin()
        credit = self.client.post(
            f"/admin/users/{self.user_id}/rewards",
            headers=admin_headers,
            json={"balance_type": "gems", "amount": 7, "description": "Activity feed test"},
        )
        self.assertEqual(credit.status_code, 200)
        response = self.client.get("/profile/activity", headers=self.user_headers)
        self.assertEqual(response.status_code, 200)
        payload = response.get_json()
        self.assertEqual(set(payload.keys()), {"activities"})
        self.assertTrue(any(item["title"] == "Admin adjustment" for item in payload["activities"]))

    def test_profile_summary_ignores_client_supplied_user_id(self):
        admin_headers = self.create_admin()
        response = self.client.get("/profile/summary?user_id=999999", headers=self.user_headers)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["profile"]["id"], self.user_id)
        denied = self.client.get("/profile/wallet/transactions?user_id=999999", headers=self.user_headers)
        self.assertEqual(denied.status_code, 200)
        self.assertEqual(denied.get_json()["transactions"], [])

    def test_admin_referral_review_credits_referrer_and_records_audit(self):
        summary = self.client.get("/profile/summary", headers=self.user_headers).get_json()
        referred = self.client.post("/register", json={
            "name": "Referral Target", "email": "target@example.test",
            "password": "target-password-123", "referral_code": summary["profile"]["referral_code"]
        })
        self.assertEqual(referred.status_code, 201)
        admin_headers = self.create_admin()
        referral = self.client.get("/admin/referrals", headers=admin_headers).get_json()["referrals"][0]
        reviewed = self.client.patch(f"/admin/referrals/{referral['id']}", headers=admin_headers, json={
            "status": "Successful", "reason": "Test eligibility check", "reward_amount": 25
        })
        self.assertEqual(reviewed.status_code, 200)
        rewards = self.client.get("/rewards", headers=self.user_headers).get_json()["rewards"]
        self.assertEqual(rewards["ve_balance"], 25)
        audit = self.client.get("/admin/audit-logs", headers=admin_headers).get_json()["logs"]
        self.assertTrue(any("Referral successful" in item["action"] for item in audit))

    def test_wallet_transactions_are_scoped_to_authenticated_user(self):
        admin_headers = self.create_admin()
        self.client.post(
            f"/admin/users/{self.user_id}/rewards", headers=admin_headers,
            json={"balance_type": "gems", "amount": 5, "description": "Private test credit"}
        )
        second = self.client.post("/register", json={
            "name": "Second User", "email": "second@example.test", "password": "second-password-123"
        })
        self.assertEqual(second.status_code, 201)
        login = self.client.post("/login", json={"email": "second@example.test", "password": "second-password-123"})
        second_headers = {"Authorization": f"Bearer {login.get_json()['token']}"}
        records = self.client.get("/profile/wallet/transactions", headers=second_headers).get_json()["transactions"]
        self.assertEqual(records, [])



if __name__ == "__main__":
    unittest.main(verbosity=2)
