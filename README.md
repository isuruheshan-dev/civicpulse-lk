# CivicPulse LK

**Report local issues. Coordinate repairs. Verify outcomes.**

CivicPulse LK is an independent full-stack portfolio project for managing the lifecycle of community infrastructure reports in Sri Lanka. It connects citizen reporting with field inspection, work-order planning, funding approval, workforce coordination, financial reconciliation and verified resolution.

![React](https://img.shields.io/badge/React-19-149eca?style=flat-square)
![Node.js](https://img.shields.io/badge/Node.js-22_LTS-339933?style=flat-square)
![Express](https://img.shields.io/badge/Express-5-333333?style=flat-square)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-336791?style=flat-square)
![Status](https://img.shields.io/badge/Status-Hosted_portfolio_demo-19764a?style=flat-square)

**[Open live demo](https://civicpulse-lk.vercel.app/)** · [Architecture](docs/architecture.md) · [Demo and test results](docs/demo-guide.md) · [Release notes](docs/hosted-release-verification.md)

> **Portfolio demonstration, not an official government service.** All funding, expenditure and salary payments are simulated. Do not enter real citizen, supplier or worker records. A hosted portfolio demo is available; this is not a production security certification.

![CivicPulse LK live landing page](docs/screenshots/01-home.jpg)

*Actual public landing page captured from the hosted demo on 30 December 2026. The dashboard graphic is an illustrative preview, not live statistics.* See the [sign-in screen](docs/screenshots/02-login.jpg).

## The problem

Residents often have limited visibility into what happens after reporting potholes, unsafe streetlights, waste or drainage problems. A reporting system alone does not explain who owns the repair, whether funding is justified, how expenses are controlled, or whether the resident is satisfied with the result.

CivicPulse LK models that entire process with independent approval steps and an auditable record of decisions.

## Four role-based workspaces

| Role | Responsibilities |
| --- | --- |
| Citizen | Register and verify email; submit geotagged issue reports with photos; browse and track visible reports; provide repair feedback and satisfaction ratings. |
| Administrator | Assign field officers; review inspection plans and itemized budgets; allocate funds; moderate reports and accounts; register workforce profiles; review attendance and payroll; set performance targets and independently close or reopen repairs. |
| Field officer | Inspect assigned sites; propose repairs and budgets; revise rejected requests; start authorized work; register team attendance; submit expense evidence and supplementary requests; document before/after repair evidence. |
| Finance officer | Review expense and supplementary funding requests; verify and record simulated payments; prepare payroll statements; record approved salary payments. |

## End-to-end workflow

```mermaid
flowchart TD
    A["Citizen submits report + location + photo"] --> B["Admin assigns field officer"]
    B --> C["Officer submits inspection"]
    C --> D{"Admin reviews plan"}
    D -->|Revision or rejection| C
    D -->|Approved, funding required| E["Itemized funding proposal"]
    E --> F{"Admin reviews budget"}
    F -->|Revision or rejection| E
    D -->|Approved, no additional funding| G["Officer starts authorized work"]
    F -->|Approved| G
    G --> H["Team attendance and expense review"]
    H --> I["Officer submits completion evidence"]
    I --> J["Citizen feedback or response window"]
    J --> K{"Independent admin review"}
    K -->|Reopen for correction| G
    K -->|Verify and reconcile| L["Resolved and closed"]
    L --> M["Monthly performance evaluation"]
    M --> N["Separate simulated payroll"]
```

The system preserves previous inspection revisions, rejected budget submissions, expense decisions, completion attempts and review reasons. A completion photo does not automatically resolve the original issue.

## Key engineering features

- **Authentication and authorization:** email verification, password reset, bcrypt password hashing, JWT authentication, database-backed role checks and session-version revocation.
- **Geospatial reporting:** interactive Leaflet maps, issue coordinates, categories, priority and photographic evidence.
- **Operational control:** role-specific dashboards, work-order state transitions, revision history, report moderation and ban appeals.
- **Financial accountability:** integer LKR cents, itemized budget requests, independent expense verification, supplementary funding, reservation and release of unused funds.
- **Workforce and payroll:** permanent and temporary worker profiles, unique worker references, duplicate protection, attendance review, and separate payroll funding.
- **Citizen verification:** before/after evidence, completion email, feedback and star ratings, reopening of disputed work and independent closure.
- **Performance evaluation:** severity-weighted verified closures, citizen satisfaction, timeliness, review quality, financial reconciliation and finalized monthly bonus snapshots.
- **Security hardening:** CORS allowlist, Helmet, rate limits, bounded image decoding and re-encoding, EXIF removal, authenticated financial evidence delivery, database TLS requirements for production, and parameterized SQL.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, Vite, React Router, CSS |
| Maps | Leaflet, React Leaflet; Stadia Maps raster tiles (OpenStreetMap/OpenMapTiles attribution) |
| Backend | Node.js, Express 5, REST API, pg |
| Database | PostgreSQL, SQL migrations, constraints, indexes, views, transactions |
| Identity | JSON Web Tokens, bcryptjs, email action tokens |
| Media | Cloudinary, Multer, Sharp |
| Email | Nodemailer (local SMTP), optional Brevo REST API (cloud) |
| Quality | Node test runner, database integration tests, ESLint, Vite production build |
| Hosting | Vercel (frontend), Railway (API), Neon (PostgreSQL), Cloudinary (media), Brevo (email), Stadia Maps (tiles) |

## Architecture

```mermaid
flowchart LR
    U["Four role-based portals"] --> F["React SPA · Vercel"]
    F -->|"JSON / multipart, Bearer JWT"| A["Express REST API · Railway"]
    A --> M["Auth, validation and rate limiting"]
    M --> C["Controllers and workflow rules"]
    C --> D[("Neon PostgreSQL")]
    C --> S["Cloudinary"]
    C --> E["Brevo HTTPS / local SMTP"]
    F --> T["Stadia Maps tiles"]
    F -->|"Public photos / short-lived authorized links"| S
```

See the [full architecture](docs/architecture.md) and [database design and ER diagrams](docs/database-design.md).

## Getting started (local)

### Requirements

- Node.js 22.13+ in the Node 22 line, or a compatible Node 24+ release; see the backend package engine requirements.
- PostgreSQL (the Phase 13 verification used PostgreSQL 18).
- Cloudinary credentials for image upload and evidence delivery.
- An SMTP account or configured Brevo transactional email provider for verification, password reset and completion notifications.
- Git and a terminal. The commands below use Windows PowerShell.

Clone the repository from its GitHub **Code** menu and open the cloned project directory.

### 1. Create an empty local PostgreSQL database

Create a database named `civicpulse_db` in pgAdmin (or use a different name and match your environment settings).

**Do not bootstrap or overwrite an existing database.** If you already have a working Phase 12/13 database, use the [upgrade guide](PHASE13_INSTALL.md) rather than the fresh initialization command.

### 2. Configure and start the backend

```powershell
cd backend
npm ci
Copy-Item .env.example .env
```

Only copy the environment template for a fresh setup. If an existing `.env` is configured, keep it.

Open `backend/.env` and supply your own database, Cloudinary and SMTP configuration. Generate a strong JWT secret with:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Keep credentials private. The sample configuration is in [backend/.env.example](backend/.env.example).

For a **new empty database only**:

```powershell
npm run db:init
npm run test
npm run dev
```

The API is available on `http://localhost:5000`. Visit `http://localhost:5000/health` to check database readiness.

### 3. Start the frontend

In another terminal, from the repository root:

```powershell
cd frontend
npm ci
npm run dev
```

Open **http://localhost:5173**. If the API is on a different origin, create `frontend/.env` from [frontend/.env.example](frontend/.env.example) and set `VITE_API_ORIGIN` before starting Vite.

Register a citizen account and verify its email. For controlled local staff-account provisioning and a walkthrough of the four role workspaces, see the [demo guide](docs/demo-guide.md). There are no hard-coded public administrator credentials.

## Important API groups

Protected endpoints require a valid Bearer token and the permitted role. These are selected examples, not the complete contract.

| Endpoint | Purpose |
| --- | --- |
| `POST /api/auth/register`, `POST /api/auth/login` | Account registration and authentication |
| `POST /api/auth/verify-email`, `POST /api/auth/reset-password` | Email verification and password recovery |
| `GET /api/issues`, `POST /api/issues` | Browse and create issue reports |
| `POST /api/admin/issues/:id/assign` | Assign a field officer |
| `POST /api/work-orders/:id/inspection`, `POST /api/work-orders/:id/review` | Inspection submission and plan decision |
| `POST /api/work-orders/:id/budget`, `POST /api/work-orders/:id/budget/review` | Funding proposal and review |
| `POST /api/finance/orders/:id/expenses`, `POST /api/finance/expenses/:id/review` | Expense claim and independent verification |
| `POST /api/workforce/members/:id/attendance` | Worker attendance submission |
| `POST /api/completions/:id/submit`, `POST /api/completions/:id/feedback`, `POST /api/completions/:id/review` | Repair evidence, citizen feedback and closure |
| `POST /api/performance/officers/:id/finalize` | Finalize an ended month's evaluation |
| `POST /api/workforce/payroll`, `POST /api/workforce/payroll/:id/pay` | Prepare and record simulated salary payment |

See `backend/routes/` for exact route guards and controller payload validation. The work-order route's `:id` refers to the issue ID; finance and completion routes use the work-order ID where the URL refers to an order.

## Verification

From the project root:

```powershell
cd backend
npm run test
cd ../frontend
npm run lint
npm run build
```

The release verification on 30 December 2026 passed 187 selected Node tests (including the deployment and opt-in ingress IP adapter tests) and frontend lint/build. The earlier Phase 13 report records 181 Node tests, 37 HTTP/concurrency integration assertions against isolated PostgreSQL, and 16 browser route/page smoke checks. The full isolated PostgreSQL and image suites were not rerun at this release checkpoint. See [hosted release verification](docs/hosted-release-verification.md) for the exact scope and outstanding checks.

The project owner manually completed a synthetic issue across all four roles on the hosted site: initial approval/rejection, team attendance, expense verification, supplementary funding, completion reopening and final closure. The simulated LKR 55,000 authorization reconciled to LKR 50,000 paid and LKR 5,000 released. The December scorecard preview calculated 86.50%, but end-of-month evaluation and payroll finalization remain intentionally gated.

These results are not a guarantee of production security. The documented database integration suite must run against a separate disposable database, **not** a working application database. See [Phase 13 verification](docs/phase13-verification.md) and [installation/test instructions](PHASE13_INSTALL.md).

## Repository structure

```text
civicpulse-lk/
├── backend/
│   ├── controllers/      # REST request handlers
│   ├── middleware/       # authentication, rate limits, uploads
│   ├── routes/           # endpoint definitions
│   ├── services/         # workflow rules and provider integrations
│   ├── scripts/          # database bootstrap and evidence migration
│   ├── db.js
│   └── server.js
├── frontend/
│   ├── public/brand/
│   └── src/
│       ├── components/
│       ├── lib/
│       ├── pages/
│       └── styles/
├── database/
│   ├── schema.sql
│   ├── categories.sql
│   └── migrations/
├── docs/
└── tests/
```

## Project status and next steps

The hosted demo uses a Railway API, Vercel frontend, Neon database and verified media/mail/map integrations. The primary repair workflow and scorecard preview have been exercised. Final payroll approval, payment and payslip testing are pending the end of December 2026 in Sri Lanka. The opt-in Railway-edge IP adapter is committed for review; do not enable it without the documented ingress and spoof-header checks. See the [deployment checklist](docs/deployment-checklist.md) and [release verification](docs/hosted-release-verification.md).

The current application is designed for a synthetic portfolio demonstration. Real government use would need additional privacy, security, accessibility, procurement and payroll review.

---

**Developed by Isuru Heshan** · BSc (Hons) in Information Technology, specializing in Data Science · SLIIT
