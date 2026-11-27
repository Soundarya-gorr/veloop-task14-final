# API Documentation

Local base URL: `http://127.0.0.1:5000`. JSON requests use `Content-Type: application/json`. Protected endpoints require `Authorization: Bearer <JWT>`.

## Authentication and account

| Method | Route | Auth | Purpose |
|---|---|---|---|
| GET | `/` | Public | API health message |
| GET | `/test-db` | Public | Verify database connection and report selected driver |
| POST | `/register` | Public | Register user; optional `referral_code` |
| POST | `/login` | Public | Verify credentials and issue expiring JWT |
| GET | `/me` | User | Return current authenticated user |
| PUT | `/me` | User | Validate and update current user's name/email |
| GET | `/rewards` | User | Return current user's stored reward balances |
| GET | `/reward-activity` | User | Return persisted reward-activity rows |
| GET | `/achievements` | User | Return legacy persisted user-achievement rows |

Registration body:

```json
{"name":"Demo User","email":"demo@example.test","password":"replace-with-a-strong-password","referral_code":"OPTIONAL_CODE"}
```

## User profile APIs

| Method | Route | Auth | Purpose |
|---|---|---|---|
| GET | `/profile/summary` | User | Aggregated identity, wallet assets, XP/level, achievements, withdrawal/referral summary and recent activity |
| GET | `/profile/achievements` | User | Admin-defined XP-threshold achievements plus existing user achievement records |
| GET | `/profile/activity` | User | Combined activity/ledger feed for the authenticated user |
| GET | `/profile/wallet/transactions?page=1&limit=30` | User | Paginated wallet ledger for the authenticated user |
| GET | `/profile/withdrawals` | User | Current user's withdrawal requests and status history |
| POST | `/profile/withdrawals` | User | Submit an internal withdrawal request and reserve a positive integer balance |
| GET | `/profile/referrals` | User | Referral relationships where the current user is the referrer |

The profile summary does not accept a user ID. Ownership is always derived from the verified token. Example response shape (values are illustrative only):

```json
{
  "profile": {"id": 12, "name": "Demo User", "email": "demo@example.com", "role": "user", "referral_code": "VLPABC12345", "account_status": "Active", "member_since": "2026-11-24T08:00:00+00:00"},
  "rewards": {"ve_balance": 0, "sve_balance": 0, "gems": 0, "tokens": 0, "xp": 0},
  "level_progress": {"configured": true, "current_level": 1, "current_level_name": "Starter", "current_xp": 0, "next_level": 2, "next_level_name": "Explorer", "next_level_xp": 500, "xp_remaining": 500, "progress_percent": 0},
  "achievements": [],
  "withdrawals": {"total_requests": 0, "pending": 0, "approved": 0, "rejected": 0, "withdrawn_amount": 0, "withdrawn_currency": "", "withdrawn_by_currency": []},
  "referrals": {"referral_code": "VLPABC12345", "total": 0, "successful": 0, "pending": 0, "rewards_earned": 0},
  "recent_activity": []
}
```

Withdrawal request body:

```json
{"amount": 25, "currency": "VE"}
```

Supported currencies: `VE`, `SVE`, `Gems`, `Tokens`. Amount must be a positive integer and cannot exceed the configured safety limit. The selected internal balance is reserved immediately. The demo does not send external funds.

## Admin APIs

| Method | Route | Auth | Purpose |
|---|---|---|---|
| GET | `/admin/check` | Admin | Confirm admin role |
| GET | `/admin/dashboard` | Admin | Live counts and aggregate balances/XP |
| GET | `/admin/users?q=&status=&page=1&limit=20` | Admin | Search/filter/paginate users |
| GET | `/admin/users/<id>` | Admin | Inspect user, metadata, rewards, XP and related records |
| PATCH | `/admin/users/<id>/profile` | Admin | Update a normal user display name; reason required and audited |
| PATCH | `/admin/users/<id>/status` | Admin | Suspend/restore a normal user; reason required |
| POST | `/admin/users/<id>/rewards` | Admin | Audited wallet adjustment; reason required |
| POST | `/admin/users/<id>/xp` | Admin | Audited XP adjustment; reason required |
| GET | `/admin/wallet/transactions?page=1&limit=30&user_id=` | Admin | Wallet ledger listing/filter |
| GET | `/admin/withdrawals?q=&status=` | Admin | Search/filter withdrawal requests |
| GET | `/admin/withdrawals/<id>` | Admin | Request, status history and related user transactions |
| PATCH | `/admin/withdrawals/<id>` | Admin | Approve/reject a pending request |
| GET | `/admin/referrals` | Admin | List referral relationships |
| PATCH | `/admin/referrals/<id>` | Admin | Mark pending referral Successful/Rejected with reason; optional VE reward |
| GET | `/admin/audit-logs?page=1&limit=50` | Admin | Paginated audit trail |
| GET | `/admin/levels` | Admin | Read editable level configuration |
| PATCH | `/admin/levels/<id>` | Admin | Update level name/threshold/status/badge color |
| GET | `/admin/achievement-definitions` | Admin | Read achievement catalog |
| POST | `/admin/achievement-definitions` | Admin | Create XP-threshold achievement definition |
| PATCH | `/admin/achievement-definitions/<id>` | Admin | Update definition |
| DELETE | `/admin/achievement-definitions/<id>` | Admin | Soft-deactivate definition |

Reward adjustment body:

```json
{"balance_type":"ve_balance","amount":100,"description":"Approved demo adjustment"}
```

XP adjustment body:

```json
{"amount":100,"reason":"Verified demo XP adjustment"}
```

Account status body:

```json
{"status":"Suspended","reason":"Policy review for demo test"}
```

Withdrawal review body:

```json
{"status":"Rejected","admin_note":"Rejection reason required"}
```

Referral review body:

```json
{"status":"Successful","reason":"Referral eligibility checked","reward_amount":25}
```

Achievement definition body:

```json
{"title":"First Steps","description":"Reach 100 XP","icon":"star","required_xp":100}
```

Level update body:

```json
{"name":"Explorer","min_xp":500,"is_active":true,"badge_color":"blue"}
```

## Business rules and errors

- New users receive zero stored balances and zero XP; the frontend does not invent values.
- XP and achievement unlocks are controlled by the backend. XP changes are currently admin-authorized; a production reward-event XP pipeline still needs platform integration.
- Withdrawal transitions only allow Pending → Approved/Rejected. Rejection requires a reason and refunds a previously reserved internal balance. Approval finalizes the internal debit; it does not execute a payout.
- Referral transitions only allow Pending → Successful/Rejected. Successful referrals may award VE and are audited.
- `400`: invalid input or business-rule failure.
- `401`: missing, invalid or expired token.
- `403`: not an admin or user account suspended.
- `404`: record does not exist.
- `409`: duplicate/conflicting request or already-processed status.
- `429`: login/registration rate limit exceeded.
- `500`: generic server error; detailed exception remains in server logs.
