# Environment Variable Catalogue

Use `.env.example` for names and placeholders only. Never commit actual secrets.

| Variable | Used by | Required in | Notes |
|---|---|---|---|
| NODE_ENV | All Node services | All | development/test/production |
| DATABASE_URL | API/worker/db | All | PostgreSQL connection; secret |
| REDIS_URL | API/worker | All | Redis connection; secret |
| JWT_PRIVATE_KEY | API | All | RS256 private key; secret |
| JWT_PUBLIC_KEY | API | All | RS256 public key |
| CASHFREE_PG_APP_ID | API/worker | Sandbox/prod | Provider-issued |
| CASHFREE_PG_SECRET_KEY | API/worker | Sandbox/prod | Secret |
| CASHFREE_PAYOUT_CLIENT_ID | Worker/API | Sandbox/prod | Provider-issued |
| CASHFREE_PAYOUT_CLIENT_SECRET | Worker/API | Sandbox/prod | Secret |
| CASHFREE_WEBHOOK_SECRET | API | Sandbox/prod | Verify exact provider signature scheme |
| SETU_CLIENT_ID | API/worker | If enabled | Provider-issued |
| SETU_CLIENT_SECRET | API/worker | If enabled | Secret |
| MSG91_AUTH_KEY | API/worker | If enabled | Secret |
| MSG91_OTP_TEMPLATE_ID | API/worker | If enabled | Approved template identifier |
| R2_ACCOUNT_ID | Worker/API | If enabled | Cloudflare account |
| R2_ACCESS_KEY_ID | Worker/API | If enabled | Secret |
| R2_SECRET_ACCESS_KEY | Worker/API | If enabled | Secret |
| R2_BUCKET_NAME | Worker/API | If enabled | Private bucket |
| SENTRY_DSN | Apps/services | Optional | Environment-specific |
| FCM credentials | Worker | If enabled | Prefer workload identity/secret file |
| SOCKET_CORS_ORIGINS | API | All | Explicit allowlist |

## Rules
- Validate environment at process startup with Zod.
- Fail fast when a required variable is absent.
- Never provide production defaults.
- Separate sandbox and production credentials.
- Never print values in startup logs.
- Rotate credentials after suspected exposure.
- Document provider-specific API version and endpoint separately.
