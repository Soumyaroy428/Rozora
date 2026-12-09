# Privacy and Data Governance

This document is an engineering control plan, not a legal opinion.

## Principles
- Purpose limitation and data minimization.
- Clear notice and consent where required.
- Access control and encryption.
- Accurate records and correction workflows.
- Defined retention and deletion.
- Vendor/subprocessor governance.
- Breach detection and response.
- User rights request handling.

## Sensitive data categories
Identity verification metadata, government-ID references, PAN status, UPI beneficiary details, precise location, selfie/attendance evidence, authentication tokens and financial records require restricted access.

## Prohibited practices
- Logging OTPs, access tokens, refresh tokens, secrets or raw government ID numbers.
- Storing raw Aadhaar or unmasked PAN in general application tables.
- Exposing selfie or KYC object storage publicly.
- Reusing attendance location for unrelated profiling without an approved purpose.
- Sending full sensitive payloads to analytics tools.

## Required controls
- Data inventory and purpose register.
- Consent and notice versioning.
- Data subject request workflow.
- Retention schedule per data class.
- Deletion/anonymization jobs with legal-hold exceptions.
- Encryption in transit and at rest.
- Key rotation and secrets management.
- Access logging for sensitive records.
- Vendor security review and data-processing terms.
- Breach escalation and notification assessment.

## Retention schedule
Do not invent retention periods. Create an approved schedule with legal, tax, payment-provider and operational input. Until approved, mark each data category `RETENTION_POLICY_PENDING` and do not launch production collection beyond necessary testing.
