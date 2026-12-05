# Rozora Frontend Requirements Traceability (`CP-04`)

**Status:** `APPROVAL_PENDING`  
**Date:** 2026-12-04

| Req ID        | Requirement                              | App             | Screen / Flow          | Backend API                                                | Status                        |
| ------------- | ---------------------------------------- | --------------- | ---------------------- | ---------------------------------------------------------- | ----------------------------- |
| `REQ-AUTH-01` | OTP Login & Session Refresh              | All 3           | Login / OTP Verify     | `POST /api/v1/auth/otp/request`, `verify`, `refresh`       | `READY`                       |
| `REQ-EMP-01`  | Store Registration & Geofence            | `employer-web`  | Stores & QR            | `GET/POST /api/v1/employer/stores`, `PATCH .../stores/:id` | `READY`                       |
| `REQ-EMP-02`  | Live 30s Rotating QR                     | `employer-web`  | Stores & QR            | `GET /api/v1/employer/stores/:id/qr-seed`                  | `READY`                       |
| `REQ-EMP-03`  | Wallet Balance & Top-Up                  | `employer-web`  | Wallet & Overview      | `GET /api/v1/employer/wallet`, `POST .../topup`            | `READY`                       |
| `REQ-EMP-04`  | Publish / Edit / Cancel Shift            | `employer-web`  | Create Job Post        | `POST /api/v1/shifts`, `PATCH/POST .../cancel`             | `READY`                       |
| `REQ-EMP-05`  | View Shift Roster                        | `employer-web`  | Active Shifts & Roster | `GET /api/v1/shifts/:shiftId/roster`                       | `BLOCKED` (missing list API)  |
| `REQ-WRK-01`  | KYC Submission                           | `worker-mobile` | Verification           | `POST /api/v1/kyc/submit`                                  | `READY`                       |
| `REQ-WRK-02`  | Nearby Shift Discovery & Claim           | `worker-mobile` | Discover / Claim       | `GET /api/v1/shifts/nearby`, `POST .../claim`              | `READY`                       |
| `REQ-WRK-03`  | QR + GPS + Selfie Check-In/Out           | `worker-mobile` | Attendance             | `POST .../selfie-upload-url`, `check-in`, `check-out`      | `READY`                       |
| `REQ-WRK-04`  | Booking History, Payouts & Notifications | `worker-mobile` | Bookings / Earnings    | `GET /bookings`, `worker/payouts`, `notifications`         | `BLOCKED` (missing list APIs) |
| `REQ-ADM-01`  | Pending KYC Review                       | `admin-web`     | KYC Queue              | `GET /api/v1/admin/kyc/pending`, `POST .../review`         | `READY`                       |
| `REQ-ADM-02`  | Dispute Resolution & Audit Logs          | `admin-web`     | Disputes / Audit       | `POST .../resolve` (`GET` list APIs missing)               | `OPEN` (list APIs missing)    |
