# Self by Step

Habit tracking web app (engineering thesis project, WSB Merito Warszawa).

**Live app:** https://self-by-step.onrender.com (after a break the first visit takes about a minute)

**Demo account:** `demo@example.com` / `demo1234` (shared: everyone sees the same data)

- `client/` – React + Vite frontend
- `server/` – Node.js + Express + PostgreSQL backend

## Getting started

The app needs PostgreSQL with a `selfbystep` user and database (see `server/.env.example`).
Choose one option:

- **Docker:** `docker compose up -d` (creates the user and database automatically).
- **Native PostgreSQL** (e.g. the Windows installer): run once as the `postgres` superuser:

  ```sql
  CREATE USER selfbystep WITH PASSWORD 'selfbystep';
  CREATE DATABASE selfbystep OWNER selfbystep;
  ```

```bash
# 1. Database - see above

# 2. Server
cd server
cp .env.example .env
npm install
npm run db:init
npm run dev          # http://localhost:3001/api/health

# 3. Client (in a second terminal)
cd client
npm install
npm run dev          # http://localhost:5173
```

## Tests

```bash
cd server
npm test             # unit tests (streaks, statistics, money jar)
npm run test:api     # API tests: real HTTP requests and a separate test database
```

The API tests need an empty database, created once by the `postgres` superuser
(another address can be set in `TEST_DATABASE_URL`; the name must end with `_test`, because all its data is deleted):

```sql
CREATE DATABASE selfbystep_test OWNER selfbystep;
```

## Deployment

One free [Render](https://render.com) web service runs the server, which also serves the built client.
The database is on [Neon](https://neon.com). Settings: `render.yaml`.

1. **Neon:** create a project in the Frankfurt region and copy the connection string.
2. **Render:** New > Blueprint, choose this repository and paste the connection string as `DATABASE_URL`.
   `JWT_SECRET` is generated automatically and the tables are created on every start, if they are missing.
3. **Demo account:** save `DATABASE_URL=<connection string>` in `server/.env.production` (not in git) and run in `server/`:

   ```bash
   node --env-file=.env.production src/db/seed-demo.js
   ```

   Run it again before showing the app to somebody: it restores the demo data with fresh dates.

A free service falls asleep after 15 minutes without traffic; the next visit then takes about a minute.
