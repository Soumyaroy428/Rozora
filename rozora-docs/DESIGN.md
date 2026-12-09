# UI/UX & Design System Specification — Rozora

## 1. Core UX Philosophy: "3-Tap Floor Speed"
Rozora is used in high-stress, real-world environments: noisy restaurant kitchens, crowded college metros, and dim quick-commerce warehouses.
* **3-Tap Rule:** Every critical workflow—claiming a shift, scanning check-in QR, or approving check-out—must execute in **3 taps or fewer**.
* **Ergonomic Touch Targets:** Minimum **48×48 dp** interactive buttons with generous vertical spacing to prevent accidental taps on wet or hurried screens.
* **Zero-Jank Low-Bandwidth Performance:** Active shift cards, Micro-SOP instructions, and store directions are cached locally in `react-native-mmkv` so workers inside concrete malls or basement kitchens with weak 4G never hit blank loading spinners.

---

## 2. Visual Identity & Design Tokens

### Color System
| Token | Hex | Semantic Usage |
| :--- | :--- | :--- |
| `--color-brand-primary` | `#4F46E5` (Indigo 600) | Primary CTAs (`Claim Shift`), active tabs, brand accents |
| `--color-brand-dark` | `#312E81` (Indigo 900) | Employer dashboard navigation, high-contrast headers |
| `--color-money-success` | `#10B981` (Emerald 500) | Instant UPI payout confirmations, verified KYC badges, escrow funded |
| `--color-urgency-amber` | `#F59E0B` (Amber 500) | Standby surge bonuses (`+₹50`), closing-soon shift timers |
| `--color-danger-red` | `#EF4444` (Red 500) | No-show warnings, geofence out-of-range alerts, mid-shift flags |
| `--color-surface-bg` | `#F8FAFC` (Slate 50) | Clean mobile/web canvas background |
| `--color-text-primary` | `#0F172A` (Slate 900) | High-legibility primary copy (WCAG AAA contrast) |

### Typography
* **Headings & Brand Display:** `Plus Jakarta Sans` (SemiBold / Bold)
* **Body & Controls:** `Inter` (Regular / Medium / SemiBold)
* **Financial & Countdown Numerals:** `font-variant-numeric: tabular-nums` enforced on all rupee amounts (`₹400.00`), distance badges (`1.4 km`), and 30-second QR rotation timers so numbers never shift horizontally during live updates.

---

## 3. Worker Mobile App Screens (React Native / Expo)

1. **Onboarding & KYC Flow:**
   * Phone OTP screen with auto-read SMS autofill.
   * 3-step verification progress bar: *1. Aadhaar DigiLocker → 2. PAN Check → 3. UPI Penny-Drop (`₹1` instant test credit)*.
   * Optional weekly College Timetable Grid (tap busy class blocks once to auto-filter conflicting shifts).
2. **Nearby Shift Feed (Home):**
   * Sticky top filter bar: `All Nearby`, `Tonight`, `Weekend`, `Standby Surge (+₹50)`, `Buddy Shifts`.
   * High-contrast Shift Cards displaying: **Store Name & Area**, **Total Payout (`₹400`)** in large Emerald numerals, **Hourly Rate (`₹100/hr`)**, **Time Window**, **Distance (`1.2 km`)**, and **Trust Tier Badge**.
3. **Shift Detail & Micro-SOP Sheet:**
   * Slide-up bottom sheet with **3-Point Micro-SOP Card** (*Dress code*, *Gate entry*, *Manager contact*), Google/Ola Maps deep-link button, and full-width **"Swipe / Tap to Claim Shift"** button.
4. **Live Geofenced Check-In & Check-Out Screen:**
   * Live distance radar pill (`42m from store — Inside Geofence ✅` or `310m away — Move closer to unlock`).
   * Split camera screen: captures live selfie + scans the store manager's 30-second rotating QR code in a single continuous flow.
5. **Instant UPI Receipt & Shareable Earning Card:**
   * Confetti micro-animation + bank **UTR Reference Number** + 1-tap **"Share Earning Card to WhatsApp Status"** generating a clean branded graphic (*"Earned ₹400 in 4 hrs on Rozora"*).

---

## 4. Employer Web Dashboard Screens (Next.js + Tailwind)

1. **Counter Floor Home (Mobile-First Responsive):**
   * Top bar: **Prepaid Wallet Balance (`₹4,250.00`)** + `+ Top Up` button.
   * Primary CTA: **`+ Post New Shift`** and **`1-Tap Repeat Last Shift`**.
   * Active Shift Roster showing booked students, live arrival status, and check-in selfies.
2. **Full-Screen Live Counter QR Mode:**
   * High-contrast QR code centered on screen with an animated 30-second circular progress ring, Store ID, and current IST clock—designed to stay open on a counter phone or POS tablet.
3. **Shift Completion & Pro-Rata Drawer:**
   * One-tap **"Approve Full Shift (₹400)"** button, plus an expandable **"Flag / Pro-Rata Adjustment"** slider in case a worker departed early.
4. **Favorites & GST Invoices Tab:**
   * Roster of past workers with 1-tap **"Direct Invite (10% Fee)"** and monthly downloadable GST ITC tax invoices.

---

## 5. Admin Operations Console Screens
* **Live City War-Room Map:** Color-coded pins for active shifts (Green = Checked In, Amber = <15 mins to start & unverified, Red = Standby Triggered).
* **Double-Entry Ledger Explorer:** Searchable transaction ledger showing balanced debits/credits per shift and payout.
* **Fraud & KYC Escalation Queue:** Side-by-side comparison of KYC selfie vs. live check-in selfie and mock-GPS telemetry flags.
