# Rozora Verified API-to-Screen Mapping (`CP-03`)

**Status:** `APPROVAL_PENDING`  
**Source of Truth:** `server/api/src/routes/*.ts`

## 1. Shared Auth & Profile

| App | Role | Screen / Action | Method & Path                   | Auth / RBAC   | Status     |
| --- | ---- | --------------- | ------------------------------- | ------------- | ---------- |
| All | Any  | Request OTP     | `POST /api/v1/auth/otp/request` | Public        | `VERIFIED` |
| All | Any  | Verify OTP      | `POST /api/v1/auth/otp/verify`  | Public        | `VERIFIED` |
| All | Any  | Refresh Token   | `POST /api/v1/auth/refresh`     | Refresh Token | `VERIFIED` |
| All | Any  | Logout          | `POST /api/v1/auth/logout`      | Bearer JWT    | `VERIFIED` |
| All | Any  | Current User    | `GET /api/v1/me`                | Bearer JWT    | `VERIFIED` |

## 2. Employer Web (`apps/employer-web`)

| Screen / Action         | Method & Path                                                          | Auth / RBAC          | Status                |
| ----------------------- | ---------------------------------------------------------------------- | -------------------- | --------------------- |
| List Stores             | `GET /api/v1/employer/stores`                                          | `EMPLOYER`           | `VERIFIED`            |
| Create Store            | `POST /api/v1/employer/stores`                                         | `EMPLOYER`           | `VERIFIED`            |
| Update Store / Geofence | `PATCH /api/v1/employer/stores/:storeId`                               | `EMPLOYER`           | `VERIFIED`            |
| Live 30s QR Seed        | `GET /api/v1/employer/stores/:storeId/qr-seed`                         | `EMPLOYER`           | `VERIFIED`            |
| Wallet & Escrow Balance | `GET /api/v1/employer/wallet`                                          | `EMPLOYER`           | `VERIFIED`            |
| Wallet Top-Up           | `POST /api/v1/employer/wallet/topup`                                   | `EMPLOYER`           | `VERIFIED`            |
| Publish Shift           | `POST /api/v1/shifts`                                                  | `EMPLOYER`           | `VERIFIED`            |
| Edit / Cancel Shift     | `PATCH /api/v1/shifts/:shiftId`, `POST /api/v1/shifts/:shiftId/cancel` | `EMPLOYER`           | `VERIFIED`            |
| View Attendance Selfie  | `GET /api/v1/attendance/selfie-read-url`                               | `EMPLOYER`, `ADMIN`  | `VERIFIED`            |
| Open Dispute            | `POST /api/v1/bookings/:bookingId/dispute`                             | `EMPLOYER`, `WORKER` | `VERIFIED`            |
| Shift Roster List       | `GET /api/v1/shifts/:shiftId/roster`                                   | `EMPLOYER`           | `MISSING_BACKEND_API` |

## 3. Worker Mobile (`apps/worker-mobile`)

| Screen / Action        | Method & Path                                                | Auth / RBAC | Status                |
| ---------------------- | ------------------------------------------------------------ | ----------- | --------------------- |
| Submit KYC             | `POST /api/v1/kyc/submit`                                    | `WORKER`    | `VERIFIED`            |
| Discover Nearby Shifts | `GET /api/v1/shifts/nearby`                                  | `WORKER`    | `VERIFIED`            |
| Claim Shift            | `POST /api/v1/shifts/:shiftId/claim`                         | `WORKER`    | `VERIFIED`            |
| Selfie Upload URL      | `POST /api/v1/attendance/selfie-upload-url`                  | `WORKER`    | `VERIFIED`            |
| Check-In / Check-Out   | `POST /api/v1/bookings/:bookingId/check-in`, `.../check-out` | `WORKER`    | `VERIFIED`            |
| Withdraw Payout        | `POST /api/v1/worker/payouts/withdraw`                       | `WORKER`    | `VERIFIED`            |
| Booking History List   | `GET /api/v1/bookings`                                       | `WORKER`    | `MISSING_BACKEND_API` |
| Payout History List    | `GET /api/v1/worker/payouts`                                 | `WORKER`    | `MISSING_BACKEND_API` |
| Notifications Feed     | `GET /api/v1/notifications`                                  | `WORKER`    | `MISSING_BACKEND_API` |

## 4. Admin Web (`apps/admin-web`)

| Screen / Action            | Method & Path                                                | Auth / RBAC | Status                |
| -------------------------- | ------------------------------------------------------------ | ----------- | --------------------- |
| Pending KYC Queue          | `GET /api/v1/admin/kyc/pending`                              | `ADMIN`     | `VERIFIED`            |
| Review KYC                 | `POST /api/v1/admin/kyc/:userId/review`                      | `ADMIN`     | `VERIFIED`            |
| Resolve Dispute            | `POST /api/v1/admin/disputes/:disputeId/resolve`             | `ADMIN`     | `VERIFIED`            |
| List Disputes / Audit Logs | `GET /api/v1/admin/disputes`, `GET /api/v1/admin/audit-logs` | `ADMIN`     | `MISSING_BACKEND_API` |
