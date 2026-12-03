# Task Management Application

A full-stack **Task Management Application** built with **React**, **TypeScript**, **Tailwind CSS**, **Node.js**, **Express.js**, **JWT**, **bcryptjs**, **Zod**, and **WebSockets (`ws`)**, backed by embedded local SQLite (`node:sqlite`) storage and packaged with **Electron** for Windows desktop (`.exe`).

---

## Features

- **Authentication & Security**
  - User registration, login, and logout (`bcryptjs` password hashing + `JWT` bearer authentication)
  - Server-side input validation with **Zod**
  - Role-Based Access Control (`admin` and `member`) with private task isolation and workspace permission checks
- **Task Management (CRUD)**
  - Create, view, edit, archive/unarchive, and delete tasks
  - Priorities: `Low`, `Medium`, `High`, `Urgent`
  - Workflow Statuses: `To Do`, `In Progress`, `Review`, `Blocked`, `Completed`
  - Due dates, categories, custom labels, and recurring tasks (`daily`, `weekly`, `monthly`)
- **Search, Filtering & Sorting**
  - Keyword search across title, description, category, and labels
  - Filter by status, priority, workspace, assignee, due-date window (`Overdue`, `Due Today`, `Upcoming`), and archived status
  - Sort by recently updated, due date, or priority
- **Team Collaboration & Workspaces**
  - Shared team workspaces with member invitation and removal
  - Task assignment to workspace members, task comments, and immutable activity history
- **Dashboard, Reminders & Real-Time Sync**
  - Dashboard summary with status/priority counts, completion rate, overdue & upcoming deadlines, and recent activity feed
  - Deadline & assignment notification panel with WebSocket (`/ws`) live updates
- **Productivity Extras**
  - Top-bar **Dark / Light Theme** toggle (persisted in `localStorage`)
  - **Timer, Stopwatch & Alarms** facility with lap tracking, custom alarms, audio chimes, and persistent task time logs
- **Responsive & Desktop Ready**
  - Responsive layout across desktop, tablet, and mobile viewports
  - Electron desktop wrapper (`electron/main.cjs`) to package as a portable Windows `.exe`

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Vite |
| Backend | Node.js, Express 5, WebSockets (`ws`) |
| Validation & Auth | Zod, JSON Web Tokens (`jsonwebtoken`), `bcryptjs` |
| Persistence | Built-in `node:sqlite` (local file database) |
| Desktop Packaging | Electron + `electron-builder` |

---

## Getting Started (Localhost)

### Prerequisites
- **Node.js** v22.13+ or v24+ (includes built-in `node:sqlite`)
- **npm** 10+

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment (Optional)
Copy `.env.example` to `.env` and set your own `JWT_SECRET` for production use:
```bash
cp .env.example .env
```
> If `JWT_SECRET` is omitted locally, the server automatically generates and stores a random secret inside `data/.jwt-secret` (excluded from Git via `.gitignore`).

### 3. Run the Application
**Production mode (single server on `http://localhost:3456`):**
```bash
npm run build
npm start
```

**Development mode (API on `:3456` + Vite HMR on `:5173`):**
```bash
npm run dev
```

---

## Building the Windows `.exe`

Package a standalone portable Windows desktop executable:
```bash
npm run package:exe
```
The output executable is generated in `release/Task Management Application 1.0.0.exe` (ignored by Git). When launched as a desktop app, the local SQLite database is stored inside your OS `%APPDATA%` directory.

---

## Privacy & Security Notes

- Local database files (`data/`, `*.db*`), `.env` files, auto-generated `.jwt-secret`, `node_modules/`, `dist/`, and `release/` binaries are excluded from version control via `.gitignore`.
- Never commit production secrets or real user credentials. Change or remove the seeded demo accounts (`admin@taskapp.local` / `member@taskapp.local`) before any public deployment.

---

## Project Structure

```text
├── electron/          # Electron desktop main process
├── server/            # Express API, auth middleware, Zod validators, SQLite DB, WS
├── src/
│   ├── components/    # UI modules (Login, Dashboard, Tasks, Workspaces, Timer, Admin)
│   ├── utils/         # Audio chimes & duration formatters
│   ├── api.ts         # Typed API client
│   ├── types.ts       # Shared TypeScript interfaces
│   └── App.tsx        # Root application layout & state
├── .env.example       # Sample environment configuration
├── .gitignore         # Ignored runtime, secret, and build artifacts
├── package.json
└── vite.config.ts
```
