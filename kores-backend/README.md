# KORES Backend (PostgreSQL)

## Requirements
- Node.js 20+ and npm
- PostgreSQL 15+ running locally

## 1. Create the local database
Open Terminal and run:

```bash
createdb kores_db
```

If `createdb` is not on PATH, open `psql` or pgAdmin and execute `CREATE DATABASE kores_db;`.

## 2. Configure backend
```bash
cd kores-backend
npm install
cp .env.example .env
```
Edit `.env`: set your PostgreSQL password, a long random `JWT_SECRET`, and a strong `ADMIN_PASSWORD` (at least 12 characters).

## 3. Create tables and admin account
```bash
npx prisma generate
npm run db:migrate
npm run db:seed
```
The seed command creates the first ADMIN account using `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env`.

## 4. Start backend
```bash
npm run dev
```
Health check: http://localhost:5000/api/health

## 5. Start frontend
In another Terminal window:
```bash
cd ../kores-dashboard
npm install
npm run dev
```
Open http://localhost:5173. Sign in with the admin email/password from backend `.env`.

## Admin: create employee accounts
After signing in, use `POST http://localhost:5000/api/users` with a Bearer token and JSON body:
```json
{ "name": "Employee Name", "email": "employee@company.com", "password": "Use-A-Strong-Password-123", "role": "EMPLOYEE" }
```
Only ADMIN users can create or list users. There is intentionally no public registration route.

## Important data behaviour
- The frontend continues to use the existing workbook parser and shipment normalization/status rules.
- Normalized shipment records, import statistics, warning messages, dataset metadata and exclusions are saved in PostgreSQL.
- Raw Excel file bytes are not retained by the backend in this first integration; the parsed shipment records are stored. Re-upload the workbook if you need to re-import it.
- Each uploaded workbook is a dataset. The dashboard loads the selected dataset and its shipment records.
- Dataset deletion cascades to its shipment rows and import log.

## API overview
- `POST /api/auth/login`, `GET /api/auth/me`
- `POST /api/users`, `GET /api/users` (admin only)
- `POST /api/datasets`, `GET /api/datasets`, `GET /api/datasets/:id`, `DELETE /api/datasets/:id`
- `GET /api/shipments`, `PATCH /api/shipments/:id/exclusion`
- `GET /api/dashboard/kpis`, `GET /api/dashboard/analytics`
