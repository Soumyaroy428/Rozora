# Rozora — Hyperlocal Spot-Work & Instant UPI Settlement Platform

**Rozora** connects Indian QSRs, cafes, cloud kitchens, and quick-commerce dark stores needing urgent 4-to-6-hour staffing with verified college students—featuring zero interviews, 100m GPS + dynamic QR attendance, and instant 24/7 UPI payouts.

---

## Repository Structure

**Remote:** `https://github.com/Soumyaroy428/Rozora.git`

```text
rozora/
├── client/
│   ├── worker-mobile/      # Expo SDK 58 (React Native + NativeWind + Expo Router)
│   ├── employer-web/       # Next.js 16.5 (Store Manager Portal + Live 30s TOTP QR)
│   └── admin-web/          # Next.js 16.5 (Live Ops War-Room, Ledger & KYC Console)
├── server/
│   ├── api/                # Fastify + TypeScript + Socket.io REST/WS Server
│   ├── worker/             # BullMQ Workers (UPI Payouts, WhatsApp Alerts, GST PDFs)
│   └── mcp-server/         # Model Context Protocol (MCP) Internal Ops Server
├── packages/
│   ├── db/                 # Prisma Schema, PostGIS Migrations & Double-Entry Ledger
│   ├── validators/         # Shared Zod Schemas & API DTO Types
│   └── config/             # Shared ESLint, TypeScript & Tailwind Presets
├── rozora-docs/            # Product, Architecture, Database, Security & Ops Docs
├── docker-compose.yml      # Local PostgreSQL 16 + PostGIS + Redis 7
└── turbo.json              # Turborepo Task Pipeline
```

---

## Production Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Worker Mobile App** | React Native (Expo SDK 58), Expo Router, NativeWind, FlashList v2, TanStack Query, Zustand, `expo-location`, `expo-camera`, `react-native-mmkv` |
| **Employer & Admin Web** | Next.js 16.5 (App Router), TypeScript, Tailwind CSS, shadcn/ui |
| **Backend & Real-Time** | Node.js 22 LTS, Fastify, Socket.io + `@socket.io/redis-adapter`, BullMQ, Pino |
| **Database & Geospatial** | PostgreSQL 16 + PostGIS (`GEOGRAPHY` + `GIST` index), Prisma ORM, PgBouncer, Redis 7 |
| **Payments & KYC** | Cashfree Payouts V2 / RazorpayX (Instant UPI), Cashfree PG (B2B Virtual Accounts), Setu / Cashfree Verification Suite (DigiLocker OKYC, PAN, Penny-Drop) |
| **Messaging & Storage** | MSG91 / Interakt (WhatsApp Business API & DLT SMS), Firebase Cloud Messaging (FCM), Cloudflare R2 |
| **Security & Observability** | Cloudflare WAF, RS256 JWT + Redis Refresh Rotation, `otplib` 30s TOTP QR, Sentry, Better Stack / Axiom |

---

## Quick Start

```bash
# 1. Start PostgreSQL+PostGIS and Redis locally
docker compose up -d

# 2. Install workspace dependencies
pnpm install

# 3. Copy environment templates and configure sandbox keys
cp .env.example .env

# 4. Run PostGIS & Prisma migrations + seed Kolkata launch data
pnpm --filter @rozora/db migrate:dev
pnpm --filter @rozora/db seed

# 5. Start API, BullMQ worker, Web dashboards, and Expo bundler
pnpm dev
```

See [`SETUP.md`](./SETUP.md) for detailed environment configuration and [`AGENTS.md`](./AGENTS.md) for engineering invariants.
