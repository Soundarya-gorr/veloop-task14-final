# Testing Guide and Results

## Automated backend tests

From `backend/` with the virtual environment active and `requirements.txt` installed:

```powershell
python -m unittest test_api.py -v
```

The isolated in-memory SQLite tests cover authenticated profile summaries/empty states, role-protected admin endpoints, audited reward and XP adjustments, level configuration access, account suspension, withdrawal reservation/refund/status history, referral registration, achievement catalog authorization/unlocks and user-scoped wallet transactions.

## Frontend build

From `frontend/`:

```powershell
npm ci
npm run build
```

## Manual browser scenarios

1. Register a test user and log in.
2. Open `/user-profile`, refresh, and confirm data is loaded from `/profile/summary`.
3. Verify that a new user sees zero balances and real empty states until records exist.
4. Copy the member ID and referral code.
5. Edit name/email and confirm the update persists after re-login.
6. Register a second user using the first user's referral code; verify the referrer sees a Pending referral.
7. Sign in as admin and review Dashboard, Users, Transactions, Withdrawals, Referrals, Audit Logs, Levels and Achievement Catalog.
8. Create an achievement definition and verify it displays as in progress until admin-authorized XP raises the account to the threshold.
9. Credit a test user's VE balance. Create a withdrawal request; verify the balance is reserved and a Pending record is created.
10. Reject that withdrawal with a reason; verify the reserved amount is refunded and history/activity/audit records are present. Also test approval on a separate disposable test request.
11. Approve/reject a pending referral with a reason. Verify reward credit and audit records when applicable.
12. Suspend a test user and verify protected user APIs return 403; restore the account.
13. Use a normal user token against `/admin/dashboard`; expected result is 403.
14. Verify a user cannot retrieve another account's wallet or activity by changing a query string; the authenticated identity must remain authoritative.
15. Check 320px, 375px, 768px, 1280px, 1440px and 1920px layouts and keyboard/focus behavior.

## Verification in the packaging environment

- Backend Python source and test files were syntax-compiled.
- Frontend JSX/JavaScript files passed a transpile/parser check.
- CSS and JSON files passed static parsing.
- Full backend integration tests were not run in this packaging environment because the Flask dependencies were unavailable and package download could not be completed.
- The latest modified frontend production build was not completed in this packaging environment because the npm package registry was unreachable during dependency installation. Run the build locally before submission.
- No external wallet/payout provider, email verification service, live hosted database or deployment account was provided; those integrations remain environment-dependent.

Do not mark environment-blocked checks as passed until you run them locally and record the real output.
