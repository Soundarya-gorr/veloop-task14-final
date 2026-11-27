# Security Notes

## Implemented controls

- Passwords use Werkzeug password hashing; plaintext passwords are not stored.
- JWTs are signed with `JWT_SECRET_KEY` and expire after `JWT_ACCESS_TOKEN_MINUTES`.
- Profile/wallet/referral/activity endpoints derive ownership from the verified token.
- Admin endpoints check the server-side database role; hiding the Admin navigation item is not treated as the security boundary.
- Suspended normal-user accounts are denied protected API access.
- Login and registration use a basic per-process IP rate limit.
- Reward and XP administrative adjustments require reasons and produce persisted transaction/activity/audit records.
- Withdrawal requests reserve a user's internal balance. Admin status changes allow only Pending → Approved/Rejected; rejection requires a reason and reverses the reservation.
- Referral decisions allow only Pending → Successful/Rejected; the decision and optional VE reward are recorded.
- CORS uses an explicit allowed-origin list and basic browser security headers are set.
- `.env` files, actual secrets, and local SQLite data are excluded from the package.

## Required deployment controls

- Generate a unique random `JWT_SECRET_KEY` of at least 32 characters and store it in the host's secret manager.
- Use HTTPS for frontend and API; set `CLIENT_ORIGIN` to exact deployed frontend origins.
- Use a separate demo/production database and least-privilege database credentials.
- Rotate any credential ever committed, pasted into a public repo, or exposed in a screenshot.
- Use a distributed rate-limit store/gateway when running multiple backend instances.
- Back up the database and define retention/incident procedures.
- Never expose a production admin password in frontend code, demo banners, screenshots or public documentation.

## Known security limitations

This is a development/internship foundation, not a production security certification. Bearer JWTs are currently stored by the browser client; production should assess HTTP-only secure cookie/refresh-token rotation with CSRF protection. The basic rate limiter is process-local. Email verification, password recovery and multi-factor authentication require a real trusted email/authentication provider. External payout provider safeguards are not implemented because no provider integration or production rules were supplied.
