# CivicPulse LK — System architecture

The project is a modular monolith: a React single-page application, an Express API, and a PostgreSQL relational database. The application separates UI, endpoint contracts, request handlers, policy rules, persistent records and third-party services without requiring separate microservice infrastructure.

## 1. Component diagram

```mermaid
flowchart LR
    CI["Citizen"]
    AD["Administrator"]
    FO["Field officer"]
    FI["Finance officer"]
    subgraph Browser["Browser"]
        UI["React / Vite SPA · Vercel"]
        ROUTE["React Router + protected routes"]
        CLIENT["API and session helpers"]
        MAP["Leaflet map"]
        UI --- ROUTE
        UI --- CLIENT
        UI --- MAP
    end
    CI --> UI
    AD --> UI
    FO --> UI
    FI --> UI
    subgraph API["Node.js / Express · Railway"]
        HTTP["REST route groups"]
        SECURITY["Helmet, CORS, auth, RBAC, rate limits"]
        CTRL["Controllers"]
        RULES["Domain validation / workflow policies"]
        UPLOAD["Multer + Sharp"]
        HTTP --> SECURITY --> CTRL
        CTRL --> RULES
        CTRL --> UPLOAD
    end
    CLIENT -->|"Bearer JWT; JSON or multipart"| HTTP
    CTRL -->|"Parameterized SQL / transactions"| PG[("Neon PostgreSQL")]
    SECURITY -->|"Current account role, session version; production rate counters"| PG
    UPLOAD -->|"Validated images"| STORAGE["Cloudinary"]
    CTRL -->|"Verification / reset / completion messages"| EMAIL["Brevo HTTPS / local SMTP"]
    MAP -->|"Raster tiles"| TILES["Stadia Maps"]
    UI -->|"Incident photos or authorized short-lived financial links"| STORAGE
```

The diagram is a conceptual request-flow view. Route middleware is configured at Express application and route-group level; controller-specific authorization and state checks are also applied server-side.

## 2. Application boundaries

| Layer | Responsibility |
| --- | --- |
| `frontend/src/pages` | Role workspaces, report forms, maps, review queues, evidence and dashboards. |
| `frontend/src/components` | Shared navigation, guarded routes, review panels and visual components. |
| `frontend/src/lib` | API calls, shared session handling, form/view helpers. |
| `backend/routes` | HTTP paths, authentication requirements, role restrictions and upload entry points. |
| `backend/controllers` | Read/write orchestration, ownership and state checks, transactions, response shaping. |
| `backend/services` | Domain rules, money calculation, authentication tokens, evidence handling, email delivery. |
| `backend/middleware` | Bearer authentication, database-backed identity checks, rate limiting and bounded uploads. |
| `database/schema.sql`, `database/migrations` | Persistent schema, relationships, generated totals, constraints, indexes, views and triggers. |

## 3. Authentication and data access

```mermaid
sequenceDiagram
    actor User
    participant SPA as React frontend
    participant API as Express API
    participant DB as PostgreSQL

    User->>SPA: Login with verified account
    SPA->>API: POST /api/auth/login
    API->>DB: Load user and password hash
    API->>API: Verify bcrypt password and account state
    API-->>SPA: Signed JWT + user data
    SPA->>API: Protected request with Bearer token
    API->>API: Verify JWT signature and expiry
    API->>DB: Read current role, ban, verification and session version
    DB-->>API: Current account state
    API->>API: Check role, ownership and workflow rules
    API->>DB: Execute permitted parameterized query
    API-->>SPA: Authorized result or safe error
```

The client's navigation rules improve UX; they are not the security boundary. The API verifies the current database account state on protected requests instead of trusting a role presented by the browser. Logout, password reset and moderation can revoke older sessions through the session version.

## 4. Repair state machine

The public issue has four high-level statuses: `submitted`, `assigned`, `in_progress`, `resolved`. The associated work order uses more detailed stages.

```mermaid
stateDiagram-v2
    [*] --> pending_review: Submit inspection
    pending_review --> revision_requested: Revise or reject
    revision_requested --> pending_review: New inspection revision
    pending_review --> budget_required: Approve funded plan
    pending_review --> approved: Approve no-funding plan
    budget_required --> budget_required: Submit or revise proposed budget
    budget_required --> approved: Approve funding
    approved --> in_progress: Start authorized work
    in_progress --> awaiting_feedback: Submit completion
    awaiting_feedback --> awaiting_final_review: Citizen responds
    awaiting_feedback --> closed: Review after unanswered deadline
    awaiting_final_review --> closed: Positive feedback and reconciliation
    awaiting_feedback --> in_progress: Reopen for correction
    awaiting_final_review --> in_progress: Reopen for correction
    pending_review --> cancelled: Cancel before starting
    revision_requested --> cancelled: Cancel before starting
    budget_required --> cancelled: Cancel before starting
    approved --> cancelled: Cancel before starting
    cancelled --> pending_review: Resubmit eligible inspection
    closed --> [*]
```

All closure transitions require independent administrative review and financial reconciliation. Negative/partial feedback blocks closure, and the seven-day response window does not imply positive satisfaction. Pending expense, supplementary funding and attendance records must be settled; paid labor claims must cover approved temporary attendance costs.

## 5. Finance and labor controls

1. An approved inspection identifies the proposed repair, temporary-worker capacity, duration and funding requirement.
2. Itemized budget proposals preserve revisions and supporting evidence; the administrator authorizes spending capacity, not real payment.
3. For active work, the field officer records expense claims and supplementary requests. The finance officer independently reviews and records simulated payment against verified expenses.
4. Temporary-worker attendance is reviewed independently by the administrator. Attendance produces an estimated labor cost, not a payment.
5. Closing a work order records its authorized and paid totals and releases unused authorization.
6. Permanent payroll uses separate funding, completed-month evaluations and immutable amount snapshots. It never consumes repair funds.

Money is represented as integer LKR cents. SQL uniqueness, checks, transaction locks, revision identifiers and generated totals complement application validation. Operational audit tables retain review actions and reasons.

## 6. Evidence and external systems

- **Cloudinary:** normal issue/inspection/completion images are shareable in the portal; their provider URLs are public. New financial evidence uses authenticated delivery, authorized by the API, with short-lived signed URLs. Legacy public financial evidence is hidden by default and has a separate migration workflow.
- **Sharp/Multer:** allow supported JPEG, PNG and WebP; enforce size/pixel limits; decode and re-encode images, stripping metadata.
- **Brevo / SMTP:** email verification, password recovery and completion feedback notifications. Delivery failures do not constitute authorization or successful verification.
- **Maps:** Leaflet retrieves Stadia Maps raster tiles from the browser. The map-specific referrer policy sends only the origin, and anonymous CORS is used. Production must configure the selected provider's domain authentication and maintain attribution.

## 7. Deployment boundary and limitations

Phase 13 documents successful isolated integration checks and local UI testing. The hosted portfolio demo uses Vercel, Railway and Neon; Brevo handles transactional email in the cloud while local SMTP remains supported. Hosted testing covers the main workflow; reverse-proxy configuration, backup/restore and independent assurance still need verification. See [hosted release verification](hosted-release-verification.md). The current JWT storage is localStorage; a hardened real government deployment would warrant reviewed session architecture, MFA and independent assurance.

See [deployment checklist](deployment-checklist.md), [database design](database-design.md) and [Phase 13 verification](phase13-verification.md).
