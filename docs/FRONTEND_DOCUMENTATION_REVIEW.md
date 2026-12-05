# Rozora Frontend Documentation Review & Product Scope (`CP-02`)

**Status:** `APPROVAL_PENDING`  
**Date:** 2026-12-04

## 1. MVP Scope (In-Scope for Frontend)

- **Employer Web (`apps/employer-web`):**
  - OTP Authentication & session management
  - Store / Shop registration & geofence configuration
  - Live 30s rotating TOTP QR display
  - Wallet balance, Razorpay/Cashfree top-up, and escrow hold visibility
  - Shift creation, editing, cancellation, and worker roster view
  - Attendance selfie inspection & dispute filing
- **Worker Mobile (`apps/worker-mobile`):**
  - OTP Registration / Login with `expo-secure-store`
  - KYC submission & status tracking
  - Nearby shift discovery (PostGIS) & atomic shift claim
  - QR + GPS + Selfie check-in & check-out
  - Earnings / payout withdrawal & notifications
- **Admin Web (`apps/admin-web`):**
  - Admin OTP Auth + RBAC (`ADMIN` role)
  - Pending KYC review (Approve / Reject)
  - Dispute resolution (`RESOLVED` / `REJECTED` + reliability penalty)
  - Audit log inspection

## 2. V2 / Optional Scope (Deferred)

- Standby backfill auto-matching UI
- Worker referral program UI (`WorkerReferral`)
- Automated GST invoice PDF download UI (`GstInvoice`)
- AI Ops Copilot chat UI (`OpsCopilot` / `server/mcp-server`)

## 3. Recorded Contradictions / Open Decisions (Unresolved)

1. **Workspace Layout:** `ADR-016` / `client/*` vs `apps/*` (both currently exist in `pnpm-workspace.yaml`).
2. **Auth Token Storage:** Some docs mention Bearer JWT in client state, while security rules forbid `localStorage` for sensitive tokens on web.
3. **Missing List APIs:** Backend routes exist for mutations (`check-in`, `dispute`, `resolve`), but list/read endpoints (`GET /bookings`, `GET /admin/disputes`, `GET /admin/audit-logs`, `GET /shifts/:id/roster`) are not yet exposed in `server/api/src/routes/`.
