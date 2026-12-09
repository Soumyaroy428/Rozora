# Product Requirements Document (PRD) — Rozora

## 1. Product Overview & Vision
**Rozora** is an India-first, hyperlocal "gap-time" (spot-work) marketplace that connects quick-service restaurants (QSRs), cafes, cloud kitchens, retail outlets, and quick-commerce dark stores needing urgent 4-to-6-hour staffing with verified college students and part-time workers—with **zero resumes, zero interviews, and instant 24/7 UPI payouts** upon shift completion.

### Core Value Proposition
* **For Businesses (B2B Demand):** Fill sudden staff absences or weekend peak rushes in under 60 minutes with KYC-verified local workers, zero upfront listing fees, automated GST Input Tax Credit (ITC) invoicing, and verified attendance.
* **For Workers (B2C Supply):** Monetize free hours between college classes or on weekends near campus without owning a two-wheeler, earning ₹400–₹660 per shift settled directly to UPI seconds after check-out.

---

## 2. Launch Scope & Hyperlocal Strategy
Rather than launching city-wide with thin liquidity, Rozora follows a strict **single-cluster density playbook**:
* **Phase 1 Launch Hubs (Kolkata, India):** Salt Lake Sector V, New Town (Action Area I & II), and Park Street.
* **Radius Constraint:** Default worker discovery radius capped at **2–5 km** so total commute time stays under 20–30 minutes for a 4-hour shift.
* **Target Verticals:**
  1. QSRs, Cafes & Cloud Kitchens (dishwashing, prep, packaging, counter support).
  2. Quick-Commerce & E-Commerce Dark Stores (picking, sorting, festival/weekend surge).
  3. Mall Retail & Events (stock-counting, ushers, brand promoters).

---

## 3. User Personas

### Persona A: Student / Part-Time Worker (Supply)
* **Demographics:** College student (18–25 years old) studying near Salt Lake / New Town / Central Kolkata.
* **Constraints:** Cannot commit to fixed 8-hour daily jobs; does not own a bike/scooter; has class schedules that vary by day.
* **Motivations:** Immediate pocket money via UPI, flexible shift selection, working alongside college friends ("Buddy Shifts"), and verifiable work credentials.

### Persona B: Store / Kitchen Manager (Demand)
* **Demographics:** QSR shift lead, cloud-kitchen operator, or dark-store supervisor managing 10–30 frontline staff.
* **Pain Points:** 20%–30% weekend absenteeism; local labor contractors are unreliable or demand multi-day minimums; no time to screen resumes or make phone calls during rush hours.
* **Motivations:** 30-second shift posting, guaranteed replacement if a worker ghosts, and clean monthly GST tax invoices.

### Persona C: Rozora Operations & Compliance Admin (Internal)
* **Role:** Monitors live shift fulfillment, reviews KYC/selfie escalations, audits double-entry wallet ledgers, and resolves mid-shift disputes.

---

## 4. Unit Economics Benchmark (Per 4-Hour QSR Shift)
* **Worker Wage (₹100/hr × 4 hrs):** ₹400.00 (100% transferred to worker via UPI)
* **Platform Commission (15% standard / 10% repeat favorite):** ₹60.00 (Gross Revenue)
* **GST on Platform Fee (18% of ₹60, paid by business):** ₹10.80 (Total wallet deduction: ₹470.80)
* **Direct Variable Costs:**
  * Instant UPI Payout API Fee (Cashfree/RazorpayX + GST): ₹4.72
  * Amortized KYC & WhatsApp Notifications: ₹3.28
  * Standby Replacement Reserve: ₹5.00
* **Net Contribution Margin:** **₹47.00 per 4-hour shift** (~78.3% gross margin on platform fee; rises to **₹118.00** on 6-hour enterprise/dark-store shifts at 20% commission).

---

## 5. North Star Metrics & Success KPIs

| Metric | Target (Month 1–2 Pilot) | Measurement Definition |
| :--- | :--- | :--- |
| **Shift Fill Rate** | ≥ 85% | % of posted shifts claimed at least 60 minutes prior to start time |
| **No-Show Rate** | ≤ 5% | % of confirmed bookings where worker fails to check in (after standby backfill) |
| **UPI Settlement Latency** | < 60 seconds | Time from manager check-out approval to bank UTR confirmation |
| **Store 30-Day Retention** | ≥ 60% | % of onboarded stores posting at least 2 shifts in the following 30 days |
| **Worker Repeat Rate** | ≥ 50% | % of active workers completing ≥ 3 shifts per month |

---

## 6. Functional Requirements Summary
1. **Onboarding & KYC:** 60-second phone OTP login, DigiLocker/Aadhaar OKYC, PAN verification, UPI VPA penny-drop validation, and optional e-Shram UAN registration.
2. **Shift Publishing & Discovery:** Prepaid B2B wallet with instant escrow hold, 1-tap "Clone Shift", PostGIS radius feed, and college timetable conflict filtering.
3. **Atomic Slot Claiming:** First-come, first-served booking protected by Redis distributed locks and PostgreSQL row locking.
4. **Verified Attendance:** 100m PostGIS geofence validation + 30-second rotating TOTP QR scan + live check-in selfie.
5. **Reliability & Anti-Disintermediation:** Paid Standby Bench auto-backfill, progressive 7-day/30-day no-show bans, Role-Based Trust Gating, and 10% repeat-favorite commission tier.
6. **Instant Settlement & Invoicing:** Double-entry paise ledger, idempotent UPI payouts, and automated monthly GST ITC PDF invoices.

---

## 7. Non-Functional Requirements
* **Latency:** API p95 response time < 150 ms from Mumbai (`ap-south-1`).
* **Financial Integrity:** Zero floating-point arithmetic; 100% immutable double-entry accounting where transaction entries strictly sum to `0`.
* **Availability:** 99.9% uptime during peak shift windows (11:00–14:30 and 18:00–23:30 IST).
* **Regulatory Compliance:** Structured as a B2B2C marketplace aggregator (GST levied strictly on platform commission) with engagement-day tracking aligned with India's Social Security (Central) Rules, 2026 and DPDP Act consent workflows.
