# Local & Staging Environment Setup Guide — Rozora

## 1. Prerequisites
* **Node.js:** v22.0.0+ LTS
* **Package Manager:** `pnpm` v9.12+ (`corepack enable && corepack prepare pnpm@latest --activate`)
* **Containers:** Docker Desktop / Docker Engine + Docker Compose v2
* **Mobile Testing:** Android Studio Emulator (with mock GPS location controls) or physical Android device running Expo Go / Development Build

---

## 2. Local Infrastructure (`docker-compose.yml`)
Start PostgreSQL 16 with PostGIS 3.4 and Redis 7 locally:

```yaml
services:
  postgres:
    image: postgis/postgis:16-3.4
    container_name: rozora-postgres
    environment:
      POSTGRES_USER: rozora
      POSTGRES_PASSWORD: rozora_dev_password
      POSTGRES_DB: rozora_db
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data

  redis:
    image: redis:7-alpine
    container_name: rozora-redis
    command: redis-server --appendonly yes
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data

volumes:
  postgres_data:
  redis_data:
```

Run `docker compose up -d` and verify both containers report `healthy`.

---

## 3. Environment Variables (`.env`)
Copy `.env.example` to `.env` at the repository root and configure the following keys:

```bash
# Database & Cache
DATABASE_URL="postgresql://rozora:rozora_dev_password@localhost:5432/rozora_db?schema=public"
REDIS_URL="redis://localhost:6379"

# JWT RS256 Keys (Generate via openssl genrsa -out private.pem 2048)
JWT_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----
..."
JWT_PUBLIC_KEY="-----BEGIN PUBLIC KEY-----
..."

# Indian Payment & Payout Gateways (Sandbox)
CASHFREE_PG_APP_ID="TEST_PG_APP_ID"
CASHFREE_PG_SECRET_KEY="TEST_PG_SECRET"
CASHFREE_PAYOUT_CLIENT_ID="TEST_PAYOUT_ID"
CASHFREE_PAYOUT_CLIENT_SECRET="TEST_PAYOUT_SECRET"
CASHFREE_WEBHOOK_SECRET="whsec_test_secret"

# KYC & Messaging (Sandbox)
SETU_CLIENT_ID="test_setu_id"
SETU_CLIENT_SECRET="test_setu_secret"
MSG91_AUTH_KEY="test_msg91_key"
MSG91_OTP_TEMPLATE_ID="dlt_template_123"

# Cloudflare R2 Object Storage
R2_ACCOUNT_ID="your_r2_account"
R2_ACCESS_KEY_ID="your_r2_access_key"
R2_SECRET_ACCESS_KEY="your_r2_secret"
R2_BUCKET_NAME="rozora-dev-media"
```

---

## 4. Database Migration & Seed Execution

```bash
# Install all workspace dependencies
pnpm install

# Apply Prisma schema & enable PostGIS/pgcrypto extensions
pnpm --filter @rozora/db prisma migrate dev --name init

# Seed system ledger accounts, Salt Lake Sector V test stores, and verified worker profiles
pnpm --filter @rozora/db seed
```

---

## 5. Running All Services Concurrently
```bash
# Starts Fastify API (:4000), BullMQ Worker, Employer Web (:3000), Admin Web (:3001), and Expo
pnpm dev
```

### Testing Geofence Check-In Locally
1. Log into `http://localhost:3000` (Employer Web) with seeded store manager `+919000000001` (OTP `123456` in dev mode) and open **Live Counter QR**.
2. In your Android Emulator Extended Controls → Location, set coordinates to **`22.5726, 88.4339`** (Salt Lake Sector V test store).
3. Log into the Expo Worker App with `+919000000002`, claim the open shift, and scan the QR code displayed on `localhost:3000`.
