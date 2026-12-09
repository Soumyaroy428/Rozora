# Authentication, RBAC & Anti-Fraud Security — Rozora

## 1. Authentication & Session Lifecycle
* **Passwordless Phone OTP:** Users authenticate via 6-digit SMS OTP delivered through MSG91 DLT-registered templates. OTP hashes are stored in Redis with a 5-minute TTL and a maximum of **3 verification attempts** before invalidation.
* **Asymmetric JWT Access Tokens:** Verified logins issue a **15-minute RS256-signed JWT** (`sub`, `role`, `kycStatus`, `jti`). Downstream services validate signatures locally using the public key without database lookups.
* **Rotating Refresh Tokens with Family Detection:**
  * Refresh tokens are valid for 30 days and stored in `expo-secure-store` (mobile) or `HttpOnly; Secure; SameSite=Strict` cookies (web).
  * Every `/auth/refresh` call rotates the refresh token and invalidates its predecessor in Redis. If a previously used refresh token is replayed, the entire token family is immediately revoked to neutralize session hijacking.

---

## 2. Role-Based Access Control (RBAC) & Tenant Isolation
Fastify pre-handler hooks enforce both role permissions and strict resource ownership:

| Role | Permitted Scopes | Tenant Isolation Rule |
| :--- | :--- | :--- |
| `WORKER` | Browse shifts, claim slots, submit attendance, view personal payouts | Can only read/mutate `shift_bookings` and `payouts` where `worker_id === req.user.id` |
| `EMPLOYER` | Manage stores, top up wallet, post shifts, approve check-outs | Can only access `stores`, `shifts`, and `ledger_accounts` owned by `employer_id === req.user.id` |
| `ADMIN` | View war-room, audit ledger, resolve disputes, manage KYC | Requires MFA + IP allowlist / Cloudflare Zero Trust access |

---

## 3. Attendance & Financial Anti-Fraud Controls

### A. GPS Spoofing & Geofence Hardening
* The Expo app inspects `LocationObject.mocked` (Android `isFromMockProvider`) and horizontal `accuracy`.
* Fastify rejects check-ins if `isMockLocation === true` or `accuracyMeters > 50`.
* Server-side PostGIS `ST_DWithin` verifies the worker is physically inside `stores.geofence_radius_m` (default `100m`).

### B. 30-Second Rotating TOTP QR (`otplib`)
* Prevents workers from photographing a static QR code and checking in from home.
* Store tablets generate a dynamic QR containing an HMAC-SHA256 TOTP code (`step = 30s`) derived from `stores.totp_secret`.
* Server validation accepts only the current 30-second window (plus a 1-step grace window for minor clock drift) and binds the token to the specific `shiftId`.

### C. Live Selfie Identity Verification
* At check-in, the app captures a live front-camera photo (gallery uploads disabled) and uploads it directly to a private **Cloudflare R2** bucket via a short-lived presigned `PUT` URL.
* The selfie immediately renders on the store manager's counter dashboard via Socket.io for visual confirmation.

### D. Edge Rate Limiting & Bot Defense
* **Cloudflare WAF** sits in front of `api.rozora.in`, enforcing bot challenges on `/shifts/:id/claim` to block automated shift-sniping scripts.
* **Redis Sliding-Window Rate Limiter** caps `/auth/otp/send` to **3 requests / 10 minutes** per phone number and **10 requests / hour** per IP to prevent SMS-pumping attacks.

---

## 4. Data Privacy & DPDP Act Compliance
* **Minimal PII Storage:** Raw Aadhaar numbers are never persisted. Only Setu/Cashfree verification reference IDs and a salted SHA-256 hash (`aadhaar_ref_hash`) are stored to prevent duplicate accounts.
* **Encryption:** TLS 1.3 in transit; AES-256 encryption at rest on PostgreSQL volumes, Redis snapshots, and Cloudflare R2 objects.
