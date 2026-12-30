# Hosted release verification — 30 December 2026

## Release evidence

CivicPulse LK is a deployed independent portfolio demonstration. All operational and financial records below are synthetic. This evidence summarizes a project-owner walkthrough and a read-only deployment/code review; it is not an independent penetration test or production compliance certification.

| Check | Result and evidence |
| --- | --- |
| Frontend | Vercel production deployment reported READY; actual public landing and sign-in pages rendered. Refreshing the protected dashboard as a signed-out user redirected to sign-in. |
| Backend | Railway deployment of Phase 15 commit `963adcb` had reported SUCCESS; later status was SLEEPING (idle setting enabled), not evidence of an application failure. Existing service only; no public TCP proxy. On the final live check, the first /health request returned 502 during wake-up; Railway then reported SUCCESS and a second request returned `{"status":"ok"}`. No restart or config change was required. Cold-start delays remain a limitation. |
| Anonymous admin access | Direct request to `/api/admin/test` denied access because a Bearer token was missing. Full cross-role live authorization checks remain separate. |
| GitHub | Phase 15 PR #1 was reviewed, all nine changed local files matched their GitHub blob IDs, and the PR merged to main (merge commit `5359c75`). |
| Test rerun | 187 selected Node tests passed, covering phases 7–12, deployment/email/health tests and six opt-in IP adapter tests. Frontend ESLint and Vite production build passed. |
| Missing dependencies | A full backend install was unavailable in this offline workspace; native image/security and isolated database suites were not rerun. No production database was used for destructive or write tests. |
| Media and email | Owner successfully verified accounts, uploaded photos and submitted private financial evidence; provider authentication was independently recorded as verified on the tested backend. |
| Maps | Domain configuration resolved the hosted tile authentication error, then the owner exercised map-based reporting. |

## Acceptance scenario: report #1, synthetic road defect

| Stage | Observed result |
| --- | --- |
| Citizen | Created a labeled DEMO road report with location and photo. |
| Admin | Assigned report to the demo field officer. Rejected the first inspection, then approved revision 2. |
| Budget | First budget rejected; revised LKR 50,000 budget authorized after allocating test funds. Insufficient funds were correctly blocked before allocation. |
| Workforce | Five temporary worker records; incorrect attendance corrected. Five approved eight-hour entries at LKR 500/hr = LKR 20,000 estimated labor. |
| Finance | Incorrect LKR 19,000 materials claim rejected; LKR 18,000 corrected claim verified and paid. Equipment LKR 8,000 and labor LKR 20,000 simulated payments recorded. |
| Supplement | Initial LKR 10,000 supplementary request rejected; LKR 5,000 correction approved. LKR 4,000 corrective materials expense verified and simulated payment recorded. |
| Completion | First completion reopened following dissatisfaction. Second completion closed after 5/5 citizen feedback and admin review. |
| Reconciliation | LKR 55,000 authorized, LKR 50,000 simulated payment total, LKR 5,000 released. |
| Performance | One verified high-severity repair (3 difficulty points), target 5, quality 90%, satisfaction 5/5, timeliness 100%, reconciliation 100%. Weighted preview 86.50%, projected bonus rate 17.30%. |
| Payroll | Separate simulated LKR 100,000 allocation, basic LKR 50,000, allowance LKR 5,000, projected incentive LKR 8,650, projected gross LKR 63,650 (no overtime). No salary statement finalized or paid; evaluation opens after December ends in Sri Lanka. |

The owner-supplied screenshots show the workflow and revision history, but may include personal data, chat and account context. They are not committed publicly. Only credential-free public UI captures are included: [home](screenshots/01-home.jpg), [login](screenshots/02-login.jpg). The final after-repair image itself was not independently inspected during the release review.

## What remains

- January 1, 2027 (Sri Lanka): finalize December evaluation, prepare and review simulated salary, record simulated payment and verify officer payslip.
- Proxy-aware rate limiting: the optional adapter has unit/adapter-wiring tests, but actual hosted ingress activation and real header-spoof verification remain pending. Preserve current working deployment until successful controlled verification.
- Git source sync: main now includes the validated deployment. The live Railway API remained pinned to its tested Phase 15 source at this checkpoint, and Vercel was separately deployed; verify source integration before switching provider branches.
- Fresh full dependency install, native image tests and isolated database regression; dedicated, least-privilege provider credentials; MFA/session hardening for actual deployments; backup/restore, accessibility, load and independent security reviews.

The public demo is not a real government service. No actual money was transferred.
