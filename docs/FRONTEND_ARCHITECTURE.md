# Rozora Frontend Architecture Proposal (`CP-06`)

**Status:** `APPROVAL_PENDING`  
**Date:** 2026-12-04

## 1. Folder Map & App Boundaries

- **`apps/employer-web`** (`@rozora/app-employer-web`): Next.js 16 App Router + Tailwind CSS v4 + TanStack Query + React Hook Form + Zod + Zustand + Recharts (`http://localhost:3000`).
- **`apps/admin-web`** (`@rozora/app-admin-web`): Next.js 16 App Router + Tailwind CSS v4 + TanStack Query + React Hook Form + Zod + Recharts (`http://localhost:3001`).
- **`apps/worker-mobile`** (`@rozora/app-worker-mobile`): Expo (~53) + Expo Router + React Native + NativeWind + TanStack Query + Zustand + `expo-secure-store` / `expo-location` / `expo-notifications`.
- **`apps/backend`** (`@rozora/backend-app`) & **`server/api`**: Fastify 5 REST API (`http://localhost:4000`).

## 2. Shared-Code Strategy (`packages/*`)

- `@rozora/shared-types`: API envelopes, user roles, domain DTOs.
- `@rozora/api-client`: Typed `HttpClient` and domain endpoint wrappers.
- `@rozora/validation`: Shared Zod schemas for forms and payloads.
- `@rozora/constants`: Geofence radius, QR period, fee rates.
- `@rozora/config`: Shared ESLint & TypeScript base configs.

## 3. Run Commands

- Install: `pnpm install`
- Employer Web: `pnpm --filter @rozora/app-employer-web dev`
- Admin Web: `pnpm --filter @rozora/app-admin-web dev`
- Worker Mobile: `pnpm --filter @rozora/app-worker-mobile start`
- Typecheck / Build: `pnpm typecheck` / `pnpm build`
