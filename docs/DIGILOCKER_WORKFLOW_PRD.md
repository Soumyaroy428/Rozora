# Rozora DigiLocker Workflow — Product Requirements Document (PRD)

> **Checkpoint:** DL-02 | **Status:** Draft grounded in DL-01 audit

## 1. Problem & Goal

Workers registering on Rozora need a fast, trustworthy, user-controlled way to share identity and qualification details without entering everything manually—while always keeping manual entry available as a fallback.

## 2. Users

- **Student Workers:** May share Identity + Student ID / Education documents.
- **General Workers:** May share Identity + optional Address / Education documents.
- **Admins / Reviewers:** Review flagged mismatches, `PENDING` student IDs, and rejected/resubmitted verifications.

## 3. Core Principles

1. **User Control:** Workers explicitly choose which categories to request and can cancel before consent.
2. **Authentic Consent:** Rozora's explanation screen is **never** presented as the official DigiLocker consent screen. Official auth and consent happen exclusively on DigiLocker/MeriPehchaan.
3. **No Fake Success:** Never invent documents, hardcode credentials, or mark identity verification `VERIFIED` merely because documents were retrieved.
4. **Manual Fallback Always Available:** If DigiLocker is unconfigured, down, cancelled, or missing documents, workers can complete details manually.
5. **Decoupled Eligibility:** Profile completion, identity verification, induction, and payout setup (PAN/UPI) are tracked as separate statuses.

## 4. End-to-End Flow (Steps 01–12)

1. **STEP 01 — Registration:** Mobile/email OTP login/signup + explicit terms & privacy notice acceptance.
2. **STEP 02 — Method Selection:** Prominent **Continue with DigiLocker** vs **Enter Details Manually**.
3. **STEP 03 — Explanation Screen:** **Connect your DigiLocker — Choose what you want to share** (`IDENTITY`, `ADDRESS`, `EDUCATION`, `STUDENT`) + control panel + `Continue to DigiLocker` / `Cancel`.
4. **STEP 04–05 — Official Connection & Sign-In:** Backend creates OAuth2 + PKCE session; opens official DigiLocker UI in system browser.
5. **STEP 06–07 — Document Selection & Consent:** Real available documents and consent handled through official DigiLocker integration.
6. **STEP 08–09 — Callback & Retrieval:** Backend validates callback/state, exchanges code, fetches only authorised docs, handles full/partial/empty/denied/expired/failed/duplicate outcomes.
7. **STEP 10–11 — Review & Correction:** Worker reviews actual imported fields & per-document statuses, edits profile fields, flags mismatches (original issued snapshot preserved), or switches to manual fallback.
8. **STEP 12 — Final Confirmation & Status:** **Are these details correct?** → Submit → `VERIFICATION_PENDING` / `UNDER_REVIEW` / `VERIFIED` / `REJECTED` / `ADDITIONAL_INFO_REQUIRED`, with rejection reasons and resubmission.

## 5. Non-Goals

- Storing DigiLocker passwords or OTPs.
- Building a custom DigiLocker login/consent mimic inside React Native.
- Blocking manual registration when DigiLocker credentials are unavailable.
