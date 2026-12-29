# CivicPulse LK — Relational database design

PostgreSQL is the system of record for issue lifecycle, authenticated identities, approvals, funding, labor and performance. The diagrams below are domain-focused ER views of the implemented schema through migration 19. They show principal keys and relationships rather than every scalar column, reviewer FK or audit field. Refer to the SQL files for the authoritative schema.

## 1. Identity, reports and moderation

```mermaid
erDiagram
    USERS ||--o{ ISSUES : reports
    CATEGORIES ||--o{ ISSUES : categorizes
    USERS ||--o{ AUTH_ACTION_TOKENS : receives
    USERS ||--o{ COMMENTS : writes
    ISSUES ||--o{ COMMENTS : contains
    ISSUES ||--o{ ISSUE_STATUS_HISTORY : tracks
    ISSUES ||--o{ ASSIGNMENTS : has
    USERS ||--o{ ASSIGNMENTS : officer
    USERS ||--o{ BAN_APPEALS : requests
    USERS ||--o{ MODERATION_ACTIONS : admin_actor
    ISSUES o|--o{ MODERATION_ACTIONS : target
    ISSUES ||--o| WORK_ORDERS : work_order

    USERS {
        int id PK
        string email UK
        string password_hash
        string role
        boolean is_banned
        int session_version
        timestamp email_verified_at
    }
    ISSUES {
        int id PK
        int user_id FK
        int category_id FK
        string title
        string priority
        string status
        string moderation_status
        decimal latitude
        decimal longitude
        text image_url
    }
    CATEGORIES {
        int id PK
        string name UK
    }
    ASSIGNMENTS {
        int id PK
        int issue_id FK
        int officer_id FK
        int assigned_by FK
    }
    AUTH_ACTION_TOKENS {
        int user_id FK
        string token_hash UK
    }
    WORK_ORDERS {
        bigint id PK
        int issue_id FK, UK
        int officer_id FK
        int current_revision
        string stage
    }
```

The unique issue reference on `work_orders` permits at most one work order per issue. The role constraint permits citizen, admin, field_officer and finance_officer. Authentication action tokens are stored as hashes rather than the raw emailed value.

## 2. Work orders, planning and finance

```mermaid
erDiagram
    WORK_ORDERS ||--o{ WORK_ORDER_INSPECTIONS : has_revisions
    WORK_ORDERS ||--o{ WORK_ORDER_EVENTS : records
    WORK_ORDER_INSPECTIONS ||--o{ WORK_ORDER_EVENTS : revision
    WORK_ORDER_INSPECTIONS ||--o{ WORK_ORDER_BUDGETS : funds
    WORK_ORDER_BUDGETS ||--o{ WORK_ORDER_BUDGET_ITEMS : itemizes
    WORK_ORDER_INSPECTIONS ||--o{ FINANCE_SUPPLEMENTS : additional_funding
    WORK_ORDER_INSPECTIONS ||--o{ FINANCE_EXPENSES : expenses

    WORK_ORDER_INSPECTIONS {
        bigint id PK
        bigint work_order_id FK
        int revision
        int officer_id FK
        string severity
        int workers
        int estimated_days
        boolean funding_required
    }
    WORK_ORDER_BUDGETS {
        bigint id PK
        bigint work_order_id FK
        int inspection_revision FK
        int revision
        bigint total_cents
        string status
    }
    WORK_ORDER_BUDGET_ITEMS {
        bigint id PK
        bigint budget_id FK
        int quantity
        bigint unit_cost_cents
        bigint line_total_cents
    }
    FINANCE_EXPENSES {
        bigint id PK
        bigint work_order_id FK
        int inspection_revision FK
        bigint amount_cents
        string category
        string status
        string payment_reference UK
    }
    FINANCE_SUPPLEMENTS {
        bigint id PK
        bigint work_order_id FK
        int inspection_revision FK
        bigint amount_cents
        string status
    }
```

The inspection revision key is unique on `(work_order_id, revision)`. Budget proposals, expenses and supplementary funding retain the corresponding composite inspection reference; historical records are preserved. Finance allocations and finance events form a separate funding and audit ledger. The finance balance views aggregate reservations, paid claims and remaining claimable funds.

## 3. Workforce, completion and reconciliation

```mermaid
erDiagram
    USERS o|--o| WORKFORCE_PEOPLE : permanent_profile
    WORKFORCE_PEOPLE ||--o{ WORKFORCE_TEAM_MEMBERS : participates
    WORK_ORDER_INSPECTIONS ||--o{ WORKFORCE_TEAM_MEMBERS : team
    WORKFORCE_TEAM_MEMBERS ||--o{ WORKFORCE_ATTENDANCE : records
    WORKFORCE_PEOPLE ||--o{ WORKFORCE_ATTENDANCE : worker
    WORK_ORDER_INSPECTIONS ||--o{ WORK_ORDER_COMPLETIONS : attempts
    WORK_ORDERS ||--o| FINANCE_RECONCILIATIONS : final_balance
    WORK_ORDER_COMPLETIONS ||--o| FINANCE_RECONCILIATIONS : approved_attempt

    WORKFORCE_PEOPLE {
        bigint id PK
        int user_id FK, UK
        string worker_ref
        string kind
        bigint hourly_cents
        bigint base_cents
        bigint allowance_cents
        boolean active
    }
    WORKFORCE_TEAM_MEMBERS {
        bigint id PK
        bigint work_order_id FK
        int inspection_revision FK
        bigint person_id FK
    }
    WORKFORCE_ATTENDANCE {
        bigint id PK
        bigint member_id FK
        bigint person_id FK
        date work_date
        int hours
        bigint estimated_cents
        string status
    }
    WORK_ORDER_COMPLETIONS {
        bigint id PK
        bigint work_order_id FK
        int inspection_revision FK
        int attempt
        int rating
        string outcome
        string decision
    }
    FINANCE_RECONCILIATIONS {
        bigint work_order_id PK, FK
        bigint completion_id FK, UK
        bigint authorized_cents
        bigint paid_cents
        bigint released_cents
    }
```

A permanent workforce profile links to an existing staff user; temporary workers need no login. The composite work-order membership key prohibits adding the same person twice to one inspection revision. Non-rejected attendance is unique per worker/day. Completion attempts are revisioned, with at most one open attempt per order. Reconciliation is one final record per closed work order.

## 4. Performance and payroll

```mermaid
erDiagram
    USERS ||--o{ PERFORMANCE_TARGETS : officer
    PERFORMANCE_TARGETS ||--o| PERFORMANCE_EVALUATIONS : finalized
    WORKFORCE_PEOPLE ||--o{ PAYROLL_STATEMENTS : salary
    PERFORMANCE_EVALUATIONS o|--o{ PAYROLL_STATEMENTS : bonus_snapshot
    USERS ||--o{ PAYROLL_ALLOCATIONS : allocated_by
    USERS ||--o{ PERFORMANCE_EVENTS : actor

    PERFORMANCE_TARGETS {
        int officer_id PK, FK
        date period PK
        int target_points
    }
    PERFORMANCE_EVALUATIONS {
        bigint id PK
        int officer_id FK
        date period FK
        int target_points
        int score_bps
        int bonus_bps
        jsonb metrics
        jsonb case_snapshot
    }
    PAYROLL_STATEMENTS {
        bigint id PK
        bigint person_id FK
        date period
        bigint performance_evaluation_id FK
        bigint base_cents
        bigint allowance_cents
        bigint overtime_cents
        bigint bonus_cents
        bigint gross_cents
        string status
    }
    PAYROLL_ALLOCATIONS {
        bigint id PK
        bigint amount_cents
        string reference UK
    }
```

Targets use the composite primary key `(officer_id, period)`; an evaluation is unique per officer/month. The same evaluation may be referenced by a rejected statement and a replacement statement, while only one non-rejected salary statement per person/month is permitted. Database triggers protect the calculated bonus and financial snapshots. Payroll has its own allocation and balance ledger independently of repair finance.

## 5. Integrity and derived values

| Control | Purpose |
| --- | --- |
| Foreign keys and composite revision keys | Prevent orphan references and preserve the relationship between work, approval and evidence. |
| Unique and partial unique indexes | Enforce unique worker references, one live attendance/payroll record, one open completion attempt and one non-rejected invoice reference per supplier. |
| CHECK constraints | Limit allowed statuses, monetary ranges, review fields and valid ratings. |
| Generated integer cent totals | Compute budget line totals, estimated attendance costs, payroll gross and released funds without floating-point arithmetic. |
| SQL views | Derive work-order claimable funding, overall finance balances and payroll balances from transaction records. |
| Transactions and explicit locking | Protect funding approval, claim reservation, payroll and concurrent submissions from conflicting changes. |
| Decision records | Preserve historical actor, decision, rationale and timestamp for reviews. |

## 6. Migration chain

| File | Domain |
| --- | --- |
| `schema.sql` | Users, categories, issues, comments, assignments and status history |
| `09_moderation.sql` – `12_auth_upgrade.sql` | Moderation, appeals, authentication upgrades |
| `13_work_orders.sql` | Inspection and work-order revisions |
| `14_budget_requests.sql` | Itemized budget requests |
| `15_finance_management.sql` | Finance role, allocations, expense claims and supplements |
| `16_workforce_payroll.sql`, `16a_workforce_duplicate_guard.sql` | Workforce, attendance, salary and duplicate controls |
| `17_completion_verification.sql` | Completion, feedback, closure and reconciliation |
| `18_performance_audit.sql` | Targets, evaluations and payroll bonus snapshots |
| `19_security_hardening.sql` | Rate-limit storage, worker references, payroll gates and security constraints |
| `categories.sql` | Initial issue categories |

Use the backend's `npm run db:init` on an empty database; do not replay the complete chain on a live database. Follow [Phase 13 installation](../PHASE13_INSTALL.md) for upgrades.
