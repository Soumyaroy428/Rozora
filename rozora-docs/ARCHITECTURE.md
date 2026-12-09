# System & Event Architecture — Rozora

## 1. High-Level Architecture Overview
Rozora is structured as a **modular monorepo** hosted in **Mumbai (`ap-south-1`)** to achieve sub-20 ms round-trips to Indian banking/UPI gateways and sub-150 ms API latency for mobile clients.

```text
+-----------------------+   +-----------------------+   +-----------------------+
|   Worker Mobile App   |   |  Employer Web Portal  |   |   Admin Ops Console   |
|  (Expo SDK 58 / RN)   |   |  (Next.js 16.5 / TW)  |   |  (Next.js 16.5 / TW)  |
+-----------+-----------+   +-----------+-----------+   +-----------+-----------+
            |                           |                           |
            +---------------------------+---------------------------+
                                        | HTTPS / WSS
                        +---------------v---------------+
                        |   Cloudflare Edge (WAF/CDN)   |
                        +---------------+---------------+
                                        |
                        +---------------v---------------+
                        |   Fastify API + Socket.io     |
                        |   (Node.js 22 / TypeScript)   |
                        +---+-----------+-----------+---+
                            |           |           |
          +-----------------+           |           +-----------------+
          v                             v                             v
+-------------------+       +-----------------------+       +-------------------+
|   Redis Cluster   |       | PostgreSQL 16+PostGIS |       |  Cloudflare R2    |
| (Locks, Pub/Sub,  |       |   (via PgBouncer)     |       | (Selfies, KYC,    |
|  BullMQ Queues)   |       | Double-Entry Ledger   |       |  GST Invoice PDF) |
+---------+---------+       +-----------------------+       +-------------------+
          |
+---------v---------+
|  BullMQ Workers   |---> Cashfree Payouts V2 / RazorpayX (Instant UPI)
| (Async Processing)|---> MSG91 / Interakt (WhatsApp & DLT SMS OTP)
+-------------------+---> Setu / Cashfree KYC (DigiLocker, PAN, Penny-Drop)
```

---

## 2. Concurrency Control: Zero Double-Booking Engine
When a high-paying weekend shift drops in Salt Lake Sector V, dozens of students may tap **Claim** within the same 200 milliseconds. Rozora prevents race conditions using a **two-layer locking pattern**:

1. **Layer 1 — Redis Distributed Mutex (`SET NX PX`):**
   * Key: `lock:shift:claim:{shiftId}` with a 5-second TTL.
   * Fast-fails excess bursts before hitting PostgreSQL connection pools.
2. **Layer 2 — PostgreSQL Pessimistic Row Lock (`SELECT ... FOR UPDATE`):**
   * Inside an ACID transaction, Fastify locks the `shifts` row, verifies `status = 'OPEN'` and `slots_filled < slots_total`, verifies the worker has no overlapping shift, inserts into `shift_bookings`, and increments `slots_filled`.
   * If `slots_filled == slots_total`, `shifts.status` transitions atomically to `FILLED`.

---

## 3. Real-Time Event Bus (`Socket.io` + Redis Adapter)
* **Horizontal Scalability:** All Fastify instances connect to `@socket.io/redis-adapter` so events emitted by Server A reach clients connected to Server B.
* **Room Topology:**
  * `hub:{hubId}` (e.g., `hub:kolkata-sector-v`): Broadcasts `shift:created` and `shift:slot_updated` to workers browsing that zone.
  * `store:{storeId}`: Sends `booking:worker_arrived` (with live selfie URL) and `payout:settled` to the store manager's counter dashboard.
  * `user:{userId}`: Delivers private standby surge alerts and instant UPI UTR confirmations.

---

## 4. Asynchronous Job Processing (`BullMQ`)
Slow or flaky third-party network calls never run inside synchronous HTTP request lifecycles:

| Queue Name | Trigger Event | Retry Policy | Responsibility |
| :--- | :--- | :--- | :--- |
| `upi-payouts` | Manager approves check-out | Exponential (`10s, 30s, 2m, 10m`), 5 attempts | Calls Cashfree/RazorpayX API with deterministic `idempotency_key` |
| `shift-lifecycle` | Shift created / booked | Delayed jobs scheduled at `start_time - 60m` & `start_time + 15m` | Sends WhatsApp reminders; auto-marks `NO_SHOW` and triggers Paid Standby Bench |
| `notifications` | Any booking/payout state change | 3 attempts, 5s backoff | Dispatches WhatsApp Business templates and FCM push notifications |
| `gst-invoicing` | Shift settled / monthly cycle | 3 attempts | Renders GST ITC tax invoice PDF via React-PDF and uploads to Cloudflare R2 |

---

## 5. Dynamic TOTP QR Attendance Flow
To eliminate database polling every 30 seconds while preventing QR screenshot fraud:
1. Each `store` has a high-entropy 256-bit `totp_secret` stored encrypted at rest.
2. The Employer Web UI fetches a short-lived signed seed and renders a QR payload containing `{ storeId, shiftId, totpCode, timestamp }` rotating every **30 seconds** (`otplib` step = 30s, window = ±1 step for clock skew).
3. At check-in, the Worker App submits `{ bookingId, qrPayload, lat, lng, isMockLocation, selfieKey }`.
4. Fastify validates: (a) `isMockLocation === false`, (b) PostGIS `ST_DWithin(store.location, workerPoint, store.geofence_radius_m)`, and (c) valid TOTP token.

---

## 6. Monorepo Package Architecture (Turborepo — `ADR-016`)
* `client/worker-mobile`: Expo SDK 58 (`58.1.1`) + Expo Router + NativeWind + TanStack Query.
* `client/employer-web`: Next.js 16.5 (`16.5.0`) + Tailwind CSS + shadcn/ui.
* `client/admin-web`: Next.js 16.5 (`16.5.0`) internal operations console.
* `server/api`: Fastify REST + Socket.io server (`Node.js 22 LTS`).
* `server/worker`: BullMQ background consumer processes.
* `server/mcp-server`: Model Context Protocol server for safe internal diagnostics.
* `packages/db`: Prisma schema, raw SQL PostGIS migrations, and `LedgerService`.
* `packages/validators`: Shared Zod schemas and TypeScript DTOs.
* `packages/config`: Shared ESLint, TypeScript, and Tailwind presets.
