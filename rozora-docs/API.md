# API, WebSocket & Webhook Specification — Rozora

## 1. Global API Conventions
* **Base URL:** `https://api.rozora.in/api/v1`
* **Content-Type:** `application/json; charset=utf-8`
* **Authentication:** `Authorization: Bearer <RS256_JWT>`
* **Idempotency:** All financial and booking mutation endpoints (`POST /wallet/topup`, `POST /shifts`, `POST /shifts/:id/claim`, `POST /bookings/:id/check-out/approve`) require an `Idempotency-Key` header (UUIDv4).
* **Standard Response Envelope:**
```json
{
  "success": true,
  "data": { },
  "error": null,
  "requestId": "req_01J9X8K2M4N6P8Q0R2S4"
}
```

---

## 2. Authentication & KYC Endpoints

### `POST /auth/otp/send`
Dispatches a DLT-compliant 6-digit SMS OTP via MSG91 (rate-limited to 3 requests per 10 minutes per phone/IP).
* **Request:** `{ "phone": "+919876543210", "role": "WORKER" }`
* **Response (`200`):** `{ "otpSent": true, "retryAfterSeconds": 30 }`

### `POST /auth/otp/verify`
Verifies OTP and returns a 15-minute access token + 30-day rotating refresh token.
* **Request:** `{ "phone": "+919876543210", "otp": "482910" }`
* **Response (`200`):**
```json
{
  "accessToken": "eyJhbGciOiJSUzI1NiIs...",
  "refreshToken": "rt_9f8e7d6c5b4a...",
  "user": {
    "id": "usr_123",
    "role": "WORKER",
    "kycStatus": "VERIFIED"
  }
}
```

### `POST /kyc/upi/penny-drop`
Validates worker UPI VPA via Cashfree/Setu and matches beneficiary name against verified Aadhaar/PAN name.
* **Request:** `{ "upiVpa": "soumya@okicici" }`
* **Response (`200`):** `{ "verified": true, "registeredName": "SOUMYA ROY", "nameMatchScore": 100 }`

---

## 3. Shift Discovery & Atomic Claiming

### `GET /shifts/nearby`
Returns open shifts within radius, excluding shifts overlapping the student's saved college timetable.
* **Query Params:** `lat=22.5726&lng=88.4339&radiusKm=5&excludeClassConflicts=true`
* **Response (`200`):**
```json
{
  "shifts": [
    {
      "id": "shf_901",
      "storeName": "Brew & Bite Cafe — Sector V",
      "title": "Evening Packaging & Counter Support",
      "startTime": "2026-12-04T12:30:00Z",
      "endTime": "2026-12-04T16:30:00Z",
      "totalWagePaise": 40000,
      "hourlyWagePaise": 10000,
      "distanceMeters": 840,
      "slotsRemaining": 1,
      "microSop": ["Black T-shirt & closed shoes", "Enter via Service Gate B", "Report to Manager Rohit"]
    }
  ]
}
```

### `POST /shifts/:shiftId/claim`
Atomically reserves 1 shift slot using Redis mutex + PostgreSQL `FOR UPDATE`.
* **Headers:** `Idempotency-Key: <uuid>`
* **Responses:**
  * `201 Created`: Booking confirmed (`{ "bookingId": "bkg_551", "status": "CONFIRMED" }`).
  * `409 Conflict`: `SHIFT_FULL` or `OVERLAPPING_BOOKING`.
  * `403 Forbidden`: `KYC_INCOMPLETE` or `TRUST_TIER_LOCKED`.

---

## 4. Attendance & Instant UPI Settlement

### `POST /bookings/:bookingId/check-in`
Validates 100m PostGIS geofence, non-mocked GPS, live R2 selfie, and 30-second rotating TOTP QR code.
* **Request:**
```json
{
  "qrToken": "839201",
  "lat": 22.5728,
  "lng": 88.4341,
  "accuracyMeters": 14.5,
  "isMockLocation": false,
  "selfieObjectKey": "selfies/2026/12/04/bkg_551_in.jpg"
}
```
* **Responses:**
  * `200 OK`: `{ "status": "CHECKED_IN", "distanceMeters": 28.4, "checkedInAt": "2026-12-04T12:28:10Z" }`
  * `422 Unprocessable Entity`: `OUTSIDE_GEOFENCE` (includes `distanceMeters`) or `EXPIRED_QR_TOKEN`.

### `POST /bookings/:bookingId/check-out/approve`
Called by the Employer Web Dashboard after scanning/confirming shift completion. Releases escrow in the double-entry ledger and enqueues an instant UPI payout job.
* **Headers:** `Idempotency-Key: <uuid>`
* **Request:** `{ "approvedWagePaise": 40000, "rating": 5, "markAsFavorite": true }`
* **Response (`200`):**
```json
{
  "bookingStatus": "COMPLETED",
  "payout": {
    "payoutId": "pay_778",
    "status": "PROCESSING",
    "amountPaise": 40000,
    "upiVpa": "soumya@okicici"
  }
}
```

---

## 5. Real-Time Socket.io Events

| Event Name | Room | Direction | Payload |
| :--- | :--- | :--- | :--- |
| `shift:created` | `hub:{hubSlug}` | Server → Worker | `{ shiftId, title, totalWagePaise, startTime }` |
| `shift:slot_updated` | `hub:{hubSlug}` | Server → Worker | `{ shiftId, slotsRemaining, status }` |
| `booking:worker_arrived` | `store:{storeId}` | Server → Employer | `{ bookingId, workerName, selfieSignedUrl, distanceMeters }` |
| `payout:settled` | `user:{workerId}` | Server → Worker | `{ bookingId, amountPaise, utrNumber, settledAt }` |

---

## 6. Payment Gateway Webhooks
* `POST /webhooks/cashfree/payout`: Verifies `x-webhook-signature` (HMAC-SHA256) and transitions `payouts.status` to `SUCCESS` (recording `utr_number` and committing `WORKER_PAYABLE → BANK_SETTLEMENT`) or `FAILED` (triggering BullMQ retry / admin alert).
* `POST /webhooks/razorpay/payin`: Verifies `X-Razorpay-Signature` and credits `EMPLOYER_WALLET` upon B2B NEFT/UPI virtual account settlement.
