# CivicPulse LK — Recruiter demo and local acceptance guide

Use synthetic data only. No real public-service requests, staff details, invoices or transfer records.

## 1. Set up the four local demo identities

The application allows citizen-only self-registration. There are no hard-coded public staff passwords or a public self-service promotion form.

For a private local demonstration:

1. Register four separate accounts via the application's registration page, using email inboxes you control and unique strong passwords.
2. Verify each email. Leave one account as citizen.
3. In pgAdmin, connect to the specific local demo database and identify the three accounts you intend to promote. Run this read-only query, replacing the example email with the specific test account email:

```sql
SELECT id, full_name, email, role, email_verified_at, is_banned
FROM users
WHERE email = 'your-verified-demo-admin@example.invalid';
```

4. Only on an administrator-controlled demo database, update exactly the intended verified account. Replace the example email in this statement. Check that exactly one expected row is returned.

```sql
UPDATE users
SET role = 'admin', session_version = session_version + 1
WHERE email = 'your-verified-demo-admin@example.invalid'
  AND email_verified_at IS NOT NULL
  AND is_banned = false
  AND role = 'citizen'
RETURNING id, email, role;
```

Repeat with the two separate verified accounts, using `field_officer` and `finance_officer` respectively. Sign in again after promotion. Do not alter existing real accounts, bypass verification, publish administrator credentials, or reuse privileged identities for citizen feedback.

## 2. Recommended scenario

1. Citizen submits a synthetic road-damage report, selects a point on the map and uploads a test photo.
2. Administrator assigns the report to a field officer.
3. Officer submits a site inspection; admin rejects an inflated plan and approves a revised plan.
4. Officer submits an itemized budget; admin rejects a mismatched quotation and then authorizes the corrected budget.
5. Officer starts work, forms a five-person temporary team and submits attendance; admin rejects an incorrect entry and approves corrected hours.
6. Officer submits expenses; finance officer rejects an incorrect claim, verifies revised claims and records simulated payment.
7. A supplementary funding proposal is rejected, corrected and approved.
8. Officer submits completion; original citizen disputes the result; administrator reopens work.
9. Officer submits corrective expenses and final completion evidence; citizen confirms success; administrator independently verifies and closes after reconciliation.
10. Admin checks performance metrics. A salary statement can be prepared separately for an eligible **ended month** with finalized field-officer evaluation.

Illustrative QA reconciliation:

| Item | LKR |
| --- | ---: |
| Approved base budget | 50,000 |
| Approved supplementary funding | 5,000 |
| Verified and simulated paid labor | 20,000 |
| Paid materials | 18,000 |
| Paid equipment | 8,000 |
| Paid corrective materials | 4,000 |
| Total paid | 50,000 |
| Unused funds released | 5,000 |

Do not share real receipts; the example is synthetic. This is a test scenario, not a claim about real expenditure.

## 3. Screenshots for the repository

Actual hosted screenshots: [landing page](screenshots/01-home.jpg) and [sign-in](screenshots/02-login.jpg). They contain no account or payment information. The remaining signed-in views should be captured as sanitized screenshots in a controlled demo session; the QA record is summarized in [hosted release verification](hosted-release-verification.md).

Capture the current main-branch application with fresh demo data. Use clean desktop screenshots, consistent browser size and no developer tools or personal data.

Suggested filenames under `docs/screenshots/`:

| Name | Show |
| --- | --- |
| `01-home.jpg` | Landing page and project branding (captured) |
| `02-login.jpg` | Sign-in page (captured) |
| `03-citizen-dashboard.png` | Citizen issue summary and working map |
| `04-report-issue.png` | Report inputs, location and evidence |
| `05-admin-dashboard.png` | Issue queue and officer allocation |
| `06-officer-work-order.png` | Versioned site inspection and budget |
| `07-finance-dashboard.png` | Review desk and funding utilization |
| `08-workforce.png` | Team and reviewed attendance |
| `09-completion.png` | Before/after evidence and feedback |
| `10-performance.png` | Verified repairs and scorecard |

Only link screenshots in README after the files actually exist. An individual screenshot can reveal sensitive information; crop or redact private account emails, finance document links, browser history and personal details before committing. Synthetic photos and clearly marked mock receipts are suitable.

## 4. Three-minute video outline

- 00:00–00:20: Problem and four-role solution.
- 00:20–00:45: Citizen reporting and location selection.
- 00:45–01:15: Admin assignment and officer inspection revision.
- 01:15–01:45: Budget review, rejected/approved expense and team attendance.
- 01:45–02:15: Before/after evidence, citizen feedback, reopening and closure.
- 02:15–02:40: Financial reconciliation, performance and separate payroll.
- 02:40–03:00: Architecture, tests, security choices and next steps.

Use pre-populated synthetic records to avoid waiting for live email delivery or repeated uploads during recording. Be honest about local vs hosted functionality, simulated finance and limitations.
