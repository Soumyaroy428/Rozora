/**
 * Admin settings and configuration readiness (CP-106).
 *
 * CP-106 requires exposing only approved, backend-supported settings,
 * never editing secrets or runtime configuration in the browser, and
 * testing validation and permission boundaries. No settings endpoint exists
 * and configuration is boot-time env only, so this registry inventories
 * every key, its classification and the guardrails instead of building a
 * settings form.
 *
 * Verified evidence (code is authoritative):
 * - No settings model, route or service exists; the only
 *   `/api/v1/admin/*` route is `GET /api/v1/admin/ping`.
 *   `docs/FRONTEND_API_MAPPING.md` has no settings row.
 * - The server reads exactly one schema (`config/env.ts`, Zod): NODE_ENV
 *   (enum, default development), PORT (1–65535, default 4000),
 *   DATABASE_URL + REDIS_URL (required), SOCKET_CORS_ORIGINS (default
 *   localhost:3000,3001), and optional JWT_PRIVATE_KEY, JWT_PUBLIC_KEY,
 *   CASHFREE_WEBHOOK_SECRET, RAZORPAY_WEBHOOK_SECRET, MSG91_AUTH_KEY,
 *   MSG91_OTP_TEMPLATE_ID. Validation runs once at boot via `loadEnv`
 *   (non-production also loads ../../.env); failures list key names only.
 *   There is no runtime reload or update path.
 * - One secret bypasses the schema: `STORAGE_SIGNING_SECRET` is read
 *   ad-hoc in StorageService with a hardcoded fallback
 *   ('rozora-dev-storage-secret') — undeclared, unvalidated, insecure default.
 * - Root `.env.example` documents 15+ additional keys (Cashfree PG/Payout
 *   credentials, Razorpay key id/secret, Setu KYC, R2 storage, Sentry, FCM)
 *   that **no code reads** and the schema strips — documented ≠ supported.
 * - The only runtime read surface is health: `GET /api/v1/health` returns
 *   status/postgres/redis/timestamp and no configuration values.
 * - Frontend config is build-time only: `NEXT_PUBLIC_API_URL` normalised in
 *   `src/lib/env.ts` (inlined into the bundle; already shown on /status).
 *   Never add secrets to NEXT_PUBLIC_* (documented in apps/admin-web/.env.example).
 * - Tests: exactly one env assertion exists (app.test.ts: loadEnv throws on
 *   empty DATABASE_URL). PORT bounds, NODE_ENV enum, defaults and the
 *   storage-secret fallback are unasserted; no settings endpoint exists to
 *   probe for permission boundaries.
 */

export type SettingsReadinessState = 'blocked';

export interface ConfigApiFact {
  id: string;
  route: string;
  guard: string;
  verifiedIn: string;
  note: string;
}

export const CONFIG_API_FACTS: readonly ConfigApiFact[] = [
  {
    id: 'admin.ping',
    route: 'GET /api/v1/admin/ping',
    guard: "requireRole('ADMIN')",
    verifiedIn: 'server/api/src/routes/me.ts',
    note: 'The only registered /api/v1/admin/* route; it returns no configuration.',
  },
  {
    id: 'health.read',
    route: 'GET /api/v1/health',
    guard: 'Public (no auth)',
    verifiedIn: 'server/api/src/routes/health.ts',
    note: 'Returns status, postgres/redis up-down and a timestamp — dependency state only, zero config values.',
  },
  {
    id: 'env.schema',
    route: '— (boot-time only, no HTTP surface)',
    guard: 'loadEnv() at startup',
    verifiedIn: 'server/api/src/config/env.ts',
    note: 'Zod-validated once at boot; invalid config aborts startup naming the keys. No reload/edit path exists.',
  },
  {
    id: 'frontend.env',
    route: 'NEXT_PUBLIC_API_URL (build-time)',
    guard: 'Inlined into the browser bundle',
    verifiedIn: 'apps/admin-web/src/lib/env.ts',
    note: 'Normalised at build with a localhost:4000 default. Displayed on /status; changing it requires a rebuild/redeploy, never a browser form.',
  },
  {
    id: 'settings.absent',
    route: '— (no settings endpoint)',
    guard: '—',
    verifiedIn: 'server/api/src/routes + packages/db/prisma/schema.prisma (zero hits)',
    note: 'No settings read, write, feature-flag or announcement surface exists for any role.',
  },
];

export interface ConfigCapability {
  id: string;
  label: string;
  requestedBehaviour: string;
  state: SettingsReadinessState;
  reason: string;
}

export const CONFIG_CAPABILITIES: readonly ConfigCapability[] = [
  {
    id: 'settings.listing',
    label: 'Settings listing',
    requestedBehaviour: 'Display the effective configuration approvals for this deployment.',
    state: 'blocked',
    reason:
      'No settings read endpoint exists. The only config-adjacent reads are health (no values) and the build-time frontend env on /status.',
  },
  {
    id: 'approved.display',
    label: 'Approved non-secret display',
    requestedBehaviour:
      'Show allow-listed operational values (NODE_ENV, PORT, CORS origins, template ID).',
    state: 'blocked',
    reason:
      'Candidates exist in the schema, but no endpoint returns them. Displaying process guesses in the browser would fabricate effective config.',
  },
  {
    id: 'settings.editing',
    label: 'Settings editing',
    requestedBehaviour: 'Change approved settings from the admin console.',
    state: 'blocked',
    reason:
      'Deliberately absent: env is boot-time and restart-bound. There is no write route, validation contract or reload mechanism to edit through.',
  },
  {
    id: 'secrets.handling',
    label: 'Secret inspection/editing',
    requestedBehaviour: 'View or rotate JWT/webhook/provider secrets in the browser.',
    state: 'blocked',
    reason:
      'Forbidden by design: secrets are env-only server-side and never serialized into any DTO. The browser must never receive them (CP-99 policy).',
  },
  {
    id: 'runtime.reload',
    label: 'Runtime reload',
    requestedBehaviour: 'Apply configuration changes without restart/deploy.',
    state: 'blocked',
    reason: 'loadEnv runs once at boot; nothing re-reads or hot-applies configuration.',
  },
];

export type EnvKeyClass =
  | 'operational'
  | 'connection secret'
  | 'signing secret'
  | 'public key material'
  | 'provider secret'
  | 'provider identifier'
  | 'undeclared secret';

export interface EnvKeyFact {
  id: string;
  key: string;
  requirement: string;
  classification: EnvKeyClass;
  browserRule: string;
}

export const ENV_INVENTORY: readonly EnvKeyFact[] = [
  {
    id: 'node.env',
    key: 'NODE_ENV',
    requirement: 'Enum development|test|production, default development',
    classification: 'operational',
    browserRule:
      'Display candidate (already shown build-time on /status). Never editable in browser.',
  },
  {
    id: 'port',
    key: 'PORT',
    requirement: 'Int 1–65535, default 4000',
    classification: 'operational',
    browserRule:
      'Display candidate once an endpoint exists. Restart-bound; never editable in browser.',
  },
  {
    id: 'database.url',
    key: 'DATABASE_URL',
    requirement: 'Required, min length 1',
    classification: 'connection secret',
    browserRule: 'Never expose or edit. Connection strings routinely embed credentials.',
  },
  {
    id: 'redis.url',
    key: 'REDIS_URL',
    requirement: 'Required, min length 1',
    classification: 'connection secret',
    browserRule: 'Never expose or edit (may embed a password).',
  },
  {
    id: 'cors.origins',
    key: 'SOCKET_CORS_ORIGINS',
    requirement: 'Default http://localhost:3000,http://localhost:3001',
    classification: 'operational',
    browserRule:
      'Display candidate (non-secret allowlist). Security-sensitive: never editable in browser.',
  },
  {
    id: 'jwt.private',
    key: 'JWT_PRIVATE_KEY',
    requirement: 'Optional',
    classification: 'signing secret',
    browserRule: 'Never expose or edit.',
  },
  {
    id: 'jwt.public',
    key: 'JWT_PUBLIC_KEY',
    requirement: 'Optional',
    classification: 'public key material',
    browserRule:
      'Never edit in browser; at most a fingerprint display if ever approved. Absent today.',
  },
  {
    id: 'cashfree.webhook',
    key: 'CASHFREE_WEBHOOK_SECRET',
    requirement: 'Optional',
    classification: 'provider secret',
    browserRule: 'Never expose or edit (HMAC verification secret).',
  },
  {
    id: 'razorpay.webhook',
    key: 'RAZORPAY_WEBHOOK_SECRET',
    requirement: 'Optional',
    classification: 'provider secret',
    browserRule: 'Never expose or edit (HMAC verification secret).',
  },
  {
    id: 'msg91.auth',
    key: 'MSG91_AUTH_KEY',
    requirement: 'Optional',
    classification: 'provider secret',
    browserRule: 'Never expose or edit.',
  },
  {
    id: 'msg91.template',
    key: 'MSG91_OTP_TEMPLATE_ID',
    requirement: 'Optional',
    classification: 'provider identifier',
    browserRule: 'Display candidate (non-secret identifier) once an endpoint exists.',
  },
  {
    id: 'storage.signing',
    key: 'STORAGE_SIGNING_SECRET',
    requirement: 'NOT in env schema — read ad-hoc with hardcoded dev fallback',
    classification: 'undeclared secret',
    browserRule: 'Never expose. Schema gap: declare + validate it, remove the insecure default.',
  },
];

export interface ExampleDriftFact {
  id: string;
  group: string;
  keys: string;
  reality: string;
}

export const EXAMPLE_DRIFT_FACTS: readonly ExampleDriftFact[] = [
  {
    id: 'cashfree.creds',
    group: 'Cashfree PG/Payout credentials',
    keys: 'CASHFREE_PG_APP_ID, CASHFREE_PG_SECRET_KEY, CASHFREE_PAYOUT_CLIENT_ID, CASHFREE_PAYOUT_CLIENT_SECRET',
    reality:
      'Documented in .env.example; absent from envSchema (stripped) and read by no code. Sandbox adapter is hardcoded.',
  },
  {
    id: 'razorpay.keys',
    group: 'Razorpay key pair',
    keys: 'RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET',
    reality: 'Documented; unread. Only RAZORPAY_WEBHOOK_SECRET is in the schema.',
  },
  {
    id: 'kyc.provider',
    group: 'Setu KYC credentials',
    keys: 'SETU_CLIENT_ID, SETU_CLIENT_SECRET',
    reality: 'Documented; unread by any service in server/packages source.',
  },
  {
    id: 'r2.storage',
    group: 'Cloudflare R2 storage',
    keys: 'R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME',
    reality:
      'Documented; unread. StorageService uses a hardcoded base URL and its own ad-hoc secret (see inventory).',
  },
  {
    id: 'observability',
    group: 'Sentry / FCM push',
    keys: 'SENTRY_DSN, FCM_PROJECT_ID, FCM_CLIENT_EMAIL, FCM_PRIVATE_KEY',
    reality: 'Documented as optional; unread by any code.',
  },
];

export interface ValidationFact {
  id: string;
  aspect: string;
  state: 'verified';
  evidence: string;
}

export const VALIDATION_FACTS: readonly ValidationFact[] = [
  {
    id: 'boot.only',
    aspect: 'Boot-time-only validation',
    state: 'verified',
    evidence:
      'loadEnv runs safeParse once at startup (plus non-production .env file load). Failures throw naming the invalid keys — values are never included.',
  },
  {
    id: 'bounds.defaults',
    aspect: 'Bounds and defaults',
    state: 'verified',
    evidence:
      'NODE_ENV enum; PORT coerced int 1–65535 default 4000; DATABASE_URL/REDIS_URL required; SOCKET_CORS_ORIGINS defaulted; secrets optional.',
  },
  {
    id: 'unknown.keys',
    aspect: 'Unknown keys are stripped',
    state: 'verified',
    evidence:
      'Zod object default behavior strips undeclared keys, so the 15+ documented-but-undeclared example keys silently do nothing.',
  },
  {
    id: 'frontend.buildtime',
    aspect: 'Frontend config is build-time',
    state: 'verified',
    evidence:
      'NEXT_PUBLIC_API_URL is trimmed, trailing-slash-normalised and URL-validated at build (src/lib/env.ts); changes need a rebuild/redeploy. /status already displays the source.',
  },
];

export interface ConfigGuardrail {
  id: string;
  rule: string;
  rationale: string;
}

export const CONFIG_GUARDRAILS: readonly ConfigGuardrail[] = [
  {
    id: 'no.secret.editing',
    rule: 'Never edit or inspect secrets in the browser',
    rationale:
      'JWT/webhook/provider secrets and connection strings are env-only. Any form touching them would require shipping secrets to the client — forbidden outright (CP-99).',
  },
  {
    id: 'no.runtime.editing',
    rule: 'No runtime configuration editing',
    rationale:
      'Effective config is boot-time and restart-bound. A browser toggle that appears to change PORT/CORS/secrets without a reload contract would lie about the running process.',
  },
  {
    id: 'allowlist.display',
    rule: 'Display only an allow-list, if ever',
    rationale:
      'Display candidates are limited to non-secret operational values (NODE_ENV, PORT, SOCKET_CORS_ORIGINS, MSG91_OTP_TEMPLATE_ID) returned by a dedicated ADMIN endpoint — never raw process.env.',
  },
  {
    id: 'permission.boundary',
    rule: 'Read and write permissions stay separate',
    rationale:
      'Even a future read-only settings view needs an ADMIN-guarded endpoint; any write path would need its own explicit permission, reason and audit (CP-102/CP-104 preconditions) — none of which exist.',
  },
  {
    id: 'example.drift',
    rule: 'Treat .env.example as documentation drift until wired',
    rationale:
      '15+ example keys are read by nothing. The settings page must not present them as supported configuration; schema + code are the inventory of record.',
  },
];

export type ConfigTestState = 'covered' | 'untested' | SettingsReadinessState;

export interface ConfigTestCheck {
  id: string;
  scenario: string;
  state: ConfigTestState;
  evidence: string;
}

export const CONFIG_TEST_CHECKS: readonly ConfigTestCheck[] = [
  {
    id: 'required.keys',
    scenario: 'Empty DATABASE_URL fails boot validation',
    state: 'covered',
    evidence: 'app.test.ts asserts loadEnv({ DATABASE_URL: "" }) throws naming DATABASE_URL.',
  },
  {
    id: 'port.bounds',
    scenario: 'PORT bounds/coercion and NODE_ENV enum enforced',
    state: 'untested',
    evidence:
      'The schema declares them, but the single env test asserts only the DATABASE_URL requirement.',
  },
  {
    id: 'defaults',
    scenario: 'Defaults applied (PORT 4000, NODE_ENV, CORS origins)',
    state: 'untested',
    evidence: 'No test asserts parsed defaults.',
  },
  {
    id: 'unknown.strip',
    scenario: 'Undeclared example keys do not enter ApiEnv',
    state: 'untested',
    evidence: 'No test covers strip behaviour for CASHFREE_PG_*/R2_*/SETU_* example keys.',
  },
  {
    id: 'storage.fallback',
    scenario: 'STORAGE_SIGNING_SECRET absent → insecure hardcoded fallback',
    state: 'untested',
    evidence:
      'storage-service.ts falls back to a literal dev secret; no test pins or forbids this.',
  },
  {
    id: 'read.permissions',
    scenario: 'Settings read requires ADMIN (401/403)',
    state: 'blocked',
    evidence: 'No settings endpoint exists to guard.',
  },
  {
    id: 'write.validation',
    scenario: 'Settings write validation + secret non-exposure',
    state: 'blocked',
    evidence:
      'No write path exists; there is also no payload to scan for secret leakage end-to-end.',
  },
];

export interface SettingsTestStatus {
  id: string;
  label: string;
  state: 'pass' | SettingsReadinessState;
  evidence: string;
}

export const SETTINGS_TEST_STATUS: readonly SettingsTestStatus[] = [
  {
    id: 'admin.access',
    label: 'ADMIN page access',
    state: 'pass',
    evidence: 'Browser-verified with a server-confirmed ADMIN session.',
  },
  {
    id: 'denied.access',
    label: 'Unauthenticated / non-ADMIN denial',
    state: 'pass',
    evidence:
      'Browser-verified sign-in gate and session clearing; backend RBAC asserts 403 for non-ADMIN roles.',
  },
  {
    id: 'no.fabrication',
    label: 'No fabricated settings or requests',
    state: 'pass',
    evidence: 'No setting value, form or settings request is rendered or sent.',
  },
  {
    id: 'no.secrets.rendered',
    label: 'No secret values in the DOM',
    state: 'pass',
    evidence:
      'Only key names and policy text render; no env value, connection string or secret material appears (storage-secret fallback literal deliberately not reproduced).',
  },
  {
    id: 'listing',
    label: 'Settings listing rendering',
    state: 'blocked',
    evidence: 'No settings read endpoint exists.',
  },
  {
    id: 'editing',
    label: 'Settings editing',
    state: 'blocked',
    evidence: 'No write route or reload contract; editing must stay impossible from the browser.',
  },
  {
    id: 'validation',
    label: 'Settings payload validation tests',
    state: 'blocked',
    evidence:
      'Boot schema validation exists (one assertion); no settings payload exists to validate.',
  },
  {
    id: 'permissions',
    label: 'Permission-boundary tests on settings endpoints',
    state: 'blocked',
    evidence: 'No endpoint to guard or probe.',
  },
];

export const SETTINGS_UNBLOCK_STEPS: readonly string[] = [
  'Decide the approved display allow-list (non-secret operational keys only) and add an ADMIN-guarded read endpoint returning exactly those values — never raw process.env.',
  'Keep secrets and runtime config out of the browser permanently: no secret inspection/editing, no PORT/CORS/key rotation forms; rotation stays a deploy-time env change.',
  'Bring STORAGE_SIGNING_SECRET into envSchema as a required/validated secret and remove the hardcoded dev fallback; reconcile .env.example with the schema (wire or remove the 15+ dead keys).',
  'If any write path is ever approved: separate write permission, mandatory reason, same-transaction audit (CP-102/CP-104 preconditions), and a documented reload/restart contract.',
  'Add backend tests: PORT bounds, NODE_ENV enum, defaults, unknown-key stripping, storage-secret requirement, settings-read 401/403, and a DTO secret-scan assertion.',
  'Register any verified read route in the permission registry; render display-only with loading/error states and keep editing controls absent.',
];
