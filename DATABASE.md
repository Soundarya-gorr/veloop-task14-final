# Database and Data Ownership

The backend uses Flask-SQLAlchemy. For a local beginner setup, the app creates `backend/instance/veloop_task14.db` using SQLite. No SQL*Plus, MySQL Server or Workbench is required. If the environment supplies a complete SQLAlchemy `DATABASE_URL`, it is used; otherwise MySQL is selected only when `DB_HOST`, `DB_NAME` and `DB_USER` are all configured.

## Tables

- `users`: ID, display name, unique email, password hash and role.
- `reward_balances`: one row per user; VE, SVE, Gems and Tokens balances.
- `reward_activities`: persisted human-readable reward/account events.
- `wallet_transactions`: signed asset movement ledger, with optional previous/new balances for audited changes.
- `user_profile_metadata`: unique referral code, account status, optional profile image URL and member-since date.
- `user_progress`: one persisted XP total per user.
- `level_definitions`: level number, label, minimum XP, badge color and active flag.
- `achievements`: legacy/user-specific achievement progress records.
- `achievement_definitions`: admin-managed XP-threshold definitions. User unlock state is calculated server-side against persisted XP.
- `referrals`: referrer, referred account, applied referral code, status, reward amount and timestamp.
- `withdrawals`: amount, asset, status, internal reservation flag, admin note and timestamps.
- `withdrawal_status_history`: actor, old/new status, role, note and timestamp.
- `admin_audit_logs`: acting admin, action, target, reason/summary and timestamp.

## Relationships and ownership

- A user can own one reward-balance row, one profile-metadata row and one XP-progress row.
- Activities, wallet transactions, achievements, withdrawals and referrals are associated with user IDs.
- Protected user endpoints use the user ID from the signed JWT. They do not accept an arbitrary user ID to select a profile or wallet.
- A referral record links the existing referrer to the newly registered referred account. A referral is initially Pending.
- Withdrawal records reserve an internal asset amount at request time. The system is an approval workflow only; it does not connect to a bank/UPI payout provider.
- Admin wallet/XP changes and reviewed withdrawal/referral transitions create audit/activity/ledger records.

## Data rules

- New users start with zero balances and zero XP.
- No read API fabricates sample activity, balances or achievements.
- `member_since` is null for old accounts where the original date was not stored; do not infer it from unrelated timestamps.
- Only Approved/Completed withdrawal records contribute to withdrawn totals; Pending/Rejected do not.
- Only successful referral statuses contribute to successful counts and rewards.
- Starter level thresholds are configurable development defaults, not authoritative platform rules.

## Initialization and migrations

From `backend/`, run:

```powershell
python init_db.py
```

Initialization creates missing tables and applies additive nullable/defaulted column migrations for older local databases. It does not delete existing data or overwrite reward balances. Back up `instance/veloop_task14.db` before manually changing or deleting records.
