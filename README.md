# Robogenesis LMS (Azhizen Academy)

Full-stack Robotics LMS migrated from the static prototype (`robogenesis-lms.zip`) to **React.js (Vite)** + **Node.js (Express)** + **SQLite (`node:sqlite`)**.

## Project Structure

- `backend/` — Node.js + Express REST API, JWT authentication (`bcryptjs`), file uploads (`multer`), and SQLite database (`data/robogenesis.db`)
- `frontend/` — React 18 + Vite application with the Growly-style bento design system, collapsible icon rail, light/dark/auto themes, interactive SVG charts, table toolbar/detail drawer, and command palette (`Ctrl+K`)
- `netlify/functions/` — Serverless Netlify Function API (`api.mjs`) backed by Netlify Blobs (`lib/store.mjs`) for cloud deployment on Netlify (`netlify.toml`)

## Running Locally

### Option 1: Single server (API + built React frontend)
```powershell
npm run build:frontend
npm run start:backend
```
Then open `http://localhost:4000`.

### Option 2: Development mode (two terminals)
Terminal 1 (API on port `4000`):
```powershell
npm run dev:backend
```
Terminal 2 (Vite dev server on port `5173`, proxying `/api` and `/uploads` to `4000`):
```powershell
npm run dev:frontend
```

## Demo Accounts (Seeded in SQLite)

| Role | Email | Password |
|---|---|---|
| Student | `student@robogenesis.demo` | `Student@123` |
| Parent | `parent@robogenesis.demo` | `Parent@123` |
| Mentor | `mentor@robogenesis.demo` | `Mentor@123` |
| School admin | `school@robogenesis.demo` | `School@123` |
| Robogenesis HQ | `admin@robogenesis.demo` | `Admin@123` |
| Student code | `GF-7B-0417` | PIN `2026` |

## Netlify Hosting

- **Live URL:** `https://robogenesis-lms-azhizen.netlify.app`
- **Admin Dashboard:** `https://app.netlify.com/projects/robogenesis-lms-azhizen`
- **Architecture:** Vite static SPA (`frontend/dist`) + Netlify Function (`netlify/functions/api.mjs`, redirected from `/api/*` and `/uploads/*` in `netlify.toml`) + Netlify Blobs (`@netlify/blobs`) for persistent state & uploads.
- **Visibility:** Public (`requiresSSOTeamLogin: false`, `requiresPassword: false`). Manage anytime in Netlify Project Settings under **Visitor access**.
