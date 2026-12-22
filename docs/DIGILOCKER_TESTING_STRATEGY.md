# Rozora DigiLocker Testing Strategy

> **Checkpoint:** DL-02

## 1. Test Layers

- **Unit tests (`vitest`):** Provider adapters (`MeriPehchaanDigiLockerProvider`, `SandboxDigiLockerProvider`, `UnconfiguredDigiLockerProvider`), XML parsing, DOB/gender parsing, state hashing, mismatch detection.
- **Backend integration tests (`vitest` + Fastify `inject`):** Auth/RBAC, ownership isolation (IDOR), atomic state replay protection, rate limiting, full/partial/empty/denied/expired/error flows, manual fallback, submission & retry.
- **Mobile checks & E2E:** Typecheck (`tsc --noEmit`), ESLint, Prettier, and live device verification on connected Android phone (`ZA222SCJ3J`) against sandbox/API.

## 2. 20-Scenario Verification Matrix

| #   | Scenario                               | Layer        | Expected Outcome                                        |
| --- | -------------------------------------- | ------------ | ------------------------------------------------------- |
| 1   | Worker registration + terms acceptance | API + Mobile | Account created with timestamps                         |
| 2   | DigiLocker connection start            | API + Mobile | `state` + PKCE generated, official URL returned         |
| 3   | Successful authentication              | Sandbox/Live | Callback deep-links back with `code` + `state`          |
| 4   | Cancelled authentication               | API + Mobile | Session marked `CANCELLED`; manual fallback shown       |
| 5   | Consent approved                       | API          | Exchange succeeds; session `COMPLETED`                  |
| 6   | Consent rejected                       | API + Mobile | `422 DIGILOCKER_CONSENT_DENIED`; retry available        |
| 7   | All documents available                | API + Mobile | All requested categories saved as `RETRIEVED`           |
| 8   | Some documents unavailable             | API + Mobile | Partial success; missing categories marked clearly      |
| 9   | No documents available                 | API + Mobile | Empty list; manual verification offered                 |
| 10  | Successful document retrieval          | API          | Real fields mapped; `authenticityStatus` set accurately |
| 11  | Failed document retrieval              | API          | `502` handled; retry offered; no fake success           |
| 12  | Invalid callback                       | API          | Rejected/sanitized; no crash or open redirect           |
| 13  | Expired authorisation                  | API          | `401 DIGILOCKER_STATE_INVALID`; restart allowed         |
| 14  | Duplicate callback / exchange replay   | API          | Atomic `GETDEL` blocks second exchange with `401`       |
| 15  | Incorrect imported information         | API + Mobile | Original snapshot preserved; mismatch flagged           |
| 16  | Manual entry fallback                  | API + Mobile | Works even when `mode === 'unconfigured'`               |
| 17  | Successful profile submission          | API + Mobile | Status `VERIFICATION_PENDING` (not auto-verified)       |
| 18  | Verification rejection                 | API + Mobile | Rejection reason displayed cleanly                      |
| 19  | Resubmission                           | API + Mobile | Worker can edit/re-upload and resubmit                  |
| 20  | Secure document access (IDOR)          | API          | Worker B cannot read/delete Worker A's documents        |
