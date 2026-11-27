"""Create new tables, apply the additive RewardActivity timestamp migration, and seed starter levels."""
from app import app, db, initialize_database


if __name__ == "__main__":
    with app.app_context():
        initialize_database()
    print("Database initialization completed.")
