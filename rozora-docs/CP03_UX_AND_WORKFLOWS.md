# CP-03 — UX, Role Journeys, Screen Map & Domain Workflows

**Checkpoint:** `CP-03` — UX and domain workflows  
**Date:** 2026-12-03  
**Design Baseline:** [DESIGN.md](./DESIGN.md), [FEATURES.md](./FEATURES.md), [DATABASE.md](./DATABASE.md), [BOOKING_AND_SHIFT_LIFECYCLE.md](./BOOKING_AND_SHIFT_LIFECYCLE.md)

---

## 1. Unified Domain State Diagrams (`ADR-018` Resolution)

To keep `DATABASE.md` `CHECK` constraints clean and deterministic while supporting all MVP + V2 workflows, the canonical state enums and transitions are:

### A. Shift Lifecycle (`shifts.status`)
Canonical DB enum: `OPEN`, `FILLED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED` (note: unpaid drafts stay client-side or `CANCELLED` if aborted; expired open shifts transition to `CANCELLED` with automatic escrow refund).

```mermaid
stateDiagram-v2
    [*] --> OPEN: Employer publishes shift (ESCROW_HOLD committed)
    OPEN --> FILLED: slots_filled == slots_total (atomic claim)
    OPEN --> IN_PROGRESS: start_time reached & >=1 worker CHECKED_IN
    FILLED --> IN_PROGRESS: start_time reached & >=1 worker CHECKED_IN
    FILLED --> OPEN: Worker cancels before deadline / NO_SHOW backfill
    OPEN --> CANCELLED: Employer cancels OR start_time + 30m with 0 check-ins (escrow refunded)
    FILLED --> CANCELLED: Employer cancels (escrow refunded)
    IN_PROGRESS --> COMPLETED: All active bookings COMPLETED / DISPUTED settled
```

### B. Booking Lifecycle (`shift_bookings.status`)
Canonical DB enum: `CONFIRMED`, `STANDBY`, `CHECKED_IN`, `COMPLETED`, `NO_SHOW`, `CANCELLED`, `DISPUTED`.

```mermaid
stateDiagram-v2
    [*] --> CONFIRMED: Primary worker claims slot (Redis + PG FOR UPDATE)
    [*] --> STANDBY: Worker joins Paid Standby Bench
    STANDBY --> CONFIRMED: Dispatched to backfill NO_SHOW (+₹50 surge)
    CONFIRMED --> CANCELLED: Worker or Employer cancels before cutoff
    CONFIRMED --> NO_SHOW: T+15m past start_time without check-in
    CONFIRMED --> CHECKED_IN: 100m PostGIS + 30s TOTP QR + Live Selfie pass
    CHECKED_IN --> COMPLETED: Employer approves check-out (full or pro-rata)
    CHECKED_IN --> DISPUTED: Employer flags mid-shift abandonment / discrepancy
    DISPUTED --> COMPLETED: Admin resolves dispute & triggers settlement
```

### C. Payout Lifecycle (`payouts.status`)
Canonical DB enum: `PENDING`, `PROCESSING`, `SUCCESS`, `FAILED`, `REVERSED`.

```mermaid
stateDiagram-v2
    [*] --> PENDING: Check-out approved (SHIFT_SETTLEMENT committed)
    PENDING --> PROCESSING: BullMQ upi-payouts calls gateway Transfer V2
    PROCESSING --> SUCCESS: Webhook TRANSFER_SUCCESS (utr_number recorded)
    PROCESSING --> FAILED: Webhook TRANSFER_FAILED / gateway error
    FAILED --> PROCESSING: BullMQ retry (max 5) or MCP retry_failed_payout (same idempotency_key)
    SUCCESS --> REVERSED: Webhook TRANSFER_REVERSED (bank return -> ops alert)
```

---

## 2. End-to-End Role Journeys

### Journey 1: Student / Part-Time Worker (`client/worker-mobile`)
1. **Onboarding & KYC (60s):** Phone OTP (`POST /auth/otp/send` -> `verify`) → 3-step KYC (DigiLocker/Aadhaar OKYC → PAN → UPI Penny-Drop `₹1`) → Optional weekly College Timetable Grid.
2. **Discovery & 1-Tap Claim (≤ 3 Taps):** Open Nearby Shift Feed (`GET /shifts/nearby`) → Filter (`All Nearby`, `Tonight`, `Weekend`, `Standby Surge`, `Buddy Shifts`) → Open Shift Detail & 3-Point Micro-SOP Sheet → Tap **Claim Shift** (`POST /shifts/:id/claim`).
3. **Floor Check-In (≤ 3 Taps):** Arrive inside 100m store geofence → Live Distance Radar unlocks camera → Capture front-camera selfie (presigned R2 upload) + scan store's 30s rotating TOTP QR (`POST /bookings/:id/check-in`).
4. **Instant Settlement:** Manager approves check-out → Socket.io `payout:settled` + WhatsApp receipt → Confetti + UTR screen + 1-tap **"Share Earning Card to WhatsApp Status"**.

### Journey 2: Store / Kitchen Manager (`client/employer-web`)
1. **Setup & Wallet:** Create Store with GSTIN + PostGIS pin-drop → Top up Prepaid Wallet via B2B VAN / UPI QR (`POST /wallet/topup`).
2. **30s Shift Posting:** Click **`+ Post New Shift`** or **`1-Tap Repeat Last Shift`** → Escrow hold committed automatically.
3. **Floor Control:** Keep **Full-Screen Live Counter QR** open on counter tablet → Receive real-time `booking:worker_arrived` Socket.io alert with worker's live selfie → Generate 1-time **Floor Override PIN** if indoor GPS drifts.
4. **Check-Out & Retention:** Tap **Approve Full Shift** (or adjust via **Pro-Rata Drawer**) → Optionally **Mark as Favorite** (unlocks 10% repeat fee) → Download monthly **GST ITC PDF Invoice**.

### Journey 3: Operations & Compliance Admin (`client/admin-web`)
1. **Live Monitoring:** View **City War-Room Map** (Green = Checked In, Amber = <15m unverified, Red = Standby Triggered).
2. **KYC & Fraud:** Review **Fraud & KYC Escalation Queue** (side-by-side KYC selfie vs. check-in selfie, mock-GPS telemetry flags, progressive 7d/30d ban actions).
3. **Financial Audit:** Inspect **Double-Entry Ledger Explorer** (zero-sum check), **Payout & UTR Monitor**, and resolve **Disputes**.

---

## 3. Complete Screen Map (`ADR-016` Layout)

| App | Route / Screen | Auth / Role | Primary API / Socket Dependencies |
|---|---|---|---|
| `client/worker-mobile` | `/(auth)/login` (Phone OTP) | Public | `POST /auth/otp/send`, `POST /auth/otp/verify` |
| `client/worker-mobile` | `/(auth)/kyc` (Aadhaar, PAN, UPI Penny-Drop) | `WORKER` | `POST /kyc/*`, `POST /kyc/upi/penny-drop` |
| `client/worker-mobile` | `/(tabs)/feed` (Nearby Shift Feed + Filters) | `WORKER` | `GET /shifts/nearby`, `shift:created`, `shift:slot_updated` |
| `client/worker-mobile` | `/shifts/[id]` (Micro-SOP Sheet + Claim) | `WORKER` | `POST /shifts/:id/claim` |
| `client/worker-mobile` | `/(tabs)/bookings` (Active & History + Timetable) | `WORKER` | `GET /bookings`, Timetable CRUD |
| `client/worker-mobile` | `/bookings/[id]/check-in` (Radar + Selfie + QR) | `WORKER` | `POST /uploads/selfie-presign`, `POST /bookings/:id/check-in` |
| `client/worker-mobile` | `/bookings/[id]/receipt` (UTR + Share Card) | `WORKER` | `payout:settled`, `GET /payouts` |
| `client/employer-web` | `/login` (OTP Auth) | Public | `POST /auth/otp/send`, `POST /auth/otp/verify` |
| `client/employer-web` | `/` (Counter Floor Home + Roster) | `EMPLOYER` | Store/Shift/Booking APIs, `booking:worker_arrived` |
| `client/employer-web` | `/stores` (Multi-Outlet + Pin-Drop) | `EMPLOYER` | Store CRUD |
| `client/employer-web` | `/wallet` (Prepaid Balance + VAN/UPI Top-Up) | `EMPLOYER` | `POST /wallet/topup`, Ledger summary |
| `client/employer-web` | `/shifts/new` (30s Builder + 1-Tap Clone) | `EMPLOYER` | `POST /shifts` |
| `client/employer-web` | `/stores/[id]/live-qr` (Full-Screen 30s TOTP QR) | `EMPLOYER` | `GET /stores/:id/qr-seed`, `POST /stores/:id/override-pin` |
| `client/employer-web` | `/favorites` & `/invoices` (10% Tier + GST PDF) | `EMPLOYER` | Favorites API, `GET /invoices` |
| `client/admin-web` | `/login` (Admin MFA) | `ADMIN` | Auth + MFA |
| `client/admin-web` | `/` (Live City War-Room Map) | `ADMIN` | Live shift/booking telemetry |
| `client/admin-web` | `/ledger` (Double-Entry Ledger Explorer) | `ADMIN` | Ledger audit endpoints |
| `client/admin-web` | `/payouts` (UPI Payout & UTR Monitor) | `ADMIN` | Payout status & retry actions |
| `client/admin-web` | `/escalations` (KYC, Mock-GPS & Dispute Desk) | `ADMIN` | KYC queue, Dispute resolution, Bans |
