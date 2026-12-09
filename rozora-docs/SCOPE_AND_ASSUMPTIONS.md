# Scope and Assumptions

## Product scope
Rozora is a hyperlocal spot-work marketplace connecting businesses that need temporary frontline staffing with workers seeking short-duration shifts. The supplied baseline describes 4–6-hour shifts, worker verification, shift discovery, booking, GPS/QR attendance, employer approval, escrow/ledger accounting and UPI payout.

## Applications
1. Worker mobile application.
2. Employer web portal.
3. Admin operations console.
4. Fastify API and background worker services.
5. Internal MCP operations server.

## Launch geography
The supplied documents identify Kolkata and Salt Lake Sector V as initial operating context and test location. Any additional hub or launch geography must be approved in the product plan.

## Assumptions requiring explicit confirmation
- Exact worker eligibility age and whether minors are prohibited.
- Whether worker onboarding requires Aadhaar, PAN, DigiLocker, or another legally valid flow.
- Whether UPI VPA name matching is mandatory and what provider supports it.
- Whether employer funds are held in a regulated payment-provider product, virtual account, nodal/escrow arrangement, or another approved structure.
- Whether "instant/24x7 payout" is contractually supported by the selected payout provider and beneficiary bank.
- Platform fee, GST treatment, cancellation fee, standby bonus and repeat-booking commission.
- Whether the platform is principal, agent, marketplace, staffing intermediary or another legal model.
- Worker classification, contracts, insurance and social-security obligations.
- Exact operational SLA, support hours and dispute deadlines.

## Out of scope until approved
- Lending, credit, stored-value wallet issuance, investment products or interest on balances.
- Automated adverse decisions based solely on an opaque trust score.
- Facial recognition or biometric identity matching unless separately approved and lawfully supported.
- Live production payments before provider onboarding and legal review.
- Automatic production deployment by an AI agent.

## Evidence labels
Every implementation note should distinguish:
- `SOURCE`: explicitly present in the supplied original documents.
- `PROPOSED`: engineering recommendation not explicitly settled by the source.
- `OPEN`: requires user, provider, legal or tax confirmation.
