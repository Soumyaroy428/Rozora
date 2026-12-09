# Release and Versioning Policy

## Versioning
Use semantic versioning for shared packages and API compatibility policy. Mobile app version/build numbers must follow platform store requirements.

## Release notes
Every release records:
- version and date;
- features;
- fixes;
- migrations;
- provider/API changes;
- security changes;
- known issues;
- rollback notes.

## API compatibility
- Version public API paths.
- Prefer additive changes.
- Deprecate fields with a documented migration window.
- Validate OpenAPI contracts in CI.
- Coordinate mobile app minimum supported version.

## Release gates
- Approved checkpoint status.
- CI passing.
- Security review for sensitive changes.
- Database migration reviewed.
- Staging smoke test.
- Provider sandbox validation.
- Monitoring and rollback plan.
- Explicit release authorization.
