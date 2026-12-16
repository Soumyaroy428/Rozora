# Developer Handover (CP-122)

Status companion to `README.md` (repo root), `docs/ADMIN_QA_REPORT.md`
(defect register D1-D42), and `docs/FRONTEND_PROGRESS.md` (checkpoint ledger).
Commands below were executed as part of CP-122 unless marked CI-only.

## 1. First-run checklist (followed literally, in order)

1. `docker compose up -d` — Postgres 16 + PostGIS `:5432`, Redis 7 `:6379`.
   (On the CP-122 authors' machine Docker was down and the native Postgres
   service would not start; steps 1 and 4+ therefore could not be completed
   locally — CI performs them. A new dev with Docker running should hit no
   surprises: compose file is two services, names verified.)
2. `pnpm install` — workspace includes `apps/*`, `client/*` (legacy — see
   §5), `server/*`, `packages/*`. Peer warnings from worker-mobile are
   pre-existing noise.
3. `cp .env.example .env` — then set real `DATABASE_URL` / `REDIS_URL`
   locally. Per-app: copy that app's `.env.example` to `.env.local` and
   adjust (admin-web defaults to `http://localhost:4000`).
4. `pnpm --filter @rozora/db db:generate && pnpm --filter @rozora/db migrate:dev && pnpm --filter @rozora/db seed`
   — creates the fixture users (incl. the single ADMIN), stores, shifts.
5. `pnpm dev` — turbo runs API + worker + webs + Expo together.
   Individually: `pnpm --filter @rozora/api dev`, admin-web is port 3001.

## 2. Command verification matrix (CP-122 runs)

| Command                                                 | Result                                                                                               |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `pnpm build` (root turbo)                               | 18/18 tasks green (~15s; 16 cached)                                                                  |
| Clean admin-web rebuild (`.next` deleted)               | Green (~21s cold)                                                                                    |
| `pnpm --filter @rozora/app-admin-web typecheck`         | Pass                                                                                                 |
| `pnpm --filter @rozora/app-admin-web test:unit`         | 18/18 pass (~0.6s, no services needed)                                                               |
| `pnpm --filter @rozora/validators test:unit`            | 4/4 pass                                                                                             |
| admin-scoped Prettier check                             | Pass                                                                                                 |
| Repo-root `prettier --check .` on this Windows checkout | 12 CRLF/generated-artifact flags outside admin source (D10); CI on LF is green — treat CI as arbiter |
| `pnpm test:unit` (all DB suites)                        | CI-only here (needs Postgres+Redis); CI green on pushed commits                                      |
| `docker compose up -d`, `migrate:dev`, `seed`           | Not executed locally (Docker daemon down); compose services verified by inspection                   |

## 3. Environment reference (summary; detail in QA report CP-106/CP-121)

- Server truth: `server/api/src/config/env.ts` (11 keys, boot-validated).
- Every app ships `.env.example` (CP-121). Only examples are tracked;
  `.env`/`.env.*` are ignored. Never commit a filled `.env`.
- Production must set: `DATABASE_URL`, `REDIS_URL`, `JWT_PRIVATE_KEY`,
  `JWT_PUBLIC_KEY`, both webhook secrets (D42: required-in-prod fix pending),
  `STORAGE_SIGNING_SECRET` (D4: schema fix pending), `MSG91_*` if real OTP
  delivery is wanted (otherwise the sandbox provider is used).
- 15+ keys in the root example are read by nothing (D5) — do not wire UI to
  them; the schema plus code reads are the inventory.

## 4. Architecture pointers

- Money: `packages/db/src/ledger-service.ts` is the only balance writer;
  invariants in `rozora-docs/AGENTS.md` are non-negotiable (integer paise,
  balanced transactions, deterministic idempotency keys, PostGIS-only geo,
  two-layer claim locking, webhook HMAC before parsing).
- API: thin route handlers in `server/api/src/routes/*` delegate to services;
  envelopes and the global error handler in `server/api/src/app.ts` +
  `lib/response.ts` (CP-119 review).
- Admin console: registry-driven (`src/lib/permissions.ts`); pages without
  endpoints are gated readiness screens — never fabricate data or controls.
- Defects/gaps: `docs/ADMIN_QA_REPORT.md` D1-D42 is the single register;
  `docs/FRONTEND_PROGRESS.md` is the checkpoint ledger (CP-01…CP-122+).

## 5. Known traps for a new developer

- **`client/` is legacy duplication** (admin/employer/worker copies,
  workspace glob still includes it; GAP-01 open). Develop in `apps/*` and
  `server/*` only. Root README previously described `client/` as primary —
  corrected in CP-122.
- **Docs drift:** `FRONTEND_API_MAPPING.md` marks several unregistered routes
  VERIFIED (disputes, worker withdraw, KYC pending/review, top-up path) —
  trust route files over the doc (D3). `rozora-docs/README.md` claims
  Socket.io/BullMQ-flagship architecture that the code does not have (D27);
  this handover + QA report describe the actual system.
- **Deleted build caches:** deleting `.next` is safe and is the clean-build
  test; `next-env.d.ts` churn is generated noise — restore it, don't commit.
- **Tests needing services:** server/db suites fail fast without
  Postgres/Redis; run the DB-free suites (`validators`, admin-web) locally
  and let CI own the rest.

## 6. Handover sign-off criteria

A new developer has succeeded if they can, unassisted: bring up compose +
API + admin-web, sign in as the seeded ADMIN, explain which admin screens
are live vs gated and why, run the DB-free test suites, and locate any
known gap by its D-number in `docs/ADMIN_QA_REPORT.md`.
