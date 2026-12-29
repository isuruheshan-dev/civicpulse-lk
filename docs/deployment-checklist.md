# CivicPulse LK — Deployment readiness

This checklist describes a provider-neutral deployment target. It is not a claim that a public deployment has occurred. Choose hosting services and verify their current limits and pricing before provisioning.

## 1. Target topology

- Static HTTPS host for the React/Vite build (`frontend/dist`), with client-route fallback to index.html.
- Node.js application service for Express (`backend` directory; install with `npm ci`, launch with `npm start`).
- Managed PostgreSQL using TLS with certificate verification.
- Cloudinary account for media, SMTP provider for transactional email, and an authorized browser map tile provider.

Ensure the backend service retains access to the repository's `database/` files when running migrations. If the host's root directory is `backend`, check whether sibling files are included or use a separate trusted migration job from the complete repository.

## 2. Configuration checklist

- [ ] Back up the local database privately; create a separate **empty** cloud demo database. Do not upload the working user's local DB or real records.
- [ ] Configure backend secrets via the hosting platform; never commit real .env or database URLs.
- [ ] Set `NODE_ENV=production`, a strong `JWT_SECRET`, exact HTTPS `FRONTEND_URL` and `ALLOWED_ORIGINS` (comma-separated origins without trailing slashes).
- [ ] Set `DB_SSL=true` and use the provider's trusted CA as needed via `DB_SSL_CA`. The code rejects URL TLS options such as sslmode; configure TLS with these explicit variables.
- [ ] Configure `TRUST_PROXY_HOPS` for the actual trusted ingress topology rather than guessing hop count; prevent direct ingress bypass.
- [ ] Set `RATE_LIMIT_STORE=postgres` and `ALLOW_LEGACY_PUBLIC_EVIDENCE=false`. Production already enforces the shared database store and disables the public-evidence override.
- [ ] Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `SMTP_FROM`.
- [ ] Bootstrap the empty cloud database via `npm run db:init` from backend in a controlled shell/job with the correct database settings, before opening public traffic.
- [ ] Set frontend `VITE_API_ORIGIN` to the HTTPS API origin **at build time**; never expose secrets via VITE_ variables.
- [ ] Configure SPA routing, CSP appropriate for API/media/tiles, HTTPS/HSTS and security headers at the static host.
- [ ] Configure Stadia Maps for the deployed website's actual domain under its provider policy and keep attribution. Preserve map-specific referrer/CORS handling; do not restore a global no-referrer policy that prevents authentication of tiles.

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
