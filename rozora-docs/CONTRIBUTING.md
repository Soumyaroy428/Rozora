# Contributing to Rozora

## Before coding
- Read `AGENTS.md` and the relevant domain documents.
- Check `PLAN.md` and `CHECKPOINTS.md`.
- Confirm the checkpoint is approved and dependencies are complete.
- Review open questions in `DECISIONS.md`.

## Branching
Use short descriptive branches, for example:
`feature/worker-shift-discovery`, `fix/payout-webhook-idempotency`.

## Pull requests
Every PR must include:
- problem and scope;
- linked requirement/checkpoint IDs;
- implementation summary;
- database/API/UI impact;
- tests executed;
- security/privacy impact;
- screenshots for UI changes where useful;
- migration and rollback notes.

## Prohibited
- Committing secrets or real personal data.
- Editing financial balances directly.
- Skipping required tests.
- Disabling security controls to make tests pass.
- Bundling unrelated refactors into sensitive payment/booking changes.
