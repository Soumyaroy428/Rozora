# Rozora Frontend & Repository Audit (`CP-01`)

**Status:** `APPROVAL_PENDING`  
**Branch:** `main`  
**Date:** 2026-12-04

## 1. Monorepo & Workspace Structure

- `pnpm-workspace.yaml` includes: `apps/*`, `client/*`, `server/*`, `packages/*`.
- **Existing Backend (`server/`):**
  - `server/api/` — Fastify 5 REST API (`auth`, `me`, `kyc`, `stores`, `shifts`, `bookings`, `attendance`, `wallet`, `webhooks`, `health`) + Prisma 7 (`@rozora/db`) + Redis (`ioredis`) + PostGIS (`postgis/postgis:16-3.4`).
  - `server/worker/` — Background workers (`upi-payouts-worker.ts`, `notifications-worker.ts`).
  - `server/mcp-server/` — Internal MCP tools (`rozora-tools.ts`, `ops-copilot.ts`).
- **Existing Frontend Surfaces:**
  - `apps/employer-web` (`@rozora/app-employer-web`): Next.js 16 (App Router) + React 19 + Tailwind CSS v4 + TanStack Query + React Hook Form + Zod + Zustand + Recharts (starter page only).
  - `apps/admin-web` (`@rozora/app-admin-web`): Next.js 16 (App Router) + React 19 + Tailwind CSS v4 + TanStack Query + React Hook Form + Zod + Recharts (starter page only).
  - `apps/worker-mobile` (`@rozora/app-worker-mobile`): Expo (~53) + Expo Router + React Native + NativeWind + TanStack Query + Zustand + React Hook Form + Zod + `expo-secure-store` / `expo-location` / `expo-notifications` (starter screen only).
  - `client/employer-web`, `client/admin-web`, `client/worker-mobile`: Earlier TypeScript stores/API clients and prototype Next.js pages.
- **Shared Packages (`packages/`):**
  - `packages/db`, `packages/validators`, `packages/config`, `packages/shared-types`, `packages/api-client`, `packages/validation`, `packages/constants`.

## 2. Git Working Tree

- Modified: `client/admin-web/src/app/page.tsx`, `client/employer-web/src/app/page.tsx`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`.
- Untracked: `apps/`, `packages/api-client/`, `packages/constants/`, `packages/shared-types/`, `packages/validation/`, `rozora-docs/`.
- All existing code preserved.
