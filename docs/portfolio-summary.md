# CivicPulse LK — Portfolio and CV

**CivicPulse LK | Full-Stack Civic Issue & Repair Management Platform**  
Personal project · React, Express/Node.js, PostgreSQL, JWT, Cloudinary, Brevo, Leaflet  
[Live demo](https://civicpulse-lk.vercel.app/) · [Source code](https://github.com/isuruheshan-dev/civicpulse-lk)

## CV bullets

- Built and deployed a full-stack civic issue management platform with four role-based portals for citizens, administrators, field officers and finance officers.
- Designed PostgreSQL-backed workflows for geotagged reporting, versioned inspections, budget approval, attendance, expense verification, simulated financial reconciliation and citizen-confirmed resolution.
- Implemented JWT authentication, email verification, server-side authorization, rate limiting, validated image uploads and authenticated evidence delivery, and verified the deployment via automated tests and a hosted end-to-end demo.

## Interview discussion

Explain why PostgreSQL fits transactional relationships, how authorization differs from authentication, how inspection/budget revisions prevent stale decisions, and why independent expense verification and closure preserve accountability. Describe the security tradeoffs of localStorage JWTs and reverse-proxy identity, and the month-end evaluation gate. Be explicit that payroll and funding are simulated, that the listed tests are scoped, and that final payroll and ingress verification are outstanding.

## Recruiter viewing path

1. Open the live landing page and present the four roles using the architecture diagram.
2. Walk through the synthetic demo workflow and the test/reconciliation results in [hosted release verification](hosted-release-verification.md).
3. Show the database and state-machine diagrams, the test suite and the deployment choices.
4. Demonstrate staff views privately using dedicated controlled accounts; do not publish passwords.
