# VELoop Rewards — Task 14

A full-stack rewards profile and protected administration application. The repository currently uses **React + Vite** on the frontend and **Flask + SQLAlchemy** on the backend. For beginner-friendly local development it defaults to a local SQLite database; MySQL can be selected through configuration.

> **Technology clarification:** The supplied Task 14 PDF specifies MERN. The project owner reported that faculty clarified the stack is flexible and MERN was only suggested. This package therefore preserves the existing Flask/SQLAlchemy application instead of performing a risky last-minute rewrite. Confirm that clarification with faculty before final submission.

## Current feature set

### User application
- Registration/login with hashed passwords and expiring JWT access tokens.
- Protected `/user-profile` experience backed by `GET /profile/summary`.
- Profile identity, member ID, referral code, account status and editable name/email.
- VE, SVE, Gems, Tokens and XP balances from persisted records.
- Server-calculated level progress based on editable level definitions.
- XP-threshold achievement catalog managed by an administrator; user unlock state is derived on the backend from persisted XP.
- Recent reward activity and wallet ledger entries.
- User-specific referral summary and referral registration support.
- User withdrawal requests with balance reservation, pending status history and refund on rejection. This is an internal demo workflow; it does **not** transfer funds to an external payout provider.
- Wallet transaction, withdrawal and referral pages; copyable member/referral IDs; loading, empty and error states.

### Admin application
- Protected dashboard and user search/details.
- Suspend/restore normal user accounts with a required reason.
- Audited VE/SVE/Gems/Tokens and XP adjustments.
- Wallet transaction listing.
- Withdrawal review with Pending → Approved/Rejected transitions, required rejection reason, history and reserved-balance refund on rejection.
- Referral review with Pending → Successful/Rejected transitions and optional VE reward credit.
- Editable level configuration and achievement definition catalog.
- Administrative audit logs.

### Security foundations
- Password hashes, signed expiring JWTs and server-side role checks.
- User endpoints derive ownership from the verified token.
- Suspended normal users are blocked from protected endpoints.
- Basic per-process login/registration rate limiting, allow-listed CORS and security headers.
- Wallet/XP administrator adjustments are reason-required and audited.

## Technology

- Frontend: React, Vite, JavaScript, Lucide React and custom responsive CSS.
- Backend: Python, Flask, Flask-CORS, Flask-SQLAlchemy, SQLAlchemy, PyJWT and Werkzeug.
- Local database: SQLite (automatic, no database application required).
- Optional configured database: MySQL through PyMySQL and `DATABASE_URL` or the `DB_*` variables.

## Project structure

```text
veloop-user-profile-main/
├── backend/
│   ├── app.py
│   ├── admin_routes.py
│   ├── create_admin.py
│   ├── init_db.py
│   ├── test_api.py
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   ├── AdminPanel.jsx
│   │   ├── AuthPage.jsx
│   │   └── api.js
│   ├── .env.example
│   ├── package.json
│   └── vercel.json
├── postman/veloop-task14.postman_collection.json
├── docs/
├── README.md
├── API_DOCUMENTATION.md
├── DATABASE.md
├── SECURITY.md
├── ADMIN_GUIDE.md
├── TESTING.md
├── DEMO_ACCESS.md
└── COMPLETION_STATUS.md
```

## Local setup — Windows PowerShell

### 1. Extract and open the folder

Extract the ZIP, then open `veloop-user-profile-main` in VS Code.

### 2. Configure the backend

Open a VS Code terminal:

```powershell
cd backend
Copy-Item .env.example .env
```

Open `backend/.env`. Generate a secret in the terminal:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Copy the generated value into `JWT_SECRET_KEY` in `.env`. Do not share or commit it. For the simplest local setup, leave `DATABASE_URL`, `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` and `DB_SSL_CA` blank. The app creates `backend/instance/veloop_task14.db` automatically. SQL*Plus and MySQL Workbench are not needed for SQLite.

Install and initialize:

```powershell
py -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python init_db.py
```

If PowerShell blocks activation, run `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass`, then activate again.

### 3. Create a development admin

Use a unique email and a password of at least 12 characters. In PowerShell, enter the password securely rather than typing it directly into shell history:

```powershell
$env:ADMIN_SEED_EMAIL = "demo-admin@example.com"
$env:ADMIN_SEED_NAME = "VELoop Demo Admin"
$securePassword = Read-Host "Enter a new admin password" -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
try { $env:ADMIN_SEED_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
python create_admin.py
Remove-Item Env:ADMIN_SEED_PASSWORD
```

To deliberately reset an existing admin, set `$env:ADMIN_SEED_RESET_PASSWORD = "true"` for that command, then remove it. The script never prints the password.

### 4. Start the backend

```powershell
python app.py
```

The API starts at `http://127.0.0.1:5000`. Keep this terminal open. Visit `http://127.0.0.1:5000/test-db` to verify the database driver.

### 5. Start the frontend in a second terminal

```powershell
cd frontend
Copy-Item .env.example .env
npm ci
npm run dev
```

The Vite URL is normally `http://localhost:5173`. `frontend/.env` should contain:

```env
VITE_API_URL=http://127.0.0.1:5000
```

Open `http://localhost:5173/user-profile` after signing in.

## Tests and production build

From `backend/` with the virtual environment active:

```powershell
python -m unittest test_api.py -v
```

From `frontend/`:

```powershell
npm run build
```

See `TESTING.md` and `COMPLETION_STATUS.md` for what was statically checked in the ZIP packaging environment and what still needs to be run locally.

## Data-integrity notes

- New balances start at zero; no sample balances or transactions are inserted automatically.
- The profile summary does not invent achievements or activity when records are absent.
- Legacy accounts whose registration date was never stored show “Not available”; the system does not guess a date.
- Starter level thresholds (0, 500, 1,500, 3,000, 5,000 and 8,000 XP) are editable development defaults, not confirmed VELoop production rules.
- Achievement unlocks are based on administrator-configured XP thresholds and stored user XP. Actual reward/event-to-XP rules must be connected to the platform's approved business logic.
- Withdrawal requests reserve a selected internal asset and can be approved/rejected by an admin. They do not initiate a bank, UPI or external payout.
- Referral registrations are recorded as Pending. Admin review changes the state and can optionally credit VE; confirm the real platform eligibility rules before production use.
- Existing database rows are not deleted by migrations. Back up a local database before any manual reset.

## Known external / production requirements

This package does not include VELoop production credentials, an external payout provider, an email/OTP verification service, deployed frontend/backend URLs or a hosted database account. The backend remains Flask/SQLAlchemy rather than MERN based on the faculty clarification reported by the project owner. Do not represent the project as production-integrated until those services are configured and tested.

## Deployment outline

- Backend: deploy `backend/` to Render/Railway or another Python host; install `requirements.txt`; use a persistent SQL database; run `python init_db.py` as a release/one-off command; start with `gunicorn app:app`.
- Backend environment: set a strong `JWT_SECRET_KEY`, `DATABASE_URL` (or all required `DB_*` settings), `CLIENT_ORIGIN` and admin seed secrets in the host secret manager.
- Frontend: deploy `frontend/` to Vercel; set `VITE_API_URL` to the deployed HTTPS API URL.
- Use a separate demo database, HTTPS, backups and secure credentials. Test registration, `/user-profile`, withdrawals, admin workflows and role restrictions on the deployed service.

## Repository

https://github.com/Soundarya-gorr/veloop-user-profile
