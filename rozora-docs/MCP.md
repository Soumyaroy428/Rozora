# Model Context Protocol (MCP) Internal Ops Server — Rozora

## 1. Purpose & Security Architecture
`@rozora/mcp-server` is an internal **Model Context Protocol (MCP)** server enabling Rozora support engineers and AI operations copilots to diagnose stuck shifts, audit double-entry wallet ledgers, and trigger safe operational remediations without granting raw production SQL access.

* **Transport:** `stdio` (for local engineering CLI) or authenticated `SSE / Streamable HTTP` behind Cloudflare Zero Trust.
* **Authentication:** Scoped short-lived Admin JWT (`scope: mcp:ops:read` or `mcp:ops:write`).
* **Mandatory Audit Trail:** Every MCP tool invocation writes a record (`actor_type = 'MCP_AGENT'`) to `admin_audit_logs` before returning results.
* **PII Redaction Middleware:** Automatically masks phone numbers (`+91******3210`), strips `aadhaar_ref_hash`, and redacts bank account numbers from all tool outputs.

---

## 2. Exposed MCP Tools Specification

### Tool 1: `get_shift_diagnostics` (Read-Only)
Fetches complete real-time state for a shift, including active Redis locks, booked workers, PostGIS check-in distances, and payout statuses.
* **Input Schema:**
```json
{
  "type": "object",
  "properties": {
    "shiftId": { "type": "string", "format": "uuid" }
  },
  "required": ["shiftId"]
}
```
* **Returns:** Shift metadata, Redis lock TTL status, list of bookings (`status`, `checkInDistanceM`, `checkInAt`), and linked `payouts` status/UTR.

---

### Tool 2: `audit_ledger_account` (Read-Only)
Reconciles a user's or system account's cached `balance_paise` against the sum of all immutable `ledger_entries` to verify zero accounting drift.
* **Input Schema:**
```json
{
  "type": "object",
  "properties": {
    "ownerId": { "type": "string", "format": "uuid" },
    "accountType": {
      "type": "string",
      "enum": ["EMPLOYER_WALLET", "ESCROW_HOLD", "WORKER_PAYABLE", "PLATFORM_REVENUE", "GST_PAYABLE", "BANK_SETTLEMENT"]
    }
  },
  "required": ["accountType"]
}
```
* **Returns:** `{ accountId, cachedBalancePaise, computedEntriesSumPaise, driftPaise, recentTransactions }`.

---

### Tool 3: `retry_failed_payout` (Write — Requires Human Confirmation)
Re-enqueues a `FAILED` UPI payout into the BullMQ `upi-payouts` queue using its **original deterministic `idempotency_key`** (never creates a duplicate payout row).
* **Input Schema:**
```json
{
  "type": "object",
  "properties": {
    "payoutId": { "type": "string", "format": "uuid" },
    "reason": { "type": "string", "minLength": 10 }
  },
  "required": ["payoutId", "reason"]
}
```
* **Guardrails:** Rejects execution if `payouts.status` is `SUCCESS` or `PROCESSING`, or if `retry_count >= 5`.

---

### Tool 4: `dispatch_standby_alert` (Write — Requires Human Confirmation)
Manually triggers high-priority WhatsApp and FCM surge alerts (`+₹50` bonus) to KYC-verified standby workers within 2 km of the store when an active shift faces a last-minute cancellation.
* **Input Schema:**
```json
{
  "type": "object",
  "properties": {
    "shiftId": { "type": "string", "format": "uuid" },
    "radiusMeters": { "type": "integer", "default": 2000, "maximum": 5000 }
  },
  "required": ["shiftId"]
}
```

---

## 3. Exposed MCP Resources
* `rozora://ops/runbooks/payout-delays`: Live troubleshooting steps for NPCI/UPI bank timeouts.
* `rozora://ops/metrics/hub-health`: Real-time shift fill rate and no-show percentage for active Kolkata clusters.
