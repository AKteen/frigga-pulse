# Pulse — Internal Production Incident Management Platform

Pulse is an internal production-incident management platform for a single engineering team, built on the MERN stack (MongoDB Atlas, Express, React, Node.js). It enforces backend business rules, role-based access control, optimistic concurrency (`409 Conflict`), MongoDB multi-document transactions, and an append-only incident timeline.

---

## Core Features

- **Authentication & Role-Based Access Control**
  - Engineer self-registration and login (`bcryptjs` password hashing).
  - JWT stored in an `HttpOnly` cookie, never `localStorage` (`Secure; SameSite=None` in production, `SameSite=Lax` locally). Logout revokes the token on the server.
  - CSRF protection on mutations: `Origin`/`Referer` must match `CLIENT_URL`, request bodies must be JSON, and production requires an `X-Requested-With` header.
  - Rate limiting (10 login/register attempts per 15 minutes, 120 API requests per minute) and security headers via `helmet`.
  - Public registration always creates an `engineer` (client-supplied roles are stripped and ignored).
  - Idempotent admin seed script (`npm run seed:admin`).
  - Admin-only engineer directory (`GET /api/users`) for incident assignment.
- **Incident Management & Workflow**
  - Create incidents with title, description, service, and severity (`SEV1`, `SEV2`, `SEV3`); all new incidents start as `OPEN`.
  - Filter incidents by `status`, `severity`, `service`, `assignee` (including `assignee=me` and `assignee=unassigned`), full-text `search`, and pagination (`limit` default 10, max 50).
  - Admin-only assignment and reassignment (only users with role `engineer` can be assignees; resolved incidents must be reopened first).
  - Strict status transition workflow enforced in the service layer:
    - `OPEN -> INVESTIGATING` (requires an assignee; only admin or current assignee).
    - `INVESTIGATING -> RESOLVED` (requires non-empty `rootCause` and `fix`; sets `resolvedAt`).
    - `RESOLVED -> INVESTIGATING` (reopen requires non-empty `reason`; preserves previous `rootCause`, `fix`, and `resolvedAt` in the timeline before clearing them on the incident).
- **Optimistic Concurrency & Transactions**
  - Assign and status mutations require the incident's current `version` and perform atomic conditional updates (`findOneAndUpdate({ _id, version }, { $set, $inc: { version: 1 } })`).
  - Stale versions return `409 Conflict` without mutating state; missing records return `404 Not Found`.
  - Incident mutations and their corresponding `IncidentUpdate` timeline records execute inside a MongoDB transaction so partial writes are rolled back automatically.
- **Append-Only Timeline & Dashboard**
  - Chronological audit log of `ASSIGNMENT`, `STATUS`, `COMMENT`, `RESOLUTION`, and `REOPEN` events.
  - Real MongoDB aggregation dashboard: open, investigating, resolved, unresolved `SEV1` count & list, severity breakdown, service breakdown, and average resolution time (`null` / `—` when no incidents are resolved).

---

## Tech Stack

- **Frontend:** React 19, Vite 6, React Router 7, Axios, Tailwind CSS v4
- **Backend:** Node.js, Express (CommonJS), Mongoose, Zod, `jsonwebtoken`, `bcryptjs`, `cookie-parser`
- **Database:** MongoDB Atlas (replica set for multi-document transactions)
- **Testing:** Jest, Supertest, `mongodb-memory-server` (`MongoMemoryReplSet`)
- **Deployment:** Vercel (frontend), Render (backend), MongoDB Atlas (database)

---

## Architecture

```text
React (Vite + React Router + Axios + Tailwind CSS)
        │  /api (Vite proxy locally; cross-origin to Render with CORS in prod)
        │  JSON + HttpOnly JWT cookie
        ▼
Node.js + Express (CommonJS)
  ├── Middleware: helmet, CORS, rate limit, csrfProtection, requireAuth, requireRole, errorHandler
  ├── Routes & thin Controllers (Zod validation)
  └── Services: auth.service, incident.service (transactions + version checks), stats.service
        │  Mongoose
        ▼
MongoDB Atlas (Replica Set)
  ├── users
  ├── incidents
  └── incidentupdates (append-only)
```

---

## Folder Structure

```text
.
├── client/
│   ├── src/
│   │   ├── api/            # Axios instance and incident/stats API helpers
│   │   ├── components/     # AppLayout, Badges, Icon, IncidentTimeline
│   │   ├── context/        # AuthContext (session hydration via GET /api/auth/me)
│   │   ├── pages/          # Login, Register, Dashboard, IncidentList, CreateIncident, IncidentDetail
│   │   ├── routes/         # ProtectedRoute
│   │   ├── utils/          # Date/duration formatters and error helpers
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── vercel.json         # SPA fallback + security headers
│   └── vite.config.js      # Local /api proxy to http://localhost:5000
├── server/
│   ├── src/
│   │   ├── config/         # env.js, db.js
│   │   ├── controllers/    # auth.controller.js, incident.controller.js, stats.controller.js
│   │   ├── middleware/     # auth.js, csrf.js, errorHandler.js, rateLimiter.js
│   │   ├── models/         # User.js, Incident.js, IncidentUpdate.js
│   │   ├── routes/         # auth.routes.js, user.routes.js, incident.routes.js, stats.routes.js
│   │   ├── scripts/        # seedAdmin.js (idempotent admin seeder)
│   │   ├── services/       # auth.service.js, incident.service.js, stats.service.js
│   │   ├── tests/          # setup.js (MongoMemoryReplSet), helpers.js, auth/incidents/workflow/timeline-stats tests
│   │   ├── validators/     # Zod schemas for auth and incidents
│   │   ├── app.js          # Exported Express app (used by server.js & Supertest)
│   │   └── server.js       # DB connection + app.listen
│   ├── .env.example
│   ├── jest.config.js
│   └── package.json
├── .gitignore
├── render.yaml
└── README.md
```

---

## Data Models & Key Business Rules

- **`User`**: `name`, `email` (unique, normalized lowercase), `passwordHash` (`select: false`, stripped in JSON), `role` (`admin` | `engineer`, default `engineer`), timestamps.
- **`Incident`**: `title`, `description`, `service`, `severity` (`SEV1` | `SEV2` | `SEV3`), `status` (`OPEN` | `INVESTIGATING` | `RESOLVED`, default `OPEN`), `reportedBy`, `assignee`, `rootCause`, `fix`, `resolvedAt`, `version` (default `1`), timestamps, and indexes on status/severity/service/assignee/createdAt/text.
- **`IncidentUpdate`**: `incidentId`, `authorId`, `type` (`COMMENT` | `STATUS` | `ASSIGNMENT` | `RESOLUTION` | `REOPEN`), `message`, `previousValue`, `newValue`, `createdAt` — all fields marked `immutable: true` with index `{ incidentId: 1, createdAt: 1 }`.

---

## API Endpoints

All endpoints use the `/api` prefix and return `{ success, message, data }` (or `{ success: false, message, errors }` on error).

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check |
| `POST` | `/api/auth/register` | Public | Register an `engineer` and set auth cookie |
| `POST` | `/api/auth/login` | Public | Log in and set auth cookie |
| `POST` | `/api/auth/logout` | Public | Revoke token and clear cookie |
| `GET` | `/api/auth/me` | Authenticated | Return current user |
| `GET` | `/api/users` | Admin | List engineers for assignment |
| `GET` | `/api/incidents` | Authenticated | List, filter (`status`, `severity`, `service`, `assignee`, `search`), paginate (`page`, `limit`) |
| `POST` | `/api/incidents` | Authenticated | Create a new incident (`OPEN`, `version: 1`) |
| `GET` | `/api/incidents/:id` | Authenticated | Get incident details |
| `PATCH` | `/api/incidents/:id/assign` | Admin | Assign or reassign engineer (`{ assigneeId, version }`) |
| `PATCH` | `/api/incidents/:id/status` | Admin / Assignee | Change status (`{ status, version, rootCause?, fix?, reason? }`) |
| `GET` | `/api/incidents/:id/updates` | Authenticated | Get chronological incident timeline |
| `POST` | `/api/incidents/:id/updates` | Authenticated | Add a comment (`{ message }`) |
| `GET` | `/api/stats` | Authenticated | Dashboard counts, unresolved `SEV1`s, breakdowns, avg resolution time |

---

## Local Setup

### 1. MongoDB Atlas Setup

1. Create a free MongoDB Atlas cluster (M0 clusters run as replica sets and support multi-document transactions).
2. Create a database user with read/write access under **Database Access**.
3. Allow your IP (or `0.0.0.0/0` for Render/development) under **Network Access**.
4. Copy the driver connection string (`mongodb+srv://...`).

### 2. Server Environment Variables

Copy `server/.env.example` to `server/.env` and populate real values (never commit `server/.env`):

```env
PORT=5000
MONGODB_URI=your_mongodb_atlas_connection_string
JWT_SECRET=your_long_random_secret
CLIENT_URL=http://localhost:5173
TRUST_PROXY=0
ADMIN_NAME=Admin
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=use_a_strong_local_secret
```

### 3. Install Dependencies, Seed Admin, and Run

```bash
# Terminal 1 — Backend
cd server
npm install
npm run seed:admin
npm run dev

# Terminal 2 — Frontend
cd client
npm install
npm run dev
```

Open `http://localhost:5173`. The Vite dev server proxies `/api` requests to `http://localhost:5000`.

---

## Running Tests

Tests run against an isolated in-memory replica set (`MongoMemoryReplSet`), so no external MongoDB connection is needed:

```bash
cd server
npm test
```

### Test Coverage Summary (4 suites)

- `src/tests/auth.test.js`: engineer registration, duplicate email `409`, privilege escalation prevention (`role: 'admin'` ignored), login & `HttpOnly` cookie flags, wrong password `401`, missing/invalid token `401`, idempotent admin seeding, logout cookie clearing, CSRF foreign `Origin` `403` & non-JSON `400`, admin-only `GET /api/users`.
- `src/tests/incidents.test.js`: auth guard, incident creation (`OPEN`, `version: 1`), required fields & severity enum validation, detail fetch, invalid ObjectId `400` & missing ID `404`, combined filters (`status`, `severity`, `service`, `assignee=me`, `search`), pagination & `limit <= 50`.
- `src/tests/workflow.test.js`: admin-only assign/reassign, engineer-only assignees, resolved reassignment blocked, assignee vs non-assignee status permissions, assignee required for `INVESTIGATING`, `rootCause` + `fix` required for `RESOLVED`, `reason` required for reopen + preservation of old resolution values in timeline, invalid transition rejection, stale version `409`, concurrent valid updates (both winner orders + simultaneous `Promise.all` race), and transaction rollback on simulated timeline write failure.
- `src/tests/timeline-stats.test.js`: chronological timeline ordering across all 5 update types, failed mutations never leaving false timeline entries, dashboard aggregations (`null` avg resolution time when 0 resolved and exact duration average when resolved), malformed JSON `400`, unknown route `404`, unauthenticated `/api/stats` `401`.

---

## Deployment (Render + Vercel + MongoDB Atlas)

1. **Backend on Render:**
   - Create a Web Service pointing to the `server/` root directory.
   - Build command: `npm install`, Start command: `npm start`.
   - Set environment variables: `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET` (32+ characters), `CLIENT_URL=https://your-app.vercel.app` (no trailing slash), `TRUST_PROXY=1`, `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.
   - Run `npm run seed:admin` once in the Render shell (or locally pointing at the production Atlas URI).
   - Verify `GET https://your-render-service.onrender.com/api/health`.
2. **Frontend on Vercel:**
   - Set **Root Directory** to `client` (Vite preset, Build Command `npm run build`, Output Directory `dist`).
   - Add environment variable `VITE_API_URL=https://your-render-service.onrender.com` in Vercel (no trailing slash needed; `/api` is appended automatically).
   - `client/vercel.json` handles SPA routing and security headers.

## Live Demo

- **App:** https://frigga-pulse.vercel.app/
- **API health:** https://frigga-pulse.onrender.com/api/health

## Screenshots

![Dashboard](docs/screenshots/dashboard.png)
![Incident list](docs/screenshots/incident-list.png)
![Incident detail](docs/screenshots/incident-detail.png)
![Incident timeline](docs/screenshots/incident-timeline.png)

---

## AI Development Experience

**Cursor** built the application and applied the fixes. **Code0** (VS Code extension) was used for review and for one planned change.

### 1. Architecture and schema review

**Prompt**

> can you take a look at the architecture and schemas in this repo? mainly the user, incident and incidentupdate models, app.js and the middleware/services/controllers/routes. check if the structure makes sense, if anything is missing or unnecessarily coupled, and whether the schemas properly support our workflow (status changes, reopening, version handling and timeline history). also look for any security issues with cookie auth, csrf/origin checks or admin seeding. point out actual issues with file names and line numbers. don't change anything yet, just review it.

**Found:** missing rate limiting and security headers, `version` not auto-incremented, unstructured `previousValue`/`newValue`. Incident routes were not yet built.

**Outcome:** rate limiting and `helmet` were added. Two suggestions were not adopted: a `pre('save')` version hook (it does not run on `findOneAndUpdate`) and reopening to `OPEN` (the design reopens to `INVESTIGATING`).

### 2. Planned change: rate limiting and error sanitization

**Prompt**

> ok add rate limit point, helmet and make sure no API response exposes stack traces, database details or secrets. nothing else

**Result:** Code0 produced a plan for approval, then created `rateLimiter.js`. The run stopped on the free-model daily limit and a Windows PowerShell error in the Code0 guard hook, so Cursor completed the work.

### 3. Security review

**Prompt**

> check for security gaps in this repo

**Found and fixed (using Cursor):**

- Real database credentials in `server/.env.example` (replaced with placeholders)
- No rate limiting, no password length cap, no security headers
- CSRF check passing when `Origin` and `Referer` were both missing
- Error responses exposing schema field names
- No token revocation, algorithm allowlist or secret length check

**Kept by design:** open registration, so reviewers can try the app.

![Security review prompt](docs/screenshots/code0-security-prompt.png)
![Security review findings, credentials redacted](docs/screenshots/code0-security-findings.png)

---

## Known Limitations

- Render's free tier spins down after inactivity, so the first request after idle may take 30–60 seconds to wake up.
- Optimistic concurrency 404 vs 409 classification checks existence inside the transaction; if incident deletion is added in the future, tombstone/soft-delete semantics should be considered.
- Registration is open for demo purposes. Use dummy data only.
- The login cookie is cross-site (Vercel to Render), so browsers that block third-party cookies may not keep you signed in.
