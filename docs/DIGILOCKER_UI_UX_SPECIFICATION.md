# Rozora DigiLocker UI/UX Specification

> **Checkpoint:** DL-02 | Reference screenshot: `Share documents with Rozora` (used as design inspiration only, never represented as official DigiLocker consent UI)

## 1. Visual Tokens

Reuse existing Rozora tokens (`apps/worker-mobile/src/theme.ts`) where defined; fallback accent tokens for DigiLocker screens:

- Primary: `#4F46E5` | Dark: `#312E81`
- Success: `#10B981` | Warning: `#F59E0B` | Danger: `#EF4444`
- Background: `#F8FAFC` | Text: `#0F172A`
- Minimum touch target: `48dp` (`MOBILE_TOUCH_TARGET_DP`), responsive down to `320px`.

## 2. Clear Visual Separation (3 Distinct Stages)

1. **Rozora Preparation Screen** — Branded Rozora header (`Connect your DigiLocker` / `Choose what you want to share`), document category cards with selection toggles, info panel (`Your control over your information`), primary `Continue to DigiLocker`, secondary `Cancel`. Explicitly notes that official consent occurs on DigiLocker.
2. **Official DigiLocker Interface** — Opens in the **system browser** (`expo-linking` / `WebBrowser`), clearly outside Rozora. Never mimics DigiLocker login or OTP screens inside the app.
3. **Rozora Review & Confirmation Screen** — **Review imported details** showing retrieved fields, per-document status chips (`Received`, `Verification Pending`, `Verified`, `Rejected`, `Additional Information Required`), inline edit + mismatch note, manual fallback, and final **Are these details correct?** confirmation.

## 3. Screen States & Copy

- **Loading sequence:**
  1. `Connecting securely to DigiLocker...`
  2. `Retrieving your authorised documents...`
  3. `Preparing your profile information...`
- **Outcome states:** Full retrieval, partial retrieval (with missing-doc badges), no documents available, consent denied, cancelled, expired, retrieval failed, invalid response, network error, duplicate attempt — each with clear plain-language copy, `Retry`, and `Enter Manually` fallback.
- **Accessibility:** `accessibilityRole`, `accessibilityLabel`, and `accessibilityState` on all checkboxes, buttons, and status badges.
