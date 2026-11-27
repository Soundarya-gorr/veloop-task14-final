from sqlalchemy import or_
from datetime import datetime, timezone

from flask import Blueprint, jsonify, request, g
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError


def register_admin_routes(
    app,
    db,
    User,
    RewardBalance,
    RewardActivity,
    Achievement,
    UserProfileMetadata,
    UserProgress,
    LevelDefinition,
    Referral,
    token_required
):
    admin = Blueprint("admin", __name__, url_prefix="/admin")
    profile = Blueprint("profile", __name__, url_prefix="/profile")

    # New tables. Existing tables are not modified.
    class WalletTransaction(db.Model):
        __tablename__ = "wallet_transactions"

        id = db.Column(db.Integer, primary_key=True)
        user_id = db.Column(
            db.Integer, db.ForeignKey("users.id"), nullable=False, index=True
        )
        balance_type = db.Column(db.String(20), nullable=False)
        amount = db.Column(db.Integer, nullable=False)
        previous_balance = db.Column(db.Integer, nullable=True)
        new_balance = db.Column(db.Integer, nullable=True)
        transaction_type = db.Column(db.String(30), nullable=False)
        description = db.Column(db.String(200), nullable=False)
        created_at = db.Column(
            db.DateTime, nullable=False, default=lambda: datetime.now(timezone.utc)
        )

        def public_data(self):
            return {
                "id": self.id,
                "user_id": self.user_id,
                "balance_type": self.balance_type,
                "amount": self.amount,
                "previous_balance": self.previous_balance,
                "new_balance": self.new_balance,
                "transaction_type": self.transaction_type,
                "description": self.description,
                "created_at": self.created_at.isoformat()
            }

    class Withdrawal(db.Model):
        __tablename__ = "withdrawals"

        id = db.Column(db.Integer, primary_key=True)
        user_id = db.Column(
            db.Integer, db.ForeignKey("users.id"), nullable=False, index=True
        )
        amount = db.Column(db.Integer, nullable=False)
        currency = db.Column(db.String(20), nullable=False, default="VE")
        status = db.Column(db.String(20), nullable=False, default="Pending")
        admin_note = db.Column(db.String(250), nullable=True)
        balance_type = db.Column(db.String(20), nullable=True)
        funds_reserved = db.Column(db.Boolean, nullable=False, default=False)
        created_at = db.Column(
            db.DateTime, nullable=False, default=lambda: datetime.now(timezone.utc)
        )
        updated_at = db.Column(
            db.DateTime, nullable=False, default=lambda: datetime.now(timezone.utc)
        )

        def public_data(self):
            user = db.session.get(User, self.user_id)
            return {
                "id": self.id,
                "user_id": self.user_id,
                "user_name": user.name if user else "Unknown",
                "user_email": user.email if user else "",
                "amount": self.amount,
                "currency": self.currency,
                "status": self.status,
                "admin_note": self.admin_note,
                "balance_type": self.balance_type,
                "funds_reserved": bool(self.funds_reserved),
                "created_at": self.created_at.isoformat(),
                "updated_at": self.updated_at.isoformat()
            }

    class AdminAuditLog(db.Model):
        __tablename__ = "admin_audit_logs"

        id = db.Column(db.Integer, primary_key=True)
        admin_id = db.Column(
            db.Integer, db.ForeignKey("users.id"), nullable=False, index=True
        )
        action = db.Column(db.String(100), nullable=False)
        target_type = db.Column(db.String(50), nullable=False)
        target_id = db.Column(db.Integer, nullable=True)
        details = db.Column(db.String(500), nullable=False)
        created_at = db.Column(
            db.DateTime, nullable=False, default=lambda: datetime.now(timezone.utc)
        )

        def public_data(self):
            admin_user = db.session.get(User, self.admin_id)
            return {
                "id": self.id,
                "admin_id": self.admin_id,
                "admin_name": admin_user.name if admin_user else "Unknown",
                "action": self.action,
                "target_type": self.target_type,
                "target_id": self.target_id,
                "details": self.details,
                "created_at": self.created_at.isoformat()
            }

    class WithdrawalStatusHistory(db.Model):
        __tablename__ = "withdrawal_status_history"

        id = db.Column(db.Integer, primary_key=True)
        withdrawal_id = db.Column(db.Integer, db.ForeignKey("withdrawals.id"), nullable=False, index=True)
        actor_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
        actor_role = db.Column(db.String(20), nullable=False)
        from_status = db.Column(db.String(20), nullable=True)
        to_status = db.Column(db.String(20), nullable=False)
        note = db.Column(db.String(250), nullable=True)
        created_at = db.Column(db.DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))

        def public_data(self):
            actor = db.session.get(User, self.actor_id)
            return {
                "id": self.id,
                "actor_id": self.actor_id,
                "actor_name": actor.name if actor else "Unknown",
                "actor_role": self.actor_role,
                "from_status": self.from_status,
                "to_status": self.to_status,
                "note": self.note,
                "created_at": self.created_at.isoformat(),
            }

    class AchievementDefinition(db.Model):
        __tablename__ = "achievement_definitions"

        id = db.Column(db.Integer, primary_key=True)
        title = db.Column(db.String(100), nullable=False, unique=True)
        description = db.Column(db.String(250), nullable=False)
        icon = db.Column(db.String(30), nullable=False, default="trophy")
        required_xp = db.Column(db.Integer, nullable=False, default=0)
        is_active = db.Column(db.Boolean, nullable=False, default=True)
        created_at = db.Column(db.DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))
        updated_at = db.Column(db.DateTime, nullable=False, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

        def public_data(self):
            return {
                "id": self.id, "title": self.title, "description": self.description,
                "icon": self.icon, "required_xp": self.required_xp,
                "is_active": bool(self.is_active),
                "created_at": self.created_at.isoformat() if self.created_at else None,
            }

    def record_audit(action, target_type, target_id, details):
        db.session.add(AdminAuditLog(
            admin_id=g.current_user.id,
            action=action,
            target_type=target_type,
            target_id=target_id,
            details=details
        ))

    

    @admin.route("/dashboard", methods=["GET"])
    @token_required(admin_only=True)
    def dashboard():
        try:
            return jsonify({
                "stats": {
                    "total_users": User.query.filter_by(role="user").count(),
                    "active_users": User.query.filter_by(role="user").outerjoin(
                        UserProfileMetadata, UserProfileMetadata.user_id == User.id
                    ).filter(or_(UserProfileMetadata.id.is_(None), UserProfileMetadata.account_status == "Active")).count(),
                    "suspended_users": User.query.filter_by(role="user").join(
                        UserProfileMetadata, UserProfileMetadata.user_id == User.id
                    ).filter(UserProfileMetadata.account_status == "Suspended").count(),
                    "total_admins": User.query.filter_by(role="admin").count(),
                    "total_reward_balances": RewardBalance.query.count(),
                    "wallet_totals": {
                        "ve_balance": int(db.session.query(func.coalesce(func.sum(RewardBalance.ve_balance), 0)).scalar() or 0),
                        "sve_balance": int(db.session.query(func.coalesce(func.sum(RewardBalance.sve_balance), 0)).scalar() or 0),
                        "gems": int(db.session.query(func.coalesce(func.sum(RewardBalance.gems), 0)).scalar() or 0),
                        "tokens": int(db.session.query(func.coalesce(func.sum(RewardBalance.tokens), 0)).scalar() or 0),
                    },
                    "total_xp": int(db.session.query(func.coalesce(func.sum(UserProgress.xp), 0)).scalar() or 0),
                    "total_achievements": Achievement.query.count(),
                    "achievement_definitions": AchievementDefinition.query.count(),
                    "pending_withdrawals": Withdrawal.query.filter_by(status="Pending").count(),
                    "approved_withdrawals": Withdrawal.query.filter(Withdrawal.status.in_(["Approved", "Completed"])).count(),
                    "total_withdrawals": Withdrawal.query.count(),
                    "total_referrals": Referral.query.count(),
                    "successful_referrals": Referral.query.filter(Referral.status.in_(["Success", "Successful", "Completed", "Approved"])).count(),
                    "recent_activity_count": RewardActivity.query.count()
                }
            }), 200
        except Exception:
            app.logger.exception("Admin dashboard failed")
            return jsonify({"error": "Could not load admin dashboard"}), 500

    @admin.route("/users", methods=["GET"])
    @token_required(admin_only=True)
    def list_users():
        try:
            search = request.args.get("q", "").strip()
            page = max(request.args.get("page", 1, type=int), 1)
            limit = min(max(request.args.get("limit", 20, type=int), 1), 100)

            query = User.query
            if search:
                pattern = f"%{search}%"
                query = query.filter(or_(User.name.ilike(pattern), User.email.ilike(pattern)))
            status_filter = request.args.get("status", "").strip()
            if status_filter in {"Active", "Suspended"}:
                query = query.join(UserProfileMetadata, UserProfileMetadata.user_id == User.id).filter(
                    UserProfileMetadata.account_status == status_filter
                )

            total = query.count()
            users = query.order_by(User.id.desc()).offset(
                (page - 1) * limit
            ).limit(limit).all()

            results = []
            for user in users:
                balance = RewardBalance.query.filter_by(user_id=user.id).first()
                metadata = UserProfileMetadata.query.filter_by(user_id=user.id).first()
                progress = UserProgress.query.filter_by(user_id=user.id).first()
                results.append({
                    **user.public_data(),
                    "account_status": metadata.account_status if metadata else "Active",
                    "referral_code": metadata.referral_code if metadata else None,
                    "xp": int(progress.xp) if progress else 0,
                    "rewards": balance.public_data() if balance else None
                })

            return jsonify({
                "users": results,
                "total": total,
                "page": page,
                "limit": limit
            }), 200
        except Exception:
            app.logger.exception("Admin user search failed")
            return jsonify({"error": "Could not fetch users"}), 500

    @admin.route("/users/<int:user_id>", methods=["GET"])
    @token_required(admin_only=True)
    def user_details(user_id):
        user = db.session.get(User, user_id)
        if not user:
            return jsonify({"error": "User not found"}), 404

        balance = RewardBalance.query.filter_by(user_id=user_id).first()
        activities = RewardActivity.query.filter_by(
            user_id=user_id
        ).order_by(RewardActivity.id.desc()).limit(20).all()
        achievements = Achievement.query.filter_by(
            user_id=user_id
        ).order_by(Achievement.id.desc()).all()
        transactions = WalletTransaction.query.filter_by(
            user_id=user_id
        ).order_by(WalletTransaction.id.desc()).limit(30).all()
        metadata = UserProfileMetadata.query.filter_by(user_id=user_id).first()
        progress = UserProgress.query.filter_by(user_id=user_id).first()
        withdrawals = Withdrawal.query.filter_by(user_id=user_id).all()
        referrals = Referral.query.filter_by(referrer_id=user_id).all()

        return jsonify({
            "user": user.public_data(),
            "profile": {
                "account_status": metadata.account_status if metadata else "Active",
                "referral_code": metadata.referral_code if metadata else None,
                "member_since": metadata.member_since.isoformat() if metadata and metadata.member_since else None
            },
            "progress": {"xp": int(progress.xp) if progress else 0},
            "withdrawal_count": len(withdrawals),
            "referral_count": len(referrals),
            "rewards": balance.public_data() if balance else None,
            "activities": [item.public_data() for item in activities],
            "achievements": [item.public_data() for item in achievements],
            "transactions": [item.public_data() for item in transactions]
        }), 200

    @admin.route("/users/<int:user_id>/profile", methods=["PATCH"])
    @token_required(admin_only=True)
    def update_user_profile(user_id):
        data = request.get_json(silent=True) or {}
        name = data.get("name")
        reason = data.get("reason", "")
        if not isinstance(name, str) or not name.strip() or len(name.strip()) > 100:
            return jsonify({"error": "Display name must be 1–100 characters"}), 400
        if not isinstance(reason, str) or not reason.strip() or len(reason.strip()) > 250:
            return jsonify({"error": "A reason of up to 250 characters is required"}), 400
        user = db.session.get(User, user_id)
        if not user:
            return jsonify({"error": "User not found"}), 404
        if user.role == "admin":
            return jsonify({"error": "This endpoint only edits normal user profile names"}), 400
        try:
            previous_name = user.name
            user.name = name.strip()
            record_audit(
                "User display name updated", "user", user_id,
                f"Name {previous_name!r} -> {user.name!r}. Reason: {reason.strip()}"
            )
            db.session.commit()
            return jsonify({"message": "User display name updated", "user": user.public_data()}), 200
        except Exception:
            db.session.rollback()
            app.logger.exception("Admin profile update failed")
            return jsonify({"error": "Could not update user profile"}), 500

    @admin.route("/users/<int:user_id>/status", methods=["PATCH"])
    @token_required(admin_only=True)
    def update_user_status(user_id):
        data = request.get_json(silent=True) or {}
        status = data.get("status")
        reason = data.get("reason", "")
        if status not in {"Active", "Suspended"}:
            return jsonify({"error": "Status must be Active or Suspended"}), 400
        if not isinstance(reason, str) or not reason.strip() or len(reason.strip()) > 250:
            return jsonify({"error": "A reason of up to 250 characters is required"}), 400
        user = db.session.get(User, user_id)
        if not user:
            return jsonify({"error": "User not found"}), 404
        if user.role == "admin":
            return jsonify({"error": "This endpoint only manages normal user accounts"}), 400
        try:
            metadata = UserProfileMetadata.query.filter_by(user_id=user_id).first()
            if metadata is None:
                import secrets
                metadata = UserProfileMetadata(user_id=user_id, referral_code="VLP" + secrets.token_hex(4).upper(), account_status=status, member_since=None)
                db.session.add(metadata)
            else:
                metadata.account_status = status
            record_audit("User account status changed", "user", user_id, f"{status}. Reason: {reason.strip()}")
            db.session.commit()
            return jsonify({"message": f"User account {status.lower()}", "status": status}), 200
        except Exception:
            db.session.rollback()
            app.logger.exception("User status update failed")
            return jsonify({"error": "Could not update user status"}), 500

    @admin.route("/users/<int:user_id>/rewards", methods=["POST"])
    @token_required(admin_only=True)
    def adjust_rewards(user_id):
        data = request.get_json(silent=True) or {}
        balance_type = data.get("balance_type")
        amount = data.get("amount")
        description = data.get("description", "")

        allowed = {"ve_balance", "sve_balance", "gems", "tokens"}

        if balance_type not in allowed:
            return jsonify({"error": "Invalid reward balance type"}), 400
        if isinstance(amount, bool) or not isinstance(amount, int) or amount == 0:
            return jsonify({"error": "Amount must be a non-zero integer"}), 400
        if abs(amount) > 1000000:
            return jsonify({"error": "Amount exceeds the allowed limit"}), 400
        if not isinstance(description, str) or not description.strip():
            return jsonify({"error": "A reason is required"}), 400
        if len(description.strip()) > 200:
            return jsonify({"error": "Reason is too long"}), 400

        user = db.session.get(User, user_id)
        if not user:
            return jsonify({"error": "User not found"}), 404

        try:
            balance = RewardBalance.query.filter_by(user_id=user_id).with_for_update().first()
            if not balance:
                balance = RewardBalance(user_id=user_id)
                db.session.add(balance)
                db.session.flush()

            current = int(getattr(balance, balance_type))
            updated = current + amount
            if updated < 0:
                return jsonify({"error": "Adjustment would make the balance negative"}), 400

            setattr(balance, balance_type, updated)

            transaction = WalletTransaction(
                user_id=user_id,
                balance_type=balance_type,
                amount=amount,
                previous_balance=current,
                new_balance=updated,
                transaction_type="Admin adjustment",
                description=description.strip()
            )
            db.session.add(transaction)

            activity = RewardActivity(
                user_id=user_id,
                title="Reward balance adjusted",
                detail=description.strip()[:150],
                amount=f"{amount:+,} {balance_type}",
                icon="coins",
                status="Completed"
            )
            db.session.add(activity)

            record_audit(
                "Reward balance adjusted",
                "user",
                user_id,
                f"{balance_type}: {current:,} -> {updated:,} ({amount:+,}). Reason: {description.strip()}"
            )

            db.session.commit()
            return jsonify({
                "message": "Reward balance updated",
                "rewards": balance.public_data(),
                "transaction": transaction.public_data()
            }), 200
        except Exception:
            db.session.rollback()
            app.logger.exception("Admin reward adjustment failed")
            return jsonify({"error": "Could not adjust reward balance"}), 500

    @admin.route("/users/<int:user_id>/xp", methods=["POST"])
    @token_required(admin_only=True)
    def adjust_user_xp(user_id):
        data = request.get_json(silent=True) or {}
        amount = data.get("amount")
        reason = data.get("reason", "")
        if isinstance(amount, bool) or not isinstance(amount, int) or amount == 0 or abs(amount) > 100000:
            return jsonify({"error": "XP adjustment must be a non-zero integer up to 100,000"}), 400
        if not isinstance(reason, str) or not reason.strip() or len(reason.strip()) > 200:
            return jsonify({"error": "A reason of up to 200 characters is required"}), 400
        user = db.session.get(User, user_id)
        if not user:
            return jsonify({"error": "User not found"}), 404
        try:
            progress = UserProgress.query.filter_by(user_id=user_id).with_for_update().first()
            if progress is None:
                progress = UserProgress(user_id=user_id, xp=0)
                db.session.add(progress)
                db.session.flush()
            previous_xp = int(progress.xp)
            updated = previous_xp + amount
            if updated < 0:
                return jsonify({"error": "XP balance cannot become negative"}), 400
            progress.xp = updated
            db.session.add(RewardActivity(
                user_id=user_id, title="XP adjusted by administrator",
                detail=reason.strip()[:150], amount=f"{amount:+,} XP",
                icon="zap", status="Completed"
            ))
            record_audit("XP adjusted", "user", user_id, f"XP {previous_xp:,} -> {updated:,} ({amount:+,}). Reason: {reason.strip()}")
            db.session.commit()
            return jsonify({"message": "XP updated", "xp": updated}), 200
        except Exception:
            db.session.rollback()
            app.logger.exception("XP adjustment failed")
            return jsonify({"error": "Could not adjust XP"}), 500

    @admin.route("/wallet/transactions", methods=["GET"])
    @token_required(admin_only=True)
    def wallet_transactions():
        try:
            page = max(request.args.get("page", 1, type=int), 1)
            limit = min(max(request.args.get("limit", 30, type=int), 1), 100)
            query = WalletTransaction.query
            user_id = request.args.get("user_id", type=int)
            if user_id:
                query = query.filter_by(user_id=user_id)

            total = query.count()
            rows = query.order_by(WalletTransaction.id.desc()).offset(
                (page - 1) * limit
            ).limit(limit).all()

            return jsonify({
                "transactions": [row.public_data() for row in rows],
                "total": total,
                "page": page,
                "limit": limit
            }), 200
        except Exception:
            app.logger.exception("Admin wallet history failed")
            return jsonify({"error": "Could not fetch wallet transactions"}), 500

    @admin.route("/withdrawals", methods=["GET"])
    @token_required(admin_only=True)
    def list_withdrawals():
        query = Withdrawal.query
        status_filter = request.args.get("status", "").strip()
        search = request.args.get("q", "").strip()
        if status_filter in {"Pending", "Approved", "Rejected", "Completed"}:
            query = query.filter_by(status=status_filter)
        if search:
            if search.isdigit():
                query = query.filter(Withdrawal.user_id == int(search))
            else:
                matching_ids = [row.id for row in User.query.filter(
                    or_(User.name.ilike(f"%{search}%"), User.email.ilike(f"%{search}%"))
                ).all()]
                query = query.filter(Withdrawal.user_id.in_(matching_ids))
        rows = query.order_by(Withdrawal.id.desc()).limit(500).all()
        return jsonify({"withdrawals": [row.public_data() for row in rows]}), 200

    @admin.route("/withdrawals/<int:withdrawal_id>", methods=["GET"])
    @token_required(admin_only=True)
    def withdrawal_details(withdrawal_id):
        withdrawal = db.session.get(Withdrawal, withdrawal_id)
        if not withdrawal:
            return jsonify({"error": "Withdrawal not found"}), 404
        history = WithdrawalStatusHistory.query.filter_by(withdrawal_id=withdrawal_id).order_by(
            WithdrawalStatusHistory.id.asc()
        ).all()
        transactions = WalletTransaction.query.filter_by(user_id=withdrawal.user_id).order_by(
            WalletTransaction.id.desc()
        ).limit(50).all()
        return jsonify({
            "withdrawal": withdrawal.public_data(),
            "status_history": [item.public_data() for item in history],
            "related_transactions": [item.public_data() for item in transactions]
        }), 200

    @admin.route("/withdrawals/<int:withdrawal_id>", methods=["PATCH"])
    @token_required(admin_only=True)
    def update_withdrawal(withdrawal_id):
        data = request.get_json(silent=True) or {}
        status = data.get("status")
        note = data.get("admin_note", "")
        if status not in {"Approved", "Rejected"}:
            return jsonify({"error": "Status must be Approved or Rejected"}), 400
        if not isinstance(note, str) or len(note) > 250:
            return jsonify({"error": "Invalid admin note"}), 400
        if status == "Rejected" and not note.strip():
            return jsonify({"error": "A rejection reason is required"}), 400

        try:
            withdrawal = db.session.get(Withdrawal, withdrawal_id)
            if not withdrawal:
                return jsonify({"error": "Withdrawal not found"}), 404
            if withdrawal.status != "Pending":
                return jsonify({"error": "This withdrawal has already been processed"}), 409

            old_status = withdrawal.status
            if status == "Rejected" and withdrawal.funds_reserved:
                balance = RewardBalance.query.filter_by(user_id=withdrawal.user_id).with_for_update().first()
                balance_type = withdrawal.balance_type
                if balance is None or balance_type not in {"ve_balance", "sve_balance", "gems", "tokens"}:
                    return jsonify({"error": "Reserved balance record is unavailable; cannot safely reverse this withdrawal"}), 409
                refund_amount = int(withdrawal.amount)
                previous_balance = int(getattr(balance, balance_type))
                new_balance = previous_balance + refund_amount
                setattr(balance, balance_type, new_balance)
                db.session.add(WalletTransaction(
                    user_id=withdrawal.user_id, balance_type=balance_type,
                    amount=refund_amount, previous_balance=previous_balance, new_balance=new_balance,
                    transaction_type="Withdrawal refund",
                    description=f"Refund for rejected withdrawal #{withdrawal.id}"
                ))
                db.session.add(RewardActivity(
                    user_id=withdrawal.user_id, title="Withdrawal refunded",
                    detail=f"Withdrawal request #{withdrawal.id} was rejected and the reserved balance was returned.",
                    amount=f"+{refund_amount:,} {withdrawal.currency}", icon="wallet", status="Completed"
                ))
                withdrawal.funds_reserved = False
            else:
                # Approval finalizes an already-reserved amount; no second debit is performed.
                withdrawal.funds_reserved = False

            withdrawal.status = status
            withdrawal.admin_note = note.strip() or None
            withdrawal.updated_at = datetime.now(timezone.utc)
            db.session.add(WithdrawalStatusHistory(
                withdrawal_id=withdrawal.id, actor_id=g.current_user.id,
                actor_role="admin", from_status=old_status, to_status=status,
                note=note.strip() or None
            ))
            db.session.add(RewardActivity(
                user_id=withdrawal.user_id,
                title=f"Withdrawal {status.lower()}",
                detail=f"Withdrawal request #{withdrawal.id} was {status.lower()} by an administrator.",
                amount=f"{withdrawal.amount:,} {withdrawal.currency}",
                icon="wallet", status=status
            ))
            record_audit(
                f"Withdrawal {status.lower()}", "withdrawal", withdrawal.id,
                f"User {withdrawal.user_id}; amount {withdrawal.amount} {withdrawal.currency}; note: {note.strip()}"
            )
            db.session.commit()
            return jsonify({"message": f"Withdrawal {status.lower()}", "withdrawal": withdrawal.public_data()}), 200
        except Exception:
            db.session.rollback()
            app.logger.exception("Withdrawal update failed")
            return jsonify({"error": "Could not update withdrawal"}), 500

    @admin.route("/referrals", methods=["GET"])
    @token_required(admin_only=True)
    def list_referrals():
        rows = Referral.query.order_by(Referral.id.desc()).all()
        return jsonify({
            "referrals": [row.public_data() for row in rows]
        }), 200

    @admin.route("/referrals/<int:referral_id>", methods=["PATCH"])
    @token_required(admin_only=True)
    def update_referral(referral_id):
        data = request.get_json(silent=True) or {}
        status = data.get("status")
        reason = data.get("reason", "")
        reward_amount = data.get("reward_amount", 0)
        if status not in {"Successful", "Rejected"}:
            return jsonify({"error": "Status must be Successful or Rejected"}), 400
        if not isinstance(reason, str) or not reason.strip() or len(reason.strip()) > 250:
            return jsonify({"error": "A reason of up to 250 characters is required"}), 400
        if isinstance(reward_amount, bool) or not isinstance(reward_amount, int) or reward_amount < 0 or reward_amount > 1000000:
            return jsonify({"error": "Reward amount must be a non-negative integer up to 1,000,000"}), 400
        referral = db.session.get(Referral, referral_id)
        if not referral:
            return jsonify({"error": "Referral not found"}), 404
        if referral.status != "Pending":
            return jsonify({"error": "Only pending referrals can be reviewed"}), 409
        try:
            referral.status = status
            referral.reward_amount = reward_amount if status == "Successful" else 0
            if status == "Successful" and reward_amount > 0:
                balance = RewardBalance.query.filter_by(user_id=referral.referrer_id).with_for_update().first()
                if balance is None:
                    balance = RewardBalance(user_id=referral.referrer_id)
                    db.session.add(balance)
                    db.session.flush()
                previous_balance = int(balance.ve_balance)
                new_balance = previous_balance + reward_amount
                balance.ve_balance = new_balance
                db.session.add(WalletTransaction(
                    user_id=referral.referrer_id, balance_type="ve_balance", amount=reward_amount,
                    previous_balance=previous_balance, new_balance=new_balance,
                    transaction_type="Referral reward", description=f"Reward for successful referral #{referral.id}"
                ))
                db.session.add(RewardActivity(
                    user_id=referral.referrer_id, title="Referral reward credited",
                    detail=f"Referral #{referral.id} was marked successful.",
                    amount=f"+{reward_amount:,} VE", icon="users", status="Completed"
                ))
            db.session.add(RewardActivity(
                user_id=referral.referrer_id,
                title=f"Referral {status.lower()}",
                detail=f"Referral #{referral.id} was {status.lower()} by an administrator. Reason: {reason.strip()}",
                amount=(f"+{reward_amount:,} VE" if status == "Successful" and reward_amount else "No reward credited"),
                icon="users", status=status
            ))
            record_audit(
                f"Referral {status.lower()}", "referral", referral.id,
                f"Referrer {referral.referrer_id}; reward {referral.reward_amount} VE. Reason: {reason.strip()}"
            )
            db.session.commit()
            return jsonify({"message": f"Referral marked {status.lower()}", "referral": referral.public_data()}), 200
        except Exception:
            db.session.rollback()
            app.logger.exception("Referral review failed")
            return jsonify({"error": "Could not update referral"}), 500

    @admin.route("/audit-logs", methods=["GET"])
    @token_required(admin_only=True)
    def audit_logs():
        page = max(request.args.get("page", 1, type=int), 1)
        limit = min(max(request.args.get("limit", 50, type=int), 1), 100)
        query = AdminAuditLog.query.order_by(AdminAuditLog.id.desc())
        total = query.count()
        rows = query.offset((page - 1) * limit).limit(limit).all()

        return jsonify({
            "logs": [row.public_data() for row in rows],
            "total": total,
            "page": page,
            "limit": limit
        }), 200

    @admin.route("/achievement-definitions", methods=["GET"])
    @token_required(admin_only=True)
    def list_achievement_definitions():
        rows = AchievementDefinition.query.order_by(AchievementDefinition.required_xp.asc(), AchievementDefinition.id.asc()).all()
        return jsonify({"definitions": [row.public_data() for row in rows]}), 200

    @admin.route("/achievement-definitions", methods=["POST"])
    @token_required(admin_only=True)
    def create_achievement_definition():
        data = request.get_json(silent=True) or {}
        title = data.get("title", "")
        description = data.get("description", "")
        icon = data.get("icon", "trophy")
        required_xp = data.get("required_xp")
        if not isinstance(title, str) or not title.strip() or len(title.strip()) > 100:
            return jsonify({"error": "Title must be 1–100 characters"}), 400
        if not isinstance(description, str) or not description.strip() or len(description.strip()) > 250:
            return jsonify({"error": "Description must be 1–250 characters"}), 400
        if not isinstance(icon, str) or icon not in {"trophy", "star", "zap", "users", "gem", "coins"}:
            return jsonify({"error": "Choose a supported achievement icon"}), 400
        if isinstance(required_xp, bool) or not isinstance(required_xp, int) or required_xp < 1 or required_xp > 10000000:
            return jsonify({"error": "required_xp must be an integer between 1 and 10,000,000"}), 400
        if AchievementDefinition.query.filter(func.lower(AchievementDefinition.title) == title.strip().lower()).first():
            return jsonify({"error": "An achievement with this title already exists"}), 409
        try:
            row = AchievementDefinition(title=title.strip(), description=description.strip(), icon=icon, required_xp=required_xp, is_active=True)
            db.session.add(row)
            db.session.flush()
            record_audit("Achievement definition created", "achievement_definition", row.id, f"{row.title}; required XP={row.required_xp}")
            db.session.commit()
            return jsonify({"message": "Achievement definition created", "definition": row.public_data()}), 201
        except Exception:
            db.session.rollback()
            app.logger.exception("Achievement definition creation failed")
            return jsonify({"error": "Could not create achievement definition"}), 500

    @admin.route("/achievement-definitions/<int:definition_id>", methods=["PATCH"])
    @token_required(admin_only=True)
    def update_achievement_definition(definition_id):
        row = db.session.get(AchievementDefinition, definition_id)
        if not row:
            return jsonify({"error": "Achievement definition not found"}), 404
        data = request.get_json(silent=True) or {}
        title = data.get("title", row.title)
        description = data.get("description", row.description)
        icon = data.get("icon", row.icon)
        required_xp = data.get("required_xp", row.required_xp)
        is_active = data.get("is_active", row.is_active)
        if not isinstance(title, str) or not title.strip() or len(title.strip()) > 100:
            return jsonify({"error": "Title must be 1–100 characters"}), 400
        if not isinstance(description, str) or not description.strip() or len(description.strip()) > 250:
            return jsonify({"error": "Description must be 1–250 characters"}), 400
        if not isinstance(icon, str) or icon not in {"trophy", "star", "zap", "users", "gem", "coins"}:
            return jsonify({"error": "Choose a supported achievement icon"}), 400
        if isinstance(required_xp, bool) or not isinstance(required_xp, int) or required_xp < 1 or required_xp > 10000000:
            return jsonify({"error": "required_xp must be an integer between 1 and 10,000,000"}), 400
        if not isinstance(is_active, bool):
            return jsonify({"error": "is_active must be a boolean"}), 400
        duplicate = AchievementDefinition.query.filter(
            func.lower(AchievementDefinition.title) == title.strip().lower(),
            AchievementDefinition.id != row.id
        ).first()
        if duplicate:
            return jsonify({"error": "Another achievement uses this title"}), 409
        try:
            row.title = title.strip()
            row.description = description.strip()
            row.icon = icon
            row.required_xp = required_xp
            row.is_active = is_active
            row.updated_at = datetime.now(timezone.utc)
            record_audit("Achievement definition updated", "achievement_definition", row.id, f"{row.title}; required XP={row.required_xp}; active={row.is_active}")
            db.session.commit()
            return jsonify({"message": "Achievement definition updated", "definition": row.public_data()}), 200
        except Exception:
            db.session.rollback()
            app.logger.exception("Achievement definition update failed")
            return jsonify({"error": "Could not update achievement definition"}), 500

    @admin.route("/achievement-definitions/<int:definition_id>", methods=["DELETE"])
    @token_required(admin_only=True)
    def deactivate_achievement_definition(definition_id):
        row = db.session.get(AchievementDefinition, definition_id)
        if not row:
            return jsonify({"error": "Achievement definition not found"}), 404
        try:
            row.is_active = False
            row.updated_at = datetime.now(timezone.utc)
            record_audit("Achievement definition deactivated", "achievement_definition", row.id, row.title)
            db.session.commit()
            return jsonify({"message": "Achievement definition deactivated"}), 200
        except Exception:
            db.session.rollback()
            app.logger.exception("Achievement definition deactivation failed")
            return jsonify({"error": "Could not deactivate achievement definition"}), 500

    @admin.route("/levels", methods=["GET"])
    @token_required(admin_only=True)
    def list_levels():
        rows = LevelDefinition.query.order_by(LevelDefinition.level.asc()).all()
        return jsonify({"levels": [{
            "id": row.id, "level": row.level, "name": row.name,
            "min_xp": row.min_xp, "badge_color": row.badge_color,
            "is_active": row.is_active
        } for row in rows]}), 200

    @admin.route("/levels/<int:level_id>", methods=["PATCH"])
    @token_required(admin_only=True)
    def update_level(level_id):
        data = request.get_json(silent=True) or {}
        row = db.session.get(LevelDefinition, level_id)
        if not row:
            return jsonify({"error": "Level not found"}), 404
        name = data.get("name", row.name)
        min_xp = data.get("min_xp", row.min_xp)
        is_active = data.get("is_active", row.is_active)
        badge_color = data.get("badge_color", row.badge_color)
        if not isinstance(name, str) or not name.strip() or len(name.strip()) > 80:
            return jsonify({"error": "Level name must be 1–80 characters"}), 400
        if isinstance(min_xp, bool) or not isinstance(min_xp, int) or min_xp < 0:
            return jsonify({"error": "min_xp must be a non-negative integer"}), 400
        if not isinstance(is_active, bool):
            return jsonify({"error": "is_active must be a boolean"}), 400
        if not isinstance(badge_color, str) or len(badge_color) > 20:
            return jsonify({"error": "Invalid badge color"}), 400
        duplicate = LevelDefinition.query.filter(
            LevelDefinition.min_xp == min_xp, LevelDefinition.id != row.id
        ).first()
        if duplicate:
            return jsonify({"error": "Another level already uses this XP threshold"}), 409
        candidate_levels = LevelDefinition.query.order_by(LevelDefinition.level.asc()).all()
        candidate_config = []
        for item in candidate_levels:
            candidate_config.append((item.level, min_xp if item.id == row.id else item.min_xp, is_active if item.id == row.id else item.is_active))
        active_thresholds = [threshold for _, threshold, active in candidate_config if active]
        if not active_thresholds or active_thresholds[0] != 0 or active_thresholds != sorted(set(active_thresholds)):
            return jsonify({"error": "Active level XP thresholds must start at 0 and increase without duplicates"}), 400
        if not any(level == 1 and active for level, _, active in candidate_config):
            return jsonify({"error": "Level 1 must remain active"}), 400
        try:
            row.name = name.strip()
            row.min_xp = min_xp
            row.is_active = is_active
            row.badge_color = badge_color.strip()
            record_audit("Level configuration updated", "level", row.id,
                         f"{row.name}; threshold={row.min_xp}; active={row.is_active}")
            db.session.commit()
            return jsonify({"message": "Level updated"}), 200
        except Exception:
            db.session.rollback()
            app.logger.exception("Level configuration update failed")
            return jsonify({"error": "Could not update level"}), 500

    def ensure_profile_rows(user):
        metadata = UserProfileMetadata.query.filter_by(user_id=user.id).first()
        progress = UserProgress.query.filter_by(user_id=user.id).first()
        balance = RewardBalance.query.filter_by(user_id=user.id).first()
        if metadata is None:
            import secrets
            metadata = UserProfileMetadata(
                user_id=user.id, referral_code="VLP" + secrets.token_hex(4).upper(),
                account_status="Active", member_since=None
            )
            db.session.add(metadata)
        if progress is None:
            progress = UserProgress(user_id=user.id, xp=0)
            db.session.add(progress)
        if balance is None:
            balance = RewardBalance(user_id=user.id)
            db.session.add(balance)
        try:
            db.session.flush()
        except IntegrityError:
            # React StrictMode or parallel requests can both initialize a legacy row.
            # Roll back the losing insert and re-read the rows created by the winner.
            db.session.rollback()
            metadata = UserProfileMetadata.query.filter_by(user_id=user.id).first()
            progress = UserProgress.query.filter_by(user_id=user.id).first()
            balance = RewardBalance.query.filter_by(user_id=user.id).first()
            if metadata is None or progress is None or balance is None:
                raise
        return metadata, progress, balance

    def build_level_progress(xp):
        levels = LevelDefinition.query.filter_by(is_active=True).order_by(
            LevelDefinition.min_xp.asc()
        ).all()
        if not levels:
            return {"configured": False, "current_xp": xp}
        current = levels[0]
        next_level = None
        for row in levels:
            if row.min_xp <= xp:
                current = row
            elif next_level is None:
                next_level = row
        if next_level is None:
            return {
                "configured": True, "is_max_level": True,
                "current_level": current.level, "current_level_name": current.name,
                "current_xp": xp, "next_level": None, "next_level_name": None,
                "next_level_xp": None, "xp_remaining": 0, "progress_percent": 100,
                "badge_color": current.badge_color
            }
        span = max(next_level.min_xp - current.min_xp, 1)
        progress_percent = max(0, min(100, round((xp - current.min_xp) / span * 100)))
        return {
            "configured": True, "is_max_level": False,
            "current_level": current.level, "current_level_name": current.name,
            "current_xp": xp, "next_level": next_level.level,
            "next_level_name": next_level.name, "next_level_xp": next_level.min_xp,
            "xp_remaining": max(0, next_level.min_xp - xp),
            "progress_percent": progress_percent, "badge_color": current.badge_color
        }

    def build_user_achievements(user_id, xp):
        definitions = AchievementDefinition.query.filter_by(is_active=True).order_by(
            AchievementDefinition.required_xp.asc(), AchievementDefinition.id.asc()
        ).all()
        existing = Achievement.query.filter_by(user_id=user_id).order_by(Achievement.id.asc()).all()
        results = []
        included_titles = set()
        if definitions:
            for definition in definitions:
                required = int(definition.required_xp)
                current = min(int(xp), required) if required > 0 else required
                done = int(xp) >= required
                results.append({
                    "id": f"definition-{definition.id}",
                    "definition_id": definition.id,
                    "title": definition.title,
                    "description": definition.description,
                    "progress": current,
                    "target": required,
                    "status": "Completed" if done else "In Progress",
                    "icon": definition.icon,
                    "required_xp": required,
                    "is_unlocked": done,
                })
                included_titles.add(definition.title.strip().lower())
        for item in existing:
            if item.title.strip().lower() not in included_titles:
                results.append(item.public_data())
        return results

    def build_recent_activity(user_id, limit=10):
        """Build a feed from persisted user activity and ledger entries only."""
        items = []
        activity_rows = RewardActivity.query.filter_by(user_id=user_id).order_by(
            RewardActivity.id.desc()
        ).limit(50).all()
        for item in activity_rows:
            # Wallet adjustments also have a ledger entry; show the ledger once.
            if item.title == "Reward balance adjusted":
                continue
            items.append({
                "id": f"activity-{item.id}", "title": item.title,
                "detail": item.detail, "amount": item.amount, "icon": item.icon,
                "status": item.status,
                "created_at": item.created_at.isoformat() if item.created_at else None
            })

        transaction_rows = WalletTransaction.query.filter_by(user_id=user_id).order_by(
            WalletTransaction.id.desc()
        ).limit(50).all()
        for item in transaction_rows:
            items.append({
                "id": f"transaction-{item.id}", "title": item.transaction_type,
                "detail": item.description,
                "amount": f"{item.amount:+,} {item.balance_type}",
                "icon": "coins", "status": "Completed",
                "created_at": item.created_at.isoformat() if item.created_at else None
            })

        items.sort(key=lambda item: item.get("created_at") or "", reverse=True)
        return items[:limit]

    BALANCE_FIELD_BY_CURRENCY = {
        "VE": "ve_balance", "SVE": "sve_balance", "GEMS": "gems", "TOKENS": "tokens"
    }

    @profile.route("/achievements", methods=["GET"])
    @token_required()
    def user_achievements():
        progress = UserProgress.query.filter_by(user_id=g.current_user.id).first()
        xp = int(progress.xp) if progress else 0
        return jsonify({"achievements": build_user_achievements(g.current_user.id, xp)}), 200

    @profile.route("/wallet/transactions", methods=["GET"])
    @token_required()
    def user_wallet_transactions():
        page = max(request.args.get("page", 1, type=int), 1)
        limit = min(max(request.args.get("limit", 30, type=int), 1), 100)
        query = WalletTransaction.query.filter_by(user_id=g.current_user.id).order_by(WalletTransaction.id.desc())
        total = query.count()
        rows = query.offset((page - 1) * limit).limit(limit).all()
        return jsonify({"transactions": [row.public_data() for row in rows], "total": total, "page": page, "limit": limit}), 200

    @profile.route("/withdrawals", methods=["GET"])
    @token_required()
    def user_withdrawals():
        rows = Withdrawal.query.filter_by(user_id=g.current_user.id).order_by(Withdrawal.id.desc()).all()
        result = []
        for row in rows:
            history = WithdrawalStatusHistory.query.filter_by(withdrawal_id=row.id).order_by(WithdrawalStatusHistory.id.asc()).all()
            item = row.public_data()
            item["status_history"] = [entry.public_data() for entry in history]
            result.append(item)
        return jsonify({"withdrawals": result}), 200

    @profile.route("/withdrawals", methods=["POST"])
    @token_required()
    def create_user_withdrawal():
        data = request.get_json(silent=True) or {}
        amount = data.get("amount")
        currency_input = data.get("currency", "VE")
        currency = str(currency_input).strip().upper() if isinstance(currency_input, str) else ""
        balance_type = BALANCE_FIELD_BY_CURRENCY.get(currency)
        if isinstance(amount, bool) or not isinstance(amount, int) or amount <= 0 or amount > 1000000:
            return jsonify({"error": "Withdrawal amount must be a positive integer up to 1,000,000"}), 400
        if not balance_type:
            return jsonify({"error": "Supported withdrawal assets are VE, SVE, Gems and Tokens"}), 400
        try:
            balance = RewardBalance.query.filter_by(user_id=g.current_user.id).with_for_update().first()
            if not balance or int(getattr(balance, balance_type)) < amount:
                return jsonify({"error": "Insufficient available balance"}), 400
            previous_balance = int(getattr(balance, balance_type))
            new_balance = previous_balance - amount
            setattr(balance, balance_type, new_balance)
            display_currency = {"VE": "VE", "SVE": "SVE", "GEMS": "Gems", "TOKENS": "Tokens"}[currency]
            withdrawal = Withdrawal(
                user_id=g.current_user.id, amount=amount, currency=display_currency,
                balance_type=balance_type, funds_reserved=True, status="Pending"
            )
            db.session.add(withdrawal)
            db.session.flush()
            db.session.add(WalletTransaction(
                user_id=g.current_user.id, balance_type=balance_type, amount=-amount,
                previous_balance=previous_balance, new_balance=new_balance,
                transaction_type="Withdrawal reservation",
                description=f"Balance reserved for withdrawal request #{withdrawal.id}"
            ))
            db.session.add(RewardActivity(
                user_id=g.current_user.id, title="Withdrawal request submitted",
                detail=f"Request #{withdrawal.id} is awaiting administrator review.",
                amount=f"-{amount:,} {display_currency}", icon="wallet", status="Pending"
            ))
            db.session.add(WithdrawalStatusHistory(
                withdrawal_id=withdrawal.id, actor_id=g.current_user.id,
                actor_role="user", from_status=None, to_status="Pending",
                note="Withdrawal request submitted"
            ))
            db.session.commit()
            return jsonify({"message": "Withdrawal request submitted for review", "withdrawal": withdrawal.public_data(), "rewards": balance.public_data()}), 201
        except Exception:
            db.session.rollback()
            app.logger.exception("User withdrawal request failed")
            return jsonify({"error": "Could not submit withdrawal request"}), 500

    @profile.route("/referrals", methods=["GET"])
    @token_required()
    def user_referral_records():
        rows = Referral.query.filter_by(referrer_id=g.current_user.id).order_by(Referral.id.desc()).all()
        return jsonify({"referrals": [row.public_data() for row in rows]}), 200

    @profile.route("/activity", methods=["GET"])
    @token_required()
    def user_recent_activity():
        try:
            return jsonify({"activities": build_recent_activity(g.current_user.id, limit=50)}), 200
        except Exception:
            app.logger.exception("Failed to fetch user activity")
            return jsonify({"error": "Could not fetch recent activity"}), 500

    @profile.route("/summary", methods=["GET"])
    @token_required()
    def user_profile_summary():
        try:
            user = g.current_user
            metadata, progress, balance = ensure_profile_rows(user)
            achievements = build_user_achievements(user.id, int(progress.xp))

            user_withdrawals = Withdrawal.query.filter_by(user_id=user.id).all()
            status_values = [str(item.status or "").lower() for item in user_withdrawals]
            successful = [item for item in user_withdrawals if str(item.status or "").lower() in {"approved", "completed"}]
            withdrawn_by_currency = {}
            for item in successful:
                currency = str(item.currency or "Unknown")
                withdrawn_by_currency[currency] = withdrawn_by_currency.get(currency, 0) + int(item.amount or 0)
            withdrawal_summary = {
                "total_requests": len(user_withdrawals),
                "pending": sum(1 for value in status_values if value == "pending"),
                "approved": sum(1 for value in status_values if value in {"approved", "completed"}),
                "rejected": sum(1 for value in status_values if value in {"rejected", "failed"}),
                "withdrawn_amount": next(iter(withdrawn_by_currency.values())) if len(withdrawn_by_currency) == 1 else (0 if not withdrawn_by_currency else None),
                "withdrawn_currency": next(iter(withdrawn_by_currency.keys())) if len(withdrawn_by_currency) == 1 else ("Multiple currencies" if withdrawn_by_currency else ""),
                "withdrawn_by_currency": [{"currency": key, "amount": value} for key, value in sorted(withdrawn_by_currency.items())]
            }

            user_referrals = Referral.query.filter_by(referrer_id=user.id).all()
            referral_statuses = [str(item.status or "").lower() for item in user_referrals]
            successful_referrals = [item for item in user_referrals if str(item.status or "").lower() in {"success", "successful", "completed", "approved"}]
            referral_summary = {
                "referral_code": metadata.referral_code,
                "total": len(user_referrals),
                "successful": len(successful_referrals),
                "pending": sum(1 for value in referral_statuses if value == "pending"),
                "rewards_earned": sum(int(item.reward_amount or 0) for item in successful_referrals)
            }

            activity_items = build_recent_activity(user.id, limit=10)

            response = {
                "profile": {
                    **user.public_data(),
                    "referral_code": metadata.referral_code,
                    "account_status": metadata.account_status,
                    "profile_image_url": metadata.profile_image_url,
                    "member_since": metadata.member_since.isoformat() if metadata.member_since else None
                },
                "rewards": {**balance.public_data(), "xp": int(progress.xp)},
                "level_progress": build_level_progress(int(progress.xp)),
                "achievements": achievements,
                "withdrawals": withdrawal_summary,
                "referrals": referral_summary,
                "recent_activity": activity_items[:10]
            }
            db.session.commit()
            return jsonify(response), 200
        except Exception:
            db.session.rollback()
            app.logger.exception("Profile summary failed")
            return jsonify({"error": "Could not load profile summary"}), 500

    app.register_blueprint(admin)
    app.register_blueprint(profile)
