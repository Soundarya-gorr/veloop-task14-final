"""Create or optionally rotate a development/demo administrator from environment variables."""
import os
import secrets
from datetime import datetime, timezone

from werkzeug.security import generate_password_hash

from app import (
    app, db, initialize_database, User, UserProfileMetadata,
    UserProgress, RewardBalance,
)


def main():
    email = os.getenv("ADMIN_SEED_EMAIL", "").strip().lower()
    password = os.getenv("ADMIN_SEED_PASSWORD", "")
    name = os.getenv("ADMIN_SEED_NAME", "VELoop Demo Admin").strip()
    reset_password = os.getenv("ADMIN_SEED_RESET_PASSWORD", "false").lower() == "true"

    if not email or "@" not in email:
        raise SystemExit("Set ADMIN_SEED_EMAIL to a valid email address.")
    if len(password) < 12:
        raise SystemExit("Set ADMIN_SEED_PASSWORD to at least 12 characters.")

    with app.app_context():
        initialize_database()
        user = User.query.filter_by(email=email).first()
        if user:
            if user.role != "admin":
                raise SystemExit("That email belongs to a non-admin account. Choose a separate admin email.")
            metadata = UserProfileMetadata.query.filter_by(user_id=user.id).first()
            if metadata is None:
                db.session.add(UserProfileMetadata(
                    user_id=user.id,
                    referral_code="VLP" + secrets.token_hex(4).upper(),
                    account_status="Active",
                    member_since=datetime.now(timezone.utc),
                ))
            if UserProgress.query.filter_by(user_id=user.id).first() is None:
                db.session.add(UserProgress(user_id=user.id, xp=0))
            if RewardBalance.query.filter_by(user_id=user.id).first() is None:
                db.session.add(RewardBalance(user_id=user.id))
            if not reset_password:
                db.session.commit()
                print("Administrator already exists. Existing password was not changed.")
                print(f"Admin email: {email}")
                print("Missing local profile records were initialized when needed.")
                return
            user.password_hash = generate_password_hash(password)
            print("Existing administrator password rotated.")
        else:
            user = User(
                name=name or "VELoop Demo Admin",
                email=email,
                password_hash=generate_password_hash(password),
                role="admin",
            )
            db.session.add(user)
            db.session.flush()
            db.session.add(UserProfileMetadata(
                user_id=user.id,
                referral_code="VLP" + secrets.token_hex(4).upper(),
                account_status="Active",
                member_since=datetime.now(timezone.utc),
            ))
            db.session.add(UserProgress(user_id=user.id, xp=0))
            db.session.add(RewardBalance(user_id=user.id))
            print("Administrator account created.")
        db.session.commit()
        print(f"Admin email: {email}")
        print("Password was not printed. Store it securely for the demo evaluator.")


if __name__ == "__main__":
    main()
