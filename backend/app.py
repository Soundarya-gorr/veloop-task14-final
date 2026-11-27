
import os
import secrets
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from functools import wraps

import jwt
from dotenv import load_dotenv
from flask import Flask, jsonify, request, g
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import URL, text, inspect
from werkzeug.security import generate_password_hash, check_password_hash

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BASE_DIR, ".env"))

app = Flask(__name__)

JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")
if not JWT_SECRET_KEY:
    raise RuntimeError("JWT_SECRET_KEY is missing from backend/.env")

TOKEN_MINUTES = int(os.getenv("JWT_ACCESS_TOKEN_MINUTES", "60"))

allowed_origins = [
    origin.strip() for origin in os.getenv(
        "CLIENT_ORIGIN",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173"
    ).split(",") if origin.strip()
]

CORS(
    app,
    resources={r"/*": {"origins": allowed_origins}},
    methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
    supports_credentials=False
)

# Local-first database setup:
# - If DATABASE_URL is set, use it as provided.
# - If all MySQL connection fields are set, use MySQL.
# - Otherwise, use a local SQLite file so the project can run without
#   installing MySQL Server or MySQL Workbench.
database_url = os.getenv("DATABASE_URL", "").strip()
if not database_url:
    mysql_host = os.getenv("DB_HOST", "").strip()
    mysql_name = os.getenv("DB_NAME", "").strip()
    mysql_user = os.getenv("DB_USER", "").strip()
    if mysql_host and mysql_name and mysql_user:
        database_url = URL.create(
            drivername="mysql+pymysql",
            username=mysql_user,
            password=os.getenv("DB_PASSWORD", ""),
            host=mysql_host,
            port=int(os.getenv("DB_PORT") or "3306"),
            database=mysql_name,
        )
    else:
        sqlite_dir = os.path.join(BASE_DIR, "instance")
        os.makedirs(sqlite_dir, exist_ok=True)
        database_url = URL.create(
            drivername="sqlite",
            database=os.path.join(sqlite_dir, "veloop_task14.db"),
        )

ssl_ca = os.path.join(BASE_DIR, os.getenv("DB_SSL_CA", "aiven-ca.pem"))
database_driver = getattr(database_url, "drivername", str(database_url).split(":", 1)[0])
engine_options = {}
if database_driver.startswith("mysql") and os.path.isfile(ssl_ca):
    engine_options = {"connect_args": {"ssl": {"ca": ssl_ca}}}

app.config["SQLALCHEMY_DATABASE_URI"] = database_url
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
app.config["SQLALCHEMY_ENGINE_OPTIONS"] = engine_options

db = SQLAlchemy(app)


_auth_attempts = defaultdict(deque)

def auth_rate_limit(function):
    """Basic per-process guard for login/register endpoints (10 attempts/15 min/IP)."""
    @wraps(function)
    def wrapped(*args, **kwargs):
        now = datetime.now(timezone.utc).timestamp()
        key = request.remote_addr or "unknown"
        attempts = _auth_attempts[key]
        while attempts and now - attempts[0] > 900:
            attempts.popleft()
        if len(attempts) >= 10:
            return jsonify({"error": "Too many authentication attempts. Try again later."}), 429
        attempts.append(now)
        return function(*args, **kwargs)
    return wrapped


@app.after_request
def add_security_headers(response):
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
    return response


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), nullable=False, default="user")

    def public_data(self):
        return {
            "id": self.id,
            "name": self.name,
            "email": self.email,
            "role": self.role
        }


def create_token(user):
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user.id),
        "iat": now,
        "exp": now + timedelta(minutes=TOKEN_MINUTES)
    }
    return jwt.encode(payload, JWT_SECRET_KEY, algorithm="HS256")


def token_required(admin_only=False):
    def decorator(function):
        @wraps(function)
        def wrapper(*args, **kwargs):
            header = request.headers.get("Authorization", "")
            parts = header.split()

            if len(parts) != 2 or parts[0].lower() != "bearer":
                return jsonify({"error": "Authentication token required"}), 401

            try:
                payload = jwt.decode(
                    parts[1],
                    JWT_SECRET_KEY,
                    algorithms=["HS256"]
                )
                user_id = int(payload["sub"])
            except (jwt.InvalidTokenError, ValueError, KeyError, TypeError):
                return jsonify({"error": "Invalid or expired token"}), 401

            user = db.session.get(User, user_id)
            if not user:
                return jsonify({"error": "User account not found"}), 401

            # Apply persisted account restrictions to normal user sessions.
            profile_model = globals().get("UserProfileMetadata")
            if user.role != "admin" and profile_model is not None:
                metadata = profile_model.query.filter_by(user_id=user.id).first()
                if metadata and str(metadata.account_status).lower() != "active":
                    return jsonify({"error": "This account is suspended. Contact support."}), 403

            if admin_only and user.role != "admin":
                return jsonify({"error": "Administrator access required"}), 403

            g.current_user = user
            return function(*args, **kwargs)

        return wrapper
    return decorator
class RewardBalance(db.Model):
    __tablename__ = "reward_balances"

    id = db.Column(db.Integer, primary_key=True)

    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        unique=True,
        nullable=False
    )

    # New accounts start at zero. Existing stored balances are not overwritten.
    ve_balance = db.Column(db.Integer, nullable=False, default=0)
    sve_balance = db.Column(db.Integer, nullable=False, default=0)
    gems = db.Column(db.Integer, nullable=False, default=0)
    tokens = db.Column(db.Integer, nullable=False, default=0)

    def public_data(self):
        return {
            "ve_balance": self.ve_balance,
            "sve_balance": self.sve_balance,
            "gems": self.gems,
            "tokens": self.tokens
        }
class RewardActivity(db.Model):
    __tablename__ = "reward_activities"

    id = db.Column(db.Integer, primary_key=True)

    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=False
    )

    title = db.Column(db.String(150), nullable=False)
    detail = db.Column(db.String(150), nullable=False)
    amount = db.Column(db.String(50), nullable=False)
    icon = db.Column(db.String(30), nullable=False)
    status = db.Column(db.String(30), nullable=False, default="Completed")
    created_at = db.Column(db.DateTime, nullable=True, default=lambda: datetime.now(timezone.utc))

    def public_data(self):
        return {
            "id": self.id,
            "title": self.title,
            "detail": self.detail,
            "amount": self.amount,
            "icon": self.icon,
            "status": self.status,
            "created_at": self.created_at.isoformat() if self.created_at else None
        }
@app.route("/reward-activity", methods=["GET"])
@token_required()
def get_reward_activity():
    try:
        activities = RewardActivity.query.filter_by(
            user_id=g.current_user.id
        ).order_by(RewardActivity.id.desc()).limit(50).all()
        return jsonify({"activities": [item.public_data() for item in activities]}), 200
    except Exception:
        db.session.rollback()
        app.logger.exception("Failed to fetch reward activity")
        return jsonify({"error": "Could not fetch reward activity"}), 500


class Achievement(db.Model):
    __tablename__ = "achievements"

    id = db.Column(db.Integer, primary_key=True)

    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=False
    )

    title = db.Column(db.String(100), nullable=False)
    description = db.Column(db.String(200), nullable=False)
    progress = db.Column(db.Integer, nullable=False, default=0)
    target = db.Column(db.Integer, nullable=False, default=1)
    status = db.Column(db.String(30), nullable=False)
    icon = db.Column(db.String(30), nullable=False)

    def public_data(self):
        return {
            "id": self.id,
            "title": self.title,
            "description": self.description,
            "progress": self.progress,
            "target": self.target,
            "status": self.status,
            "icon": self.icon
        }


class UserProfileMetadata(db.Model):
    __tablename__ = "user_profile_metadata"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), unique=True, nullable=False, index=True)
    referral_code = db.Column(db.String(24), unique=True, nullable=False, index=True)
    account_status = db.Column(db.String(20), nullable=False, default="Active")
    profile_image_url = db.Column(db.String(500), nullable=True)
    # NULL for legacy users whose original registration date was not recorded.
    member_since = db.Column(db.DateTime, nullable=True)


class UserProgress(db.Model):
    __tablename__ = "user_progress"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), unique=True, nullable=False, index=True)
    xp = db.Column(db.Integer, nullable=False, default=0)
    updated_at = db.Column(db.DateTime, nullable=False, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))


class LevelDefinition(db.Model):
    __tablename__ = "level_definitions"

    id = db.Column(db.Integer, primary_key=True)
    level = db.Column(db.Integer, unique=True, nullable=False)
    name = db.Column(db.String(80), nullable=False)
    min_xp = db.Column(db.Integer, nullable=False, unique=True)
    badge_color = db.Column(db.String(20), nullable=False, default="violet")
    is_active = db.Column(db.Boolean, nullable=False, default=True)


class Referral(db.Model):
    """A persisted referral relationship created when a new user registers with a code."""
    __tablename__ = "referrals"

    id = db.Column(db.Integer, primary_key=True)
    referrer_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    referred_user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True, unique=True, index=True)
    referral_code = db.Column(db.String(50), nullable=False, index=True)
    status = db.Column(db.String(20), nullable=False, default="Pending")
    reward_amount = db.Column(db.Integer, nullable=False, default=0)
    created_at = db.Column(db.DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))

    def public_data(self):
        referrer = db.session.get(User, self.referrer_id)
        referred = db.session.get(User, self.referred_user_id) if self.referred_user_id else None
        return {
            "id": self.id,
            "referrer_id": self.referrer_id,
            "referrer_name": referrer.name if referrer else "Unknown",
            "referred_user_id": self.referred_user_id,
            "referred_user_name": referred.name if referred else None,
            "referral_code": self.referral_code,
            "status": self.status,
            "reward_amount": self.reward_amount,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }

@app.route("/achievements", methods=["GET"])
@token_required()
def get_achievements():
    try:
        achievements = Achievement.query.filter_by(
            user_id=g.current_user.id
        ).order_by(Achievement.id.asc()).all()
        return jsonify({
            "achievements": [item.public_data() for item in achievements]
        }), 200
    except Exception:
        db.session.rollback()
        app.logger.exception("Failed to fetch achievements")
        return jsonify({"error": "Could not fetch achievements"}), 500


@app.route("/", methods=["GET"])
def home():
    return jsonify({
        "message": "Welcome to VELoop User Profile API!",
        "status": "Backend is running successfully"
    }), 200


@app.route("/test-db", methods=["GET"])
def test_db():
    try:
        db.session.execute(text("SELECT 1"))
        return jsonify({"message": "Database connected successfully", "driver": db.engine.dialect.name}), 200
    except Exception:
        db.session.rollback()
        app.logger.exception("Database connection test failed")
        return jsonify({"error": "Database connection failed"}), 500


@app.route("/register", methods=["POST"])
@auth_rate_limit
def register():
    data = request.get_json(silent=True) or {}

    name = data.get("name", "")
    email = data.get("email", "")
    password = data.get("password", "")

    if not all(isinstance(value, str) for value in (name, email, password)):
        return jsonify({"error": "Invalid input"}), 400

    name = name.strip()
    email = email.strip().lower()

    if not name or not email or not password:
        return jsonify({"error": "Name, email and password are required"}), 400

    if len(name) > 100 or len(email) > 120:
        return jsonify({"error": "Name or email is too long"}), 400

    if "@" not in email or "." not in email.rsplit("@", 1)[-1]:
        return jsonify({"error": "Enter a valid email address"}), 400

    if len(password) < 8:
        return jsonify({"error": "Password must contain at least 8 characters"}), 400

    referral_code = data.get("referral_code", data.get("referralCode", ""))
    if referral_code is None:
        referral_code = ""
    if not isinstance(referral_code, str):
        return jsonify({"error": "Referral code must be text"}), 400
    referral_code = referral_code.strip().upper()
    referrer_metadata = None
    if referral_code:
        referrer_metadata = UserProfileMetadata.query.filter_by(referral_code=referral_code).first()
        if not referrer_metadata:
            return jsonify({"error": "Referral code is not valid"}), 400
        referrer_user = db.session.get(User, referrer_metadata.user_id)
        if not referrer_user or referrer_metadata.account_status.lower() != "active":
            return jsonify({"error": "This referral code is not currently active"}), 400

    if User.query.filter_by(email=email).first():
        return jsonify({"error": "Email already registered"}), 409

    user = User(
        name=name,
        email=email,
        password_hash=generate_password_hash(password),
        role="user"
    )

    try:
        db.session.add(user)
        db.session.flush()
        code = "VLP" + secrets.token_hex(4).upper()
        db.session.add(UserProfileMetadata(
            user_id=user.id,
            referral_code=code,
            account_status="Active",
            member_since=datetime.now(timezone.utc)
        ))
        db.session.add(UserProgress(user_id=user.id, xp=0))
        if referrer_metadata:
            db.session.add(Referral(
                referrer_id=referrer_metadata.user_id,
                referred_user_id=user.id,
                referral_code=referral_code,
                status="Pending",
                reward_amount=0,
            ))
            db.session.add(RewardActivity(
                user_id=referrer_metadata.user_id,
                title="New referral joined",
                detail="A user registered with your referral code. Reward eligibility is pending.",
                amount="Pending", icon="users", status="Pending"
            ))
            db.session.add(RewardActivity(
                user_id=user.id,
                title="Referral code applied",
                detail="Your account was registered using a referral code.",
                amount="—", icon="users", status="Recorded"
            ))
        db.session.commit()
        return jsonify({
            "message": "Registration successful",
            "user": user.public_data()
        }), 201
    except Exception:
        db.session.rollback()
        app.logger.exception("Registration failed")
        return jsonify({"error": "Registration failed"}), 500


@app.route("/login", methods=["POST"])
@auth_rate_limit
def login():
    data = request.get_json(silent=True) or {}

    email = data.get("email", "")
    password = data.get("password", "")

    if not isinstance(email, str) or not isinstance(password, str):
        return jsonify({"error": "Invalid input"}), 400

    user = User.query.filter_by(email=email.strip().lower()).first()

    if not user or not check_password_hash(user.password_hash, password):
        return jsonify({"error": "Invalid email or password"}), 401

    return jsonify({
        "message": "Login successful",
        "token": create_token(user),
        "expires_in": TOKEN_MINUTES * 60,
        "user": user.public_data()
    }), 200


@app.route("/me", methods=["GET"])
@token_required()
def get_me():
    return jsonify({"user": g.current_user.public_data()}), 200


@app.route("/me", methods=["PUT"])
@token_required()
def update_me():
    data = request.get_json(silent=True) or {}

    name = data.get("name")
    email = data.get("email")

    if not isinstance(name, str) or not isinstance(email, str):
        return jsonify({"error": "Name and email are required"}), 400

    name = name.strip()
    email = email.strip().lower()

    if not name or not email:
        return jsonify({"error": "Name and email are required"}), 400

    if len(name) > 100 or len(email) > 120:
        return jsonify({"error": "Name or email is too long"}), 400

    if "@" not in email or "." not in email.rsplit("@", 1)[-1]:
        return jsonify({"error": "Enter a valid email address"}), 400

    existing = User.query.filter(
        User.email == email,
        User.id != g.current_user.id
    ).first()

    if existing:
        return jsonify({"error": "Email already registered"}), 409

    try:
        g.current_user.name = name
        g.current_user.email = email
        db.session.commit()
        return jsonify({
            "message": "Profile updated successfully",
            "user": g.current_user.public_data()
        }), 200
    except Exception:
        db.session.rollback()
        app.logger.exception("Profile update failed")
        return jsonify({"error": "Profile update failed"}), 500
@app.route("/rewards", methods=["GET"])
@token_required()
def get_rewards():
    try:
        rewards = RewardBalance.query.filter_by(
            user_id=g.current_user.id
        ).first()

        # A read endpoint must not create or invent wallet records.
        return jsonify({
            "rewards": rewards.public_data() if rewards else {
                "ve_balance": 0, "sve_balance": 0, "gems": 0, "tokens": 0
            }
        }), 200

    except Exception:
        db.session.rollback()
        app.logger.exception("Failed to fetch rewards")
        return jsonify({"error": "Could not fetch rewards"}), 500

@app.route("/admin/check", methods=["GET"])
@token_required(admin_only=True)
def admin_check():
    return jsonify({
        "message": "Administrator access verified",
        "user": g.current_user.public_data()
    }), 200
from admin_routes import register_admin_routes

register_admin_routes(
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
)

def seed_default_level_definitions():
    """Create editable starter thresholds only when no level configuration exists."""
    if LevelDefinition.query.count() == 0:
        starter_levels = [
            (1, "Starter", 0, "slate"),
            (2, "Explorer", 500, "blue"),
            (3, "Achiever", 1500, "violet"),
            (4, "Champion", 3000, "gold"),
            (5, "Elite", 5000, "silver"),
            (6, "Legend", 8000, "gold"),
        ]
        db.session.add_all([
            LevelDefinition(level=level, name=name, min_xp=min_xp, badge_color=color)
            for level, name, min_xp, color in starter_levels
        ])
        db.session.commit()


def initialize_database():
    """Create missing tables and apply small, additive compatibility migrations."""
    db.create_all()
    migrations = {
        "reward_activities": {
            "created_at": "DATETIME NULL",
        },
        "user_profile_metadata": {
            "profile_image_url": "VARCHAR(500) NULL",
            "member_since": "DATETIME NULL",
        },
        "level_definitions": {
            "badge_color": "VARCHAR(20) NOT NULL DEFAULT 'violet'",
            "is_active": "BOOLEAN NOT NULL DEFAULT 1",
        },
        "withdrawals": {
            "balance_type": "VARCHAR(20) NULL",
            "funds_reserved": "BOOLEAN NOT NULL DEFAULT 0",
        },
        "wallet_transactions": {
            "balance_type": "VARCHAR(20) NULL",
            "previous_balance": "INTEGER NULL",
            "new_balance": "INTEGER NULL",
        },
    }
    inspector = inspect(db.engine)
    existing_tables = set(inspector.get_table_names())
    for table_name, columns in migrations.items():
        if table_name not in existing_tables:
            continue
        existing_columns = {column["name"] for column in inspector.get_columns(table_name)}
        for column_name, column_definition in columns.items():
            if column_name not in existing_columns:
                # Column names and definitions above are static allow-listed values.
                with db.engine.begin() as connection:
                    connection.execute(text(
                        f"ALTER TABLE {table_name} ADD COLUMN {column_name} {column_definition}"
                    ))
                existing_columns.add(column_name)
    seed_default_level_definitions()


if __name__ == "__main__":
    with app.app_context():
        initialize_database()

    app.run(host=os.getenv("HOST", "127.0.0.1"), port=int(os.getenv("PORT", "5000")), debug=False)