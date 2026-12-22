# ROZORA — COMPLETE DIGILOCKER INTEGRATION WORKFLOW

> **Status:** Active Specification — Checkpoint **DL-01** in review (awaiting approval before DL-02).
> **UI Reference Screenshot:** Provided in session (`Share documents with Rozora` — identity, student, education, address document checkboxes, info panel, `Allow and continue`, `Cancel`). _Reference only — never represented as the official DigiLocker consent interface._

---

## 1. Objective

Implement the complete DigiLocker-based personal information and document verification workflow inside the existing **Rozora Worker Application** (`apps/worker-mobile`, `server/api`, `packages/db`, `packages/validators`).

Give workers an easy, familiar and secure experience for connecting their DigiLocker account, selecting documents, granting consent, retrieving information, reviewing their details and submitting their profile for verification.

This must be a real functional implementation, not just a UI prototype.

---

## 2. Documentation Deliverables (DL-02+)

- `docs/DIGILOCKER_WORKFLOW_PRD.md`
- `docs/DIGILOCKER_INTEGRATION_ARCHITECTURE.md`
- `docs/DIGILOCKER_API_MAPPING.md`
- `docs/DIGILOCKER_DATABASE_DESIGN.md`
- `docs/DIGILOCKER_SECURITY_PRIVACY.md`
- `docs/DIGILOCKER_UI_UX_SPECIFICATION.md`
- `docs/DIGILOCKER_TESTING_STRATEGY.md`
- `docs/DIGILOCKER_IMPLEMENTATION_PROGRESS.md`

---

## 3. Complete Worker Experience

### STEP 01 — Open Rozora Registration

- Worker enters mobile number (or email).
- Worker receives OTP and verifies OTP.
- Worker creates an account and accepts applicable terms and privacy notice.
- After successful registration, navigate to the personal information screen.

### STEP 02 — Choose Personal Information Method

- **Option A: Continue with DigiLocker** — Explain benefits, authorised-only access, worker control, and Continue button.
- **Option B: Enter Details Manually** — Full name, DOB, address, other necessary personal details, and supporting document upload where required.
- Manual entry remains available even if DigiLocker is unavailable.

### STEP 03 — Rozora Explains the Requested Information

- Title: **Connect your DigiLocker**
- Subtitle: Secure document sharing.
- Main heading: **Choose what you want to share**
- Description: Rozora needs certain documents to establish your identity and understand your qualifications.
- Document categories:
  1. **Identity Document** — Verify identity and age (required for applicable identity verification).
  2. **Address Document** — Confirm address when required (optional unless needed).
  3. **Education Certificate** — Verify education and qualifications (optional depending on profile/gig eligibility).
  4. **Student Document** — Confirm student status (optional for general workers; relevant for students).
- Control panel: **Your control over your information** (choose documents, purpose explained, cancel before consent, review before submitting).
- Buttons: `Continue to DigiLocker` / `Cancel`.
- _IMPORTANT:_ Rozora explanation/preparation screen only — do not represent it as the official DigiLocker consent interface.

### STEP 04 — Connect to DigiLocker

1. Send request to Rozora backend.
2. Create secure DigiLocker authorisation session.
3. Generate and store state + PKCE + session information.
4. Obtain official authorisation URL from backend.
5. Open official DigiLocker authorisation interface.
6. Allow worker to authenticate directly with DigiLocker.

- Never create a fake DigiLocker login UI or collect DigiLocker passwords/OTPs.
- Never expose client secrets in React Native or frontend code.

### STEP 05 — Worker Signs In

- Handle successful login, invalid authentication, cancelled login, network failure, expired session, service unavailable.

### STEP 06 — Select Documents

- Display only actual documents available from the authorised integration (never invent documents).
- Show document names & issuing authorities where available, distinguish issued vs uploaded, clearly mark missing documents.
- Fallback to manual verification if unavailable.

### STEP 07 — Review and Give Consent

- Official DigiLocker sharing authorisation (approve / reject / cancel).
- Do not treat a Rozora checkbox as official DigiLocker consent.
- Do not retrieve documents without required authorisation.

### STEP 08 — Retrieve Authorised Documents

- Backend receives callback, validates state, exchanges code, retrieves only authorised documents, validates responses, stores only necessary data, returns status.
- Loading copy: `Connecting securely to DigiLocker...` → `Retrieving your authorised documents...` → `Preparing your profile information...`

### STEP 09 — Handle Retrieval Results

- Handle: all retrieved, partial retrieval, no documents available, consent denied, cancelled, expired, retrieval failed, invalid response, network interruption, duplicate authorisation attempt.
- Do not mark identity verification as completed merely because documents were retrieved.

### STEP 10 — Review Imported Details

- Screen: **Review imported details**
- Display actual retrieved fields (full name, DOB, document type, address, education, student info, qualification details) and per-document status (`Received`, `Verification Pending`, `Verified`, `Rejected`, `Additional Information Required`).

### STEP 11 — Worker Can Review and Correct Information

- Edit editable profile fields, report incorrect info, explain mismatches, remove optional documents where permitted, retry retrieval, continue with available documents, or switch to manual verification.
- Preserve original issued document data and flag discrepancies for verification.

### STEP 12 — Final Confirmation

- Summary of personal details, education details, selected/retrieved/missing documents, mismatches, outstanding requirements.
- Prompt: **Are these details correct?** (`Confirm and Submit` / `Go Back and Edit`).
- Statuses: `Verification Pending`, `Under Review`, `Verified`, `Rejected`, `Additional Information Required` with rejection reasons and appeal/resubmission flow.

---

## 4. Document Categories & Data Model

Categories: `IDENTITY`, `ADDRESS`, `EDUCATION`, `STUDENT`.

Suggested fields:

- `documentId`, `workerId`, `documentType`, `documentSource`, `issuerName`, `issuerDocumentReference`, `retrievalStatus`, `authenticityStatus`, `verificationStatus`, `retrievedAt`, `consentReference`, `createdAt`, `updatedAt`.

`documentSource` values:

- `DIGILOCKER_ISSUED`
- `DIGILOCKER_UPLOADED`
- `MANUAL_UPLOAD`
- `MANUAL_ENTRY`

Document status values:

- `NOT_REQUESTED`, `REQUESTED`, `CONSENTED`, `RETRIEVED`, `VERIFICATION_PENDING`, `VERIFIED`, `REJECTED`, `FAILED`, `EXPIRED`.

---

## 5. Backend API Responsibilities

1. Create DigiLocker authorisation session.
2. Return official authorisation URL.
3. Handle DigiLocker callback.
4. Exchange authorisation code.
5. Retrieve authorised documents.
6. Fetch document retrieval status.
7. Save reviewed worker information.
8. Submit identity verification.
9. Retrieve verification status.
10. Retry failed verification.
11. Cancel an active verification session.

Every endpoint requires: authentication, worker ownership validation, input validation, permission checks, rate limiting, secure error handling, audit logging, and idempotency where appropriate.

---

## 6. Security & Privacy Requirements

- Secure OAuth state + PKCE validation and callback validation.
- Server-side credential storage only.
- Encryption in transit & at rest.
- Role-based document access, access audit trails, data minimisation, consent records, retention policies, secure deletion.
- Private document storage (no public URLs).
- Redact sensitive info in logs; never store DigiLocker passwords/OTPs or expose access tokens.

---

## 7. UI/UX Design Tokens

Reuse existing Rozora tokens first; fallback palette:

- Primary: `#4F46E5`
- Dark: `#312E81`
- Success: `#10B981`
- Warning: `#F59E0B`
- Danger: `#EF4444`
- Background: `#F8FAFC`
- Text: `#0F172A`

Keep clear visual distinction between:

1. Rozora's explanation screen.
2. Official DigiLocker authentication and consent interface.
3. Rozora's imported-information review screen.

---

## 8. Implementation Checkpoints

| Checkpoint | Work                                                | Status    |
| ---------- | --------------------------------------------------- | --------- |
| DL-01      | Existing repository and backend audit               | Completed |
| DL-02      | DigiLocker integration documentation                | Completed |
| DL-03      | Worker registration and entry screens               | Completed |
| DL-04      | Personal details method selection                   | Completed |
| DL-05      | Document request explanation screen                 | Completed |
| DL-06      | DigiLocker backend authorisation session            | Completed |
| DL-07      | Official DigiLocker connection                      | Completed |
| DL-08      | Document discovery and selection                    | Completed |
| DL-09      | Consent and callback processing                     | Completed |
| DL-10      | Authorised document retrieval                       | Completed |
| DL-11      | Document validation and storage                     | Completed |
| DL-12      | Imported information review screen                  | Completed |
| DL-13      | Correction and mismatch handling                    | Completed |
| DL-14      | Final profile confirmation                          | Completed |
| DL-15      | Verification status and resubmission                | Completed |
| DL-16      | Security and privacy implementation                 | Completed |
| DL-17      | Full workflow testing                               | Completed |
| DL-18      | Integration with worker profile and gig eligibility | Completed |

---

## 9. Strict Development Rules

- Work one checkpoint at a time; ask permission before moving to the next.
- Inspect existing code before modifying anything; never duplicate features.
- Do not invent API endpoints, fake DigiLocker auth, or hardcode production credentials.
- Do not change unrelated backend functionality or delete files without approval.
- Test each checkpoint before reporting completion and update documentation.
- Ask permission before GitHub commits, pushes, or deployments.
