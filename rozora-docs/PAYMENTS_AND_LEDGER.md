# Payments, Escrow, Ledger and Payouts

## Non-negotiable accounting rules
1. Store all amounts as integer paise.
2. Ledger entries are immutable.
3. Each committed transaction balances to zero.
4. Every financial mutation has a deterministic idempotency key.
5. Lock affected accounts in deterministic order.
6. A balance cache is updated only by the ledger service transaction.
7. External provider calls happen outside database transactions.
8. A provider response of "accepted" or "processing" is not proof of settlement.
9. Webhook signature verification precedes parsing and processing.
10. Reconcile provider statements/reports against internal ledger and payout records.

## Suggested lifecycle
Employer funding:
`INITIATED -> PENDING_PROVIDER -> CONFIRMED -> WALLET_CREDITED`
Failure path: `FAILED` or `EXPIRED`; no wallet credit without verified settlement.

Shift funding:
`AVAILABLE_FUNDS -> ESCROW_HELD`
On cancellation: apply approved cancellation policy and release/refund appropriate amounts.
On completed work: move funds to worker payable and platform fee/tax accounts according to approved commercial/tax configuration.

Payout:
`QUEUED -> SUBMITTED -> PROCESSING -> SUCCESS`
Alternative terminal outcomes: `FAILED`, `REVERSED`, `CANCELLED` (only where provider supports the transition).

## Ledger model
The exact debit/credit sign convention must be documented in code and tests. The supplied AGENTS.md requires each transaction's signed entries to sum to zero. Use a single convention consistently.

Example conceptual allocation (illustrative only; not tax or commercial advice):
- Employer escrow liability decreases by total settlement.
- Worker payable liability increases by worker wage.
- Platform fee revenue increases by platform fee.
- Tax payable increases by applicable tax on the platform fee.
The journal must balance under the chosen sign convention.

## Fees and tax
The source API example contains wage values in paise. Any percentage, platform fee, GST rate, cancellation charge or bonus must be stored in versioned configuration and reviewed by finance/tax counsel. Never hardcode a rate based solely on an illustrative example.

## Payout safety
- Validate beneficiary ownership/status through an approved provider flow.
- Use unique provider transfer references.
- Use idempotency on internal and provider requests where supported.
- Persist request/response metadata after redaction.
- Verify webhook authenticity and event freshness.
- Handle duplicate and out-of-order events.
- Reconcile UTR and provider settlement reports.
- Manual retry must create an audited action and must not duplicate a successful transfer.

## Operational controls
- Daily reconciliation.
- Unmatched transaction queue.
- Payout aging alerts.
- Maker-checker approval for manual financial adjustments.
- No direct SQL balance edits.
