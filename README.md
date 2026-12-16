# Rozora Platform

Hyperlocal spot-work marketplace with escrow payments and UPI payouts:
employers publish shifts at stores, verified workers discover and claim
them, attendance is verified against a rotating store QR + geofence, wages
settle through a double-entry ledger, and workers are paid out via UPI.

## Repository layout

| Path                                                                                                           | What it is                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `apps/admin-web`                                                                                               | Admin console (Next.js 16, port 3001) — gated readiness surfaces for domains without ADMIN APIs; see `apps/admin-web/README.md` |
| `apps/employer-web`                                                                                            | Employer portal (Next.js, stores/QR/wallet/shifts)                                                                              |
| `apps/worker-mobile`                                                                                           | Worker app (Expo SDK ~53 + Expo Router)                                                                                         |
| `apps/worker-web`, `apps/www`                                                                                  | Public landing/download pages                                                                                                   |
| `apps/backend`                                                                                                 | Backend app shell (`@rozora/backend-app`)                                                                                       |
| `server/api`                                                                                                   | Fastify 5 REST API (`@rozora/api`, port 4000) — see Quick start                                                                 |
| `server/worker`                                                                                                | BullMQ worker service                                                                                                           |
| `server/mcp-server`                                                                                            | MCP ops server                                                                                                                  |
| `packages/db`                                                                                                  | Prisma schema (PostGIS), migrations, seed, double-entry `LedgerService`                                                         |
| `packages/validators`                                                                                          | Shared Zod request schemas (+ unit tests)                                                                                       |
| `packages/api-client`, `packages/shared-types`, `packages/validation`, `packages/constants`, `packages/config` | Shared client types, HTTP client, form validation, constants, presets                                                           |
| `client/`                                                                                                      | **Legacy duplicates** of admin/employer/worker apps (workspace glob still includes it — GAP-01; do not develop here)            |
| `docs/`                                                                                                        | Frontend progress ledger, API mapping, QA/security/a11y/perf reports (`ADMIN_QA_REPORT.md` is the defect register)              |
| `rozora-docs/`                                                                                                 | Product/architecture/ops docs + agent invariants (`AGENTS.md` — read before changing money, geo, or auth code)                  |

**Remote:** `https://github.com/Soumyaroy428/Rozora.git`

## Quick start (actual commands, verified)

```bash
# 1. Infrastructure: PostgreSQL 16 + PostGIS and Redis 7
docker compose up -d

# 2. Install workspace dependencies
pnpm install

# 3. Environment: copy templates, then fill real values locally (never commit .env)
cp .env.example .env
cp apps/admin-web/.env.example apps/admin-web/.env.local   # adjust ports if needed

# 4. Database: generate client, migrate, seed demo data
pnpm --filter @rozora/db db:generate
pnpm --filter @rozora/db migrate:dev
pnpm --filter @rozora/db seed

# 5. Run everything (turbo: api, worker, webs, expo)
pnpm dev
```

Ports: API 4000 (`server/api`), admin-web 3001, employer-web per its
`dev` script. The API refuses to boot without `DATABASE_URL` and `REDIS_URL`
and names missing keys only.

## Daily commands

```bash
pnpm build          # turbo build: 18 tasks (all apps + packages)
pnpm typecheck      # turbo typecheck
pnpm lint           # eslint . (repo root)
pnpm format:check   # prettier --check .  (CI-enforced; admin-scoped check also used locally)
pnpm test:unit      # turbo test:unit (vitest; DB-backed suites need Postgres+Redis)
pnpm --filter @rozora/app-admin-web test:unit   # admin-web pure-logic suites (DB-free)
```

Individual apps: `pnpm --filter @rozora/app-admin-web dev|build|start`, same
pattern for `@rozora/app-employer-web`, `@rozora/app-worker-mobile`
(`start` for Expo), `@rozora/api` (`dev` via tsx watch).

## Environments

- **Development:** `.env` at repo root (loaded by the API outside production)
  plus per-app `.env.local` for `NEXT_PUBLIC_*` / `EXPO_PUBLIC_*` values.
  Every app now ships an `.env.example`; only `.env.example` files are tracked.
- **Test (CI):** `.github/workflows/ci.yml` provisions PostGIS + Redis 7
  services, runs `prisma migrate deploy`, seeds, then format/lint/typecheck,
  `pnpm test:unit`, and `pnpm build`. Test credentials are fixture IDs and
  the dev password literal — safe, documented, not production secrets.
- **Production:** same env schema; JWT keypair required, webhook secrets
  should be required too (see `docs/ADMIN_QA_REPORT.md` D42 — currently
  test-literal fallbacks, known gap). Secrets live only in deploy env.

Key inventory and per-key browser rules: `docs/ADMIN_QA_REPORT.md` CP-106
section and the root `.env.example` (note: 15+ example keys are documented
but read by nothing — D5; the Zod schema in `server/api/src/config/env.ts`
is the source of truth, plus `STORAGE_SIGNING_SECRET` read ad-hoc, D4).

## Architecture in one page

- **Money:** integer paise (BigInt) end to end; the only balance writer is
  `LedgerService.commitBalancedTransaction` (balanced entries, deterministic
  lock order, idempotency keys). See invariants in `rozora-docs/AGENTS.md`.
- **Shifts/attendance:** employer publishes (escrow hold) → workers discover
  via PostGIS `ST_DWithin` → worker claim is the assignment mechanism
  (Redis lock + row lock) → check-in verifies a 30s TOTP QR code +
  geofence server-side. Details: `docs/ADMIN_QA_REPORT.md` CP-110/CP-111.
- **Auth:** OTP (WORKER/EMPLOYER signup only; ADMIN is seed-provisioned),
  RS256 access JWT + rotating refresh families; `requireRole` guards every
  route. Admin console additionally verifies role client-side (others: D12).
- **Admin console honesty rule:** screens without a registered ADMIN endpoint
  render gated readiness states — no fabricated data, scores, or controls.
  The registry in `apps/admin-web/src/lib/permissions.ts` is the source.

## Known gaps (tracked, not hidden)

The defect register **D1-D42** lives in `docs/ADMIN_QA_REPORT.md`. Headlines:
GAP-02 audit-read missing (D1); most ADMIN read APIs absent (D2); API-mapping
doc corrections (D3); storage-secret schema gap (D4); refund 500 mapping
(D6); payout-reversal ledger gap (D7); dead suspend/notification paths (D8);
employer wallet field mismatch (D22); no live payment adapters (D23/D24);
no realtime transport (D27). CP-123 turns this into the acceptance review.

## Troubleshooting

- **API won't boot:** check `DATABASE_URL`/`REDIS_URL` names in boot error;
  run `docker compose up -d` and `pnpm --filter @rozora/db migrate:status`.
- **Prisma client stale:** `pnpm --filter @rozora/db db:generate`.
- **Tests need services:** DB suites (server/api, packages/db) require
  Postgres+Redis; DB-free suites are `@rozora/validators` and admin-web.
- **Format check fails locally on Windows:** CRLF/generated artifacts
  (`next-env.d.ts`, Android build outputs) — CI on LF checkout is the arbiter;
  admin-scoped `prettier --check "apps/admin-web/src/**/*.{ts,tsx,css}"` is
  the working local gate.
- **Port already in use:** stop the listener on 3001/4000 (admin dev/ API),
  or change `PORT` in `.env`.
