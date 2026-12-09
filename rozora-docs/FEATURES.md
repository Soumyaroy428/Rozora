# Complete Product Feature Matrix — Rozora

## 1. Rozora Worker App (Mobile — Students & Part-Timers)

### Identity, Trust & Compliance
* **60-Second Phone OTP Signup:** Instant passwordless login with SMS auto-read.
* **Automated KYC & UPI Verification:** DigiLocker/Aadhaar OKYC, PAN check, and automated UPI VPA penny-drop validation (`₹1` test transfer) so payouts never bounce.
* **e-Shram UAN Linking:** Optional 1-tap e-Shram Universal Account Number capture and annual engagement-day counter aligned with India's Social Security (Central) Rules, 2026.
* **Reliability Score & Skill Badges:** Dynamic 5.0 rating plus verified badges (*Barista*, *POS Billing*, *Warehouse Packer*, *Event Usher*) earned from manager sign-offs.

### Smart Shift Discovery & Booking
* **Hyperlocal PostGIS Radius Feed:** List and map view showing open shifts within 2–5 km, sorted by distance, hourly wage, or start time.
* **College Timetable Sync:** Students mark recurring lecture blocks once; the feed automatically hides conflicting shifts and surfaces evening (6 PM–10 PM) and weekend slots.
* **Zero-Interview 1-Tap Claim:** Instant slot reservation backed by Redis atomic locks—no resumes, phone calls, or waiting.
* **Role-Based Trust Gating:** New workers (0–2 shifts) access low-risk roles (dishwashing, shelf stocking, packaging); high-trust roles (cash counter, store closing) unlock after **10+ completed shifts at a 4.8+ rating**.
* **"Buddy Shift" Pairing:** Allows two verified friends from the same college to claim adjacent slots at the same store or event together.
* **Paid Standby Bench:** Workers within 2 km of a busy hub can join a standby queue for peak shifts and earn a **+₹50 surge bonus** if dispatched to backfill a last-minute cancellation.

### Attendance & Instant UPI Earnings
* **3-Point Micro-SOP Card:** Displays essential arrival instructions immediately after booking (*Dress code*, *Back-gate entrance*, *Reporting manager name*).
* **100m Geofence + 30s Rotating QR + Live Selfie:** Unlocks check-in strictly inside the store's 100m PostGIS perimeter.
* **Instant 24/7 UPI Settlement:** Triggers automated UPI transfer the moment the manager approves check-out, displaying the bank UTR number.
* **Shareable "Chai-Break" Earning Card:** One-tap WhatsApp Status / Instagram Story receipt card (*"Earned ₹400 in 4 hrs on Rozora"*) for zero-CAC campus virality.

---

## 2. Rozora Employer Web Dashboard (Store Managers)

### Store Setup & Prepaid Wallet
* **Multi-Outlet Management:** Manage single cafes or multi-branch chains with GSTIN profiles, exact pin-drop coordinates, and custom geofence radiuses.
* **Prepaid B2B Wallet:** Instant top-ups via NEFT, RTGS, or UPI virtual accounts with automatic escrow holds when shifts are published.
* **Automated GST Input Tax Credit (ITC) Invoices:** Monthly downloadable GST-compliant tax invoices issued strictly on Rozora's platform fee.

### Fast Shift Posting & Floor Control
* **30-Second Shift Builder & 1-Tap Clone:** Pre-filled role templates plus a **"Repeat Last Saturday's Shift"** button.
* **WhatsApp Bot Shift Posting:** Managers text a verified WhatsApp number (*"Need 2 packers tonight 7–11 PM @ ₹100/hr"*) to parse, fund, and publish a shift automatically.
* **Full-Screen Live Counter QR:** 30-second rotating TOTP QR code rendered on any counter phone, tablet, or POS browser.
* **Real-Time Arrival Selfie Alert:** Instant Socket.io alert showing the worker's live check-in selfie so managers verify identity immediately.

### Retention & Dispute Controls
* **"Re-Book Favorite" with Tiered Fee Drop:** Managers bookmark top workers and send direct invites—automatically dropping platform commission from **15% to 10%** on repeat bookings to eliminate off-app poaching.
* **Mid-Shift Flag & Pro-Rata Slider:** Pauses automatic payout and calculates pro-rated wages if a worker leaves early or abandons a station.

---

## 3. Rozora Admin & Compliance Console (Internal Operations)
* **Live Shift War-Room Map:** Real-time city view highlighting unverified check-ins 15 minutes before start time and active standby dispatches.
* **Double-Entry Ledger Auditor:** Immutable ledger view verifying zero-sum integrity across `EMPLOYER_WALLET`, `ESCROW_HOLD`, `WORKER_PAYABLE`, `PLATFORM_REVENUE`, and `GST_PAYABLE`.
* **Idempotent Payout & UTR Monitor:** Tracks Cashfree/RazorpayX transfer statuses, webhook retries, and manual reconciliations.
* **Anti-Fraud & Dispute Desk:** Flags mock-GPS attempts, mismatched selfies, and repeat no-shows with 1-click progressive bans.

---

## 4. MVP vs. V2 Rollout Matrix

| Surface | Week 1–4 MVP (Launch Core) | Month 2–3 V2 (Scale & Retention Moat) |
| :--- | :--- | :--- |
| **Worker App** | Phone OTP, Aadhaar/PAN/UPI KYC, 5 km PostGIS feed, 1-tap claim, 100m GPS + TOTP QR + selfie check-in, instant UPI payout | College timetable sync, Paid Standby Bench, Buddy Shift pairing, Role-based trust gating, Shareable earning cards |
| **Employer Web** | Store pin-drop setup, prepaid wallet, shift builder + 1-tap clone, live rotating QR screen, GST PDF invoice | Favorite Worker 10% commission tier, WhatsApp bot shift posting, Mid-shift pro-rata dispute slider |
| **Admin Console** | KYC review queue, double-entry ledger viewer, idempotent payout monitor, manual dispute resolution | Automated mock-GPS fraud alerts, e-Shram engagement reporting API, per-shift micro-insurance integration |
