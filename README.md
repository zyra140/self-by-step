# Self by Step

Habit tracking web app (engineering thesis project, WSB Merito Warszawa).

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
