# Self by Step

Habit tracking web app (engineering thesis project, WSB Merito Warszawa).

- `client/` – React + Vite frontend
- `server/` – Node.js + Express + PostgreSQL backend

## Getting started

```bash
# 1. Database
docker compose up -d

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
