# Admin Guide

## Create or reset a development admin

From `backend/`, configure `ADMIN_SEED_EMAIL`, `ADMIN_SEED_NAME` and `ADMIN_SEED_PASSWORD` in the current environment, then run `python create_admin.py`. The password must be at least 12 characters. The script creates an admin when absent; it only rotates an existing admin password when `ADMIN_SEED_RESET_PASSWORD=true` is deliberately set. Do not store credentials in source code or commit them.

## Access and permissions

Sign in through the standard login page with the created admin account. The Admin navigation item is shown for a database-backed admin role, and all `/admin/*` endpoints repeat the role check server-side.

## Dashboard and user management

- Dashboard counts and balance/XP totals are queried from stored records.
- Users supports text search and status filtering, and opens account/profile details.
- Suspend/Restore requires a reason and creates an audit event. Suspended regular users cannot call protected user endpoints until restored.

## Wallet, rewards and XP

Use the selected user's details view. Reward/XP adjustments require a non-zero integer and an explanation. Reward balances cannot become negative. The backend stores previous/new balances for wallet adjustments and writes transaction/activity/audit records. XP adjustments are also reason-required and audited. For production, replace manual XP adjustments with validated reward-event integration.

## Level configuration

Open Admin > Levels. Edit name, XP threshold, active status or badge color. The backend validates the active thresholds: Level 1 must remain active at zero XP and active thresholds must be unique and increasing. Confirm actual platform thresholds before production use.

## Achievement catalog

Open Admin > Achievement Catalog to create/edit/deactivate definitions. Each definition has a title, description, icon and required XP. The user's unlock state is calculated by the backend from persisted XP; creating a catalog item does not grant an achievement by itself.

## Withdrawals

The user wallet page creates an internal request and reserves the selected balance. The admin can review it and move it from Pending to Approved or Rejected. Rejection requires a reason and refunds a reserved balance. Approval finalizes the internal debit but **does not transfer external funds**. A real payout adapter is required before using this as a live redemption feature.

## Referrals

New registration using a valid referral code creates a Pending relationship. The admin can mark a pending referral Successful or Rejected with a reason. A successful referral may credit the referrer with the configured VE amount; this is recorded in the wallet ledger and audit trail. Confirm actual eligibility rules and reward amounts with the platform owner.

## Audit logs

Audit Logs record administrative actions, affected records, reasons/summaries and timestamps. Never record passwords, JWTs or private credentials.
