# KORES — PostgreSQL backend setup (macOS)

This project now contains `kores-dashboard` (React/Vite) and `kores-backend` (Express/Prisma/PostgreSQL).

## A. Install and start PostgreSQL

If you use Homebrew:

```bash
brew install postgresql@16
brew services start postgresql@16
createdb kores_db
```

If PostgreSQL is already installed, start the service and create the `kores_db` database using `createdb kores_db` or pgAdmin.

## B. Configure and migrate the backend

From the extracted `kores-main` folder:

```bash
cd kores-backend
npm install
cp .env.example .env
```

Edit `kores-backend/.env` and set your PostgreSQL connection string, a random JWT secret of at least 32 characters, and a strong admin password of at least 12 characters.

Then run:

```bash
npx prisma generate
npm run db:migrate
npm run db:seed
npm run dev
```

Backend health check: http://localhost:5000/api/health

## C. Start the React frontend

Open a second Terminal window:

```bash
cd kores-dashboard
npm install
npm run dev
```

Open http://localhost:5173 and sign in with `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `kores-backend/.env`.

## D. Create employee accounts

Sign in as the administrator and click **Users** in the top bar. Create employee accounts from the User Management panel. There is no public registration page.

## What is connected

- Login and session validation use the backend JWT API.
- Admins can create and view user accounts; employees cannot access user administration.
- Excel workbooks continue to use the existing parser and status rules. Parsed records and import summaries are saved in PostgreSQL.
- Upload history is stored in PostgreSQL and shared across users.
- Selecting an earlier dataset loads its saved shipment rows from PostgreSQL.
- Shipment exclusions are persisted through the exclusion API.
- Dataset deletion is allowed to the uploader or an administrator.

## Notes and current scope

- The backend stores normalized shipment records, not original Excel file bytes. Re-upload a workbook to import it again.
- Existing dashboard calculations and visual components remain in React; KPI and analytics API endpoints are also available for a later migration of all calculations to the server.
- Local PostgreSQL is accessible only on your machine unless you deliberately configure network access. Do not expose its port to the public internet.
- The backend has not been run against your Mac's PostgreSQL instance from this environment. Follow the steps above to create the database and first admin account locally.
