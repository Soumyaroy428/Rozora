# Rozora Documentation Index

This repository contains the original 15 product/engineering documents plus additional implementation, governance, operational and compliance documents.

## Original 15 documents
### Core Planning & Design
- [PRD.md](PRD.md)
- [DESIGN.md](DESIGN.md)
- [ARCHITECTURE.md](ARCHITECTURE.md)
- [DATABASE.md](DATABASE.md)
- [API.md](API.md)

### Execution & Agents
- [AGENTS.md](AGENTS.md)
- [README.md](README.md)
- [PLAN.md](PLAN.md)
- [SETUP.md](SETUP.md)
- [FEATURES.md](FEATURES.md)

### Security & Quality
- [AUTH.md](AUTH.md)
- [MCP.md](MCP.md)
- [INTEGRATIONS.md](INTEGRATIONS.md)
- [TESTING.md](TESTING.md)
- [DEBUGGING.md](DEBUGGING.md)

## Additional documents
- [SCOPE_AND_ASSUMPTIONS.md](SCOPE_AND_ASSUMPTIONS.md) — scope boundaries and assumptions requiring approval.
- [REQUIREMENTS_TRACEABILITY.md](REQUIREMENTS_TRACEABILITY.md) — requirement-to-code-to-test traceability.
- [CHECKPOINTS.md](CHECKPOINTS.md) — gated implementation plan.
- [DECISIONS.md](DECISIONS.md) — decision register and unresolved choices.
- [DOMAIN_MODEL.md](DOMAIN_MODEL.md) — marketplace concepts and lifecycle definitions.
- [DATA_DICTIONARY.md](DATA_DICTIONARY.md) — field-level data definitions and sensitive-data classification.
- [PAYMENTS_AND_LEDGER.md](PAYMENTS_AND_LEDGER.md) — accounting, escrow, fees, payout and reconciliation rules.
- [BOOKING_AND_SHIFT_LIFECYCLE.md](BOOKING_AND_SHIFT_LIFECYCLE.md) — shift state machine and race-condition rules.
- [ATTENDANCE_AND_GEOFENCING.md](ATTENDANCE_AND_GEOFENCING.md) — QR, GPS, selfie and attendance controls.
- [NOTIFICATIONS_AND_EVENTS.md](NOTIFICATIONS_AND_EVENTS.md) — event catalogue, delivery and retry policy.
- [PRIVACY_AND_DATA_GOVERNANCE.md](PRIVACY_AND_DATA_GOVERNANCE.md) — consent, retention, deletion and access governance.
- [THREAT_MODEL.md](THREAT_MODEL.md) — assets, trust boundaries, threats and mitigations.
- [OBSERVABILITY.md](OBSERVABILITY.md) — logs, metrics, traces, alerts and SLOs.
- [DEPLOYMENT.md](DEPLOYMENT.md) — environments, release process, rollback and infrastructure.
- [ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md) — canonical environment-variable inventory.
- [RUNBOOKS.md](RUNBOOKS.md) — operational procedures for common incidents.
- [INCIDENT_RESPONSE.md](INCIDENT_RESPONSE.md) — incident severity, roles, response and postmortems.
- [BACKUP_AND_DISASTER_RECOVERY.md](BACKUP_AND_DISASTER_RECOVERY.md) — backup and recovery objectives.
- [ACCESSIBILITY.md](ACCESSIBILITY.md) — accessibility standards and test expectations.
- [PERFORMANCE_AND_SCALABILITY.md](PERFORMANCE_AND_SCALABILITY.md) — performance budgets and load strategy.
- [RELEASE_AND_VERSIONING.md](RELEASE_AND_VERSIONING.md) — versioning, changelog and release gates.
- [LEGAL_AND_COMPLIANCE_REVIEW.md](LEGAL_AND_COMPLIANCE_REVIEW.md) — issues requiring qualified Indian legal/tax/provider review.
- [GLOSSARY.md](GLOSSARY.md) — shared terminology.
- [CONTRIBUTING.md](CONTRIBUTING.md) — developer workflow and pull-request requirements.
- [CODEOWNERS_AND_REVIEW.md](CODEOWNERS_AND_REVIEW.md) — ownership and review policy.
- [MOBILE_RELEASE.md](MOBILE_RELEASE.md) — Android build, signing, testing and store release.
- [WEBHOOK_CATALOG.md](WEBHOOK_CATALOG.md) — webhook contracts, signature and replay rules.
- [SECURITY_CHECKLIST.md](SECURITY_CHECKLIST.md) — implementation and release security checklist.

## Source-of-truth rule
The original 15 files are the supplied baseline. Additional documents clarify implementation and operational concerns; they do not silently override the original requirements. Where documents conflict or depend on external provider/regulatory facts, record the conflict in `DECISIONS.md` and obtain approval before implementation.
