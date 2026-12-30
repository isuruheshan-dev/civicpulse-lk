# CivicPulse LK — Hosted deployment and operations

**Scope:** independent, synthetic portfolio demo. This is not an official service or a real financial or payroll system.

## Current hosting

| Service | Purpose |
| --- | --- |
| [Vercel](https://civicpulse-lk.vercel.app/) | React/Vite SPA, HTTPS and client-side route rewrites |
| [Railway API](https://civicpulse-lk-api-production.up.railway.app/health) | Express REST service, Singapore, health check `/health` |
| Neon | PostgreSQL demo database with TLS |
| Cloudinary | Public issue photos and authenticated financial evidence |
| Brevo | Transactional verification, password reset and completion email |
| Stadia Maps | Domain-authorized raster tiles with attribution |

The original Render blueprint is an alternative, not a second active backend. Do not provision duplicate services. Railway credits and hosting quotas are finite; verify current account usage and terms before publishing or committing to continuous availability. A sleeping demo instance can introduce a cold start.

## Restore or redeploy safely

1. Preserve the existing database. Back up privately and test restoration on a separate disposable database. Do **not** run `db:init` against an initialized production/demo database.
2. Keep environment values in hosting dashboards, not the repository or frontend. Use separate runtime and owner database roles where possible.
3. Railway root directory: `backend`; install via `npm ci`, start with `npm start`, readiness path `/health`. Pin an approved Node release. Keep `DEPLOYMENT_PENDING=true` during initial setup; enable the API only when configuration is verified.
4. Set `NODE_ENV=production`, a strong JWT secret, exact HTTPS `FRONTEND_URL` and `ALLOWED_ORIGINS`, PostgreSQL connection fields and `DB_SSL=true` with trusted certificate validation. Set `RATE_LIMIT_STORE=postgres`; keep `ALLOW_LEGACY_PUBLIC_EVIDENCE=false`.
5. Configure Cloudinary and `EMAIL_PROVIDER=brevo` with a verified sender and private API key. Keep secrets out of log output. Use a dedicated media environment or constrained credentials where supported; disable email body previews and minimize retention.
6. Vercel project: root `frontend`, Vite output `dist`, HTTPS `VITE_API_ORIGIN` at build time. Env vars prefixed `VITE_` are public. Keep SPA rewrites and security response headers.
7. Register the exact deployed domain in Stadia Maps. Do not remove map attribution or enable a global referrer policy that breaks domain authentication.
8. After deployment verify readiness, login/registration, protected routes, account isolation, map tiles, valid/invalid image upload and evidence access. Retain the previously verified deployment for rollback.

## Rate limiting behind Railway

The existing live release uses Express's conservative `TRUST_PROXY_HOPS=0` and the database-backed limiter. Behind an edge proxy, IP-based requests may share a quota; account-specific auth limits still apply independently. Do not silence the library warning or set unrestricted `trust proxy=true`.

The source contains an explicit opt-in `RATE_LIMIT_IP_SOURCE=railway-edge` adapter, which uses only a single validated Railway `X-Real-IP` with the rate-limit library's IPv6 normalization. Missing/malformed values share a conservative quota; account-specific caps remain unchanged. It does not set Express's global trust-proxy mode.

Railway documents the public HTTP edge's client IP header, but TCP or private networking can bypass public-edge rewriting. On 30 December 2026 this environment contained only the API service, a generated HTTPS domain and no public TCP proxy. Recheck this topology before activation, and never enable this mode on any directly reachable or private-network ingress. If the topology changes, revert to `express` and reassess.

**Activation gate:** deploy and test with real dependencies on an isolated test service or controlled release, confirm header overwrite with a bounded same-client spoof-header test and independent clients, and inspect rate-limit response headers. For production, enable only after successful verification, then repeat the health and unauthorized-route smoke tests. The hosted adapter is not claimed verified merely because its unit tests pass.

References: [Railway networking specifications](https://docs.railway.com/networking/public-networking/specs-and-limits), [Railway edge ingress clarification](https://station.railway.com/questions/supported-way-to-obtain-a-trusted-client-e09bae3b), [Express proxy guidance](https://expressjs.com/guide/behind-proxies.html), [rate limiter proxy troubleshooting](https://github.com/express-rate-limit/express-rate-limit/blob/main/docs/guides/troubleshooting-proxy-issues.mdx).

## Release checks

- [x] Public hosted frontend and client-side dashboard redirect checked.
- [x] Hosted citizen, admin, field officer and finance workflows exercised by the project owner using synthetic data.
- [x] Image upload, verified email and map-domain authentication exercised.
- [x] Repair and simulated finance reconciliation exercised, including a reopened completion.
- [x] Scorecard preview and separate payroll allocation exercised.
- [x] Source review and selected automated tests passed; frontend build and lint passed.
- [ ] Full dependency/image and isolated PostgreSQL integration regression rerun on release code.
- [ ] Independent hosted privilege/ownership denial and evidence-expiry tests.
- [ ] Reverse-proxy IP adapter activation and bounded live ingress verification.
- [ ] December evaluation finalization, salary approval, payment and payslip after the Sri Lankan month ends.
- [ ] Backup/restore rehearsal, monitoring, quota/usage review and real-world security/accessibility assessment.

Do not publish administrator or finance credentials. No real transfers, actual workers, citizen personal data or real receipts are needed to demonstrate the app.

See [hosted release verification](hosted-release-verification.md) and [Phase 13 verification](phase13-verification.md).
