# CivicPulse LK — Deployment readiness

This checklist describes a provider-neutral deployment target. It is not a claim that a public deployment has occurred. Choose hosting services and verify their current limits and pricing before provisioning.

## 1. Target topology

- Static HTTPS host for the React/Vite build (`frontend/dist`), with client-route fallback to index.html.
- Node.js application service for Express (`backend` directory; install with `npm ci`, launch with `npm start`).
- Managed PostgreSQL using TLS with certificate verification.
- Cloudinary account for media, SMTP or HTTPS email provider for transactional email, and an authorized browser map tile provider.

Ensure the backend service retains access to the repository's `database/` files when running migrations. If the host's root directory is `backend`, check whether sibling files are included or use a separate trusted migration job from the complete repository.

## 2. Configuration checklist

- [ ] Back up the local database privately; create a separate **empty** cloud demo database. Do not upload the working user's local DB or real records.
- [ ] Configure backend secrets via the hosting platform; never commit real .env or database URLs.
- [ ] Set `NODE_ENV=production`, a strong `JWT_SECRET`, exact HTTPS `FRONTEND_URL` and `ALLOWED_ORIGINS` (comma-separated origins without trailing slashes).
- [ ] Set `DB_SSL=true` and use the provider's trusted CA as needed via `DB_SSL_CA`. The code rejects URL TLS options such as sslmode; configure TLS with these explicit variables.
- [ ] Configure `TRUST_PROXY_HOPS` for the actual trusted ingress topology rather than guessing hop count; prevent direct ingress bypass.
- [ ] Set `RATE_LIMIT_STORE=postgres` and `ALLOW_LEGACY_PUBLIC_EVIDENCE=false`. Production already enforces the shared database store and disables the public-evidence override.
- [ ] Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, and either SMTP or Brevo settings as described below.
- [ ] Bootstrap the empty cloud database via `npm run db:init` from backend in a controlled shell/job with the correct database settings, before opening public traffic.
- [ ] Set frontend `VITE_API_ORIGIN` to the HTTPS API origin **at build time**; never expose secrets via VITE_ variables.
- [ ] Configure SPA routing, CSP appropriate for API/media/tiles, HTTPS/HSTS and security headers at the static host.
- [ ] Configure Stadia Maps for the deployed website's actual domain under its provider policy and keep attribution. Preserve map-specific referrer/CORS handling; do not restore a global no-referrer policy that prevents authentication of tiles.

## Free-tier hosting for the portfolio demo

Use the existing Neon PostgreSQL 18 database, a free Render web service in Singapore, and a Vercel Hobby Vite project (personal non-commercial use). Do not attach financial payment services or upload the local test database. The initial API service uses DEPLOYMENT_PENDING=true, so only the root and cached database readiness endpoint are available; all /api routes are blocked until the real frontend origin, verified mail sender, Cloudinary credentials and ingress handling are configured. Set DEPLOYMENT_PENDING=false and deploy only after these checks. Use a dedicated runtime database role scoped to read/write access to neondb/public; keep the owner for migrations.

1. Create/import the Vercel project from the repository, root directory `frontend`, Vite preset, output directory `dist`. Use Node 24; set `VITE_API_ORIGIN` to the final Render HTTPS URL before public launch. The included `frontend/vercel.json` enables SPA deep links. Record the exact Vercel HTTPS origin for CORS and email links.
2. Connect the repository to Render, choose Node, Free, Singapore, root `backend`, build `npm ci`, start `npm start`, health check `/health`. The optional `render.yaml` describes one service only; do not use it to create a duplicate. Node 24.24.0 is pinned for this deployment.
3. Enter Neon connection fields and Cloudinary credentials only as private environment variables. Use the Neon host, database, role, and password separately; `DB_SSL=true` preserves certificate validation. No database URL or secret belongs in the repository, frontend, or screenshots. The cloud database was already bootstrapped; **do not rerun** `db:init` against it.
4. Generate a fresh JWT secret with 32+ random bytes (or use the Blueprint's generated secret); set `FRONTEND_URL` and `ALLOWED_ORIGINS` to the exact Vercel HTTPS origin. Validate `TRUST_PROXY_HOPS` for Render's actual ingress before public launch; do not trust arbitrary forwarded client IPs.
5. Render Free blocks SMTP ports. Select `EMAIL_PROVIDER=brevo`, provide `BREVO_API_KEY` and `BREVO_FROM_EMAIL` (verified sender), optionally `BREVO_FROM_NAME`. Create a Brevo Free account, complete sender/account activation, and use its REST API key, not an SMTP password. If using a free mailbox, the service may substitute a Brevo sending domain; verify actual delivery before publishing. Keep `EMAIL_PROVIDER=smtp` and the original SMTP settings on localhost. Disable email content previews and minimize transactional log retention in Brevo, because verification/reset messages contain sensitive short-lived tokens.
6. Configure Stadia Maps domain authentication for the Vercel hostname. Use a separate Cloudinary demo environment or dedicated demo assets; preserve private financial evidence controls.
7. Check API readiness, redeploy the frontend with the correct API origin, and complete the checks below. Keep all data synthetic, never publish privileged demo credentials, and do not label the system production-ready until reviewed.

Provider documentation:
- https://render.com/docs/outbound-connections
- https://render.com/docs/blueprint-spec
- https://vercel.com/docs/frameworks/frontend/vite
- https://developers.brevo.com/docs/send-a-transactional-email

## 3. Post-deployment verification

- [ ] API `GET /health` returns HTTP 200 with database readiness.
- [ ] Direct refresh of a nested SPA route succeeds without a 404.
- [ ] Registration, verification, sign-in, sign-out and password reset run with the hosted URLs.
- [ ] Authenticated non-admin account cannot perform admin-only or out-of-scope officer/finance actions.
- [ ] Three map layers work from the actual HTTPS origin.
- [ ] Public incident image and authenticated financial evidence work as intended; an expired/unauthorized link is denied.
- [ ] One synthetic issue completes the inspection, budget, expense, attendance, feedback and reconciliation path.
- [ ] Performance/payroll month gates behave as documented.
- [ ] Review provider logs, request failures, storage and rate-limit behavior.
- [ ] Document recovery and test database backup/restore on a disposable environment.

## 4. Release restrictions

Publish an explicitly labeled demonstration with synthetic data only. Do not publish unrestricted administrator/finance credentials or connect actual bank/payment services. The current bearer token storage is localStorage; before real public-sector use, adopt a reviewed session strategy, MFA for privileged roles, privacy and security assessment, accessibility testing, measured load tests, and production incident response.

The Phase 13 implementation and local acceptance are documented separately in [phase13-verification.md](phase13-verification.md).
