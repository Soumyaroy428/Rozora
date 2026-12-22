# Rozora DigiLocker Integration Architecture

> **Checkpoint:** DL-02 | **Stack:** Expo / React Native (`apps/worker-mobile`), Fastify (`server/api`), Prisma + PostgreSQL/Neon (`packages/db`), Redis (`ioredis`), Zod (`packages/validators`)

## 1. High-Level Sequence

```mermaid
sequenceDiagram
    participant App as Worker Mobile App
    participant API as Rozora API (Fastify)
    participant Redis as Redis (OAuth State)
    participant DB as Neon Postgres (Prisma)
    participant DL as DigiLocker / MeriPehchaan

    App->>API: POST /api/v1/kyc/digilocker/start (requestedCategories)
    API->>API: Auth + rate limit + generate state & PKCE verifier/challenge
    API->>Redis: SET digilocker:oauth:{state} (TTL 600s)
    API->>DB: INSERT digilocker_consent_sessions (REQUESTED)
    API-->>App: { authorizeUrl, state, sessionId, mode }

    App->>DL: Open authorizeUrl in system browser
    DL->>DL: Worker signs in & reviews/approves official consent
    DL-->>API: GET /api/v1/kyc/digilocker/callback?code=...&state=...
    API-->>App: Redirect via rozora-worker://kyc?code=...&state=... (or error)

    App->>API: POST /api/v1/kyc/digilocker/exchange { code, state }
    API->>Redis: Atomic GETDEL digilocker:oauth:{state}
    API->>DL: POST /token (code + client_secret + code_verifier)
    DL-->>API: access_token + token demographics
    API->>DL: GET /files/issued + optional GET /xml/eaadhaar
    API->>DB: Upsert worker_documents + update session + audit log
    API-->>App: { sessionStatus, retrievedDocuments, draftProfile }

    App->>API: POST /api/v1/kyc/personal-details (reviewed fields)
    App->>API: POST /api/v1/kyc/verification/submit
    API->>DB: Record submission (VERIFICATION_PENDING) + audit log
```

## 2. Adapter Isolation (`server/api/src/services/digilocker-provider.ts`)

All provider-specific OAuth2/API logic stays behind `DigiLockerProviderAdapter`:

- **`MeriPehchaanDigiLockerProvider` (`mode: 'meripehchaan'`):** Live official integration when `DIGILOCKER_CLIENT_ID` & `DIGILOCKER_CLIENT_SECRET` are set.
- **`SandboxDigiLockerProvider` (`mode: 'sandbox'`):** Deterministic dev/test adapter only when `NODE_ENV !== 'production'`.
- **`UnconfiguredDigiLockerProvider` (`mode: 'unconfigured'`):** Production safety guard returning `503 DIGILOCKER_NOT_CONFIGURED` so production never fakes connectivity.

## 3. Environment Configuration (Server-Only)

| Variable                   | Required         | Purpose                                               |
| -------------------------- | ---------------- | ----------------------------------------------------- |
| `DIGILOCKER_CLIENT_ID`     | Prod/Sandbox     | Official MeriPehchaan requester client ID             |
| `DIGILOCKER_CLIENT_SECRET` | Prod/Sandbox     | Server-side secret (never exposed to mobile)          |
| `DIGILOCKER_REDIRECT_URI`  | Prod/Sandbox     | Registered callback URL                               |
| `DIGILOCKER_AUTHORIZE_URL` | Optional         | Defaults to MeriPehchaan `/public/oauth2/1/authorize` |
| `DIGILOCKER_TOKEN_URL`     | Optional         | Defaults to MeriPehchaan `/public/oauth2/2/token`     |
| `DIGILOCKER_API_BASE_URL`  | Optional         | Defaults to MeriPehchaan `/public/oauth2/2`           |
| `KYC_HASH_PEPPER`          | Required in Prod | HMAC pepper for `aadhaarRefHash` / `digilockerIdHash` |
| `STORAGE_SIGNING_SECRET`   | Required in Prod | Signing key for private document URLs                 |
