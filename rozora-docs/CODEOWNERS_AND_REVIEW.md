# Code Ownership and Review Policy

Assign named maintainers before production. Suggested ownership boundaries:

| Area | Required reviewer |
|---|---|
| Ledger, wallet, escrow, payouts | Finance-aware backend reviewer + second approver |
| Authentication, KYC, privacy | Security/privacy reviewer |
| Booking and attendance | Backend domain owner + QA |
| Database migrations | Database owner |
| Mobile app | Mobile owner |
| Employer/admin web | Web owner |
| MCP tools | Security/operations owner |
| Deployment/secrets | DevOps owner |

Sensitive financial changes require at least two-person review. Admin write operations and production financial adjustments require maker-checker controls. Do not invent reviewer identities; populate CODEOWNERS only after maintainers are assigned.
