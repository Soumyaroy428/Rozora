import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createPrismaClient } from '../src/index.js';
import { DEV_FIXTURE_IDS, SECTOR_V_COORDS, hashSyntheticAadhaarRef } from '../src/fixtures.js';

if (process.env.NODE_ENV === 'production') {
  throw new Error('Refusing to run non-production seed script when NODE_ENV=production');
}

const rootEnvPath = resolve(process.cwd(), '../../.env');
if (!process.env.DATABASE_URL && existsSync(rootEnvPath)) {
  process.loadEnvFile(rootEnvPath);
}

const prisma = createPrismaClient();

async function main() {
  // 1. Seed Users (Admin, Employer, Worker matching SETUP.md)
  await prisma.user.upsert({
    where: { id: DEV_FIXTURE_IDS.adminUserId },
    update: {},
    create: {
      id: DEV_FIXTURE_IDS.adminUserId,
      role: 'ADMIN',
      phone: '+919000000000',
      fullName: 'Rozora Ops Admin',
      kycStatus: 'VERIFIED',
      panVerified: true,
    },
  });

  await prisma.user.upsert({
    where: { id: DEV_FIXTURE_IDS.employerUserId },
    update: {},
    create: {
      id: DEV_FIXTURE_IDS.employerUserId,
      role: 'EMPLOYER',
      phone: '+919000000001',
      fullName: 'Rohit Sharma (Brew & Bite)',
      kycStatus: 'VERIFIED',
      panVerified: true,
    },
  });

  await prisma.user.upsert({
    where: { id: DEV_FIXTURE_IDS.workerUserId },
    update: {},
    create: {
      id: DEV_FIXTURE_IDS.workerUserId,
      role: 'WORKER',
      phone: '+919000000002',
      fullName: 'Soumya Roy',
      kycStatus: 'VERIFIED',
      aadhaarRefHash: hashSyntheticAadhaarRef('worker-0002'),
      panVerified: true,
      upiVpa: 'worker.test@okicici',
    },
  });

  // 2. Seed Store with PostGIS GEOGRAPHY(POINT, 4326) via parameterized raw SQL
  await prisma.$executeRaw`
    INSERT INTO "stores" (
      "id",
      "employer_id",
      "hub_slug",
      "name",
      "address_line",
      "gstin",
      "totp_secret",
      "location",
      "geofence_radius_m"
    )
    VALUES (
      ${DEV_FIXTURE_IDS.sectorVStoreId}::uuid,
      ${DEV_FIXTURE_IDS.employerUserId}::uuid,
      ${SECTOR_V_COORDS.hubSlug},
      'Brew & Bite Cafe — Sector V',
      'Plot Y-14, Block EP, Salt Lake Sector V, Kolkata 700091',
      '19AABCU9603R1ZM',
      'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP',
      ST_SetSRID(ST_MakePoint(${SECTOR_V_COORDS.lng}::double precision, ${SECTOR_V_COORDS.lat}::double precision), 4326)::geography,
      ${SECTOR_V_COORDS.geofenceRadiusM}
    )
    ON CONFLICT ("id") DO NOTHING;
  `;

  // 3. Seed System & User Ledger Accounts
  const systemAccounts = [
    { id: DEV_FIXTURE_IDS.systemBankSettlementAccountId, accountType: 'BANK_SETTLEMENT' as const },
    {
      id: DEV_FIXTURE_IDS.systemPlatformRevenueAccountId,
      accountType: 'PLATFORM_REVENUE' as const,
    },
    { id: DEV_FIXTURE_IDS.systemGstPayableAccountId, accountType: 'GST_PAYABLE' as const },
  ];

  for (const acc of systemAccounts) {
    await prisma.$executeRaw`
      INSERT INTO "ledger_accounts" ("id", "owner_id", "account_type", "balance_paise")
      VALUES (${acc.id}::uuid, NULL, ${acc.accountType}::"AccountType", 0)
      ON CONFLICT ("id") DO NOTHING;
    `;
  }

  await prisma.ledgerAccount.upsert({
    where: {
      ownerId_accountType: {
        ownerId: DEV_FIXTURE_IDS.employerUserId,
        accountType: 'EMPLOYER_WALLET',
      },
    },
    update: {},
    create: {
      id: DEV_FIXTURE_IDS.employerWalletAccountId,
      ownerId: DEV_FIXTURE_IDS.employerUserId,
      accountType: 'EMPLOYER_WALLET',
      balancePaise: 0n,
    },
  });

  await prisma.ledgerAccount.upsert({
    where: {
      ownerId_accountType: {
        ownerId: DEV_FIXTURE_IDS.employerUserId,
        accountType: 'ESCROW_HOLD',
      },
    },
    update: {},
    create: {
      id: DEV_FIXTURE_IDS.employerEscrowAccountId,
      ownerId: DEV_FIXTURE_IDS.employerUserId,
      accountType: 'ESCROW_HOLD',
      balancePaise: 0n,
    },
  });

  await prisma.ledgerAccount.upsert({
    where: {
      ownerId_accountType: {
        ownerId: DEV_FIXTURE_IDS.workerUserId,
        accountType: 'WORKER_PAYABLE',
      },
    },
    update: {},
    create: {
      id: DEV_FIXTURE_IDS.workerPayableAccountId,
      ownerId: DEV_FIXTURE_IDS.workerUserId,
      accountType: 'WORKER_PAYABLE',
      balancePaise: 0n,
    },
  });

  // 4. Seed Balanced Double-Entry Wallet Top-Up (₹5,000.00 = 500000 paise) idempotently
  const seedTopupKey = 'seed_topup_employer_0001';
  const existingTx = await prisma.ledgerTransaction.findUnique({
    where: { idempotencyKey: seedTopupKey },
  });

  if (!existingTx) {
    const topupPaise = 500_000n;
    await prisma.$transaction(async (tx) => {
      await tx.ledgerTransaction.create({
        data: {
          id: DEV_FIXTURE_IDS.seedTopupTxId,
          idempotencyKey: seedTopupKey,
          referenceType: 'WALLET_TOPUP',
          referenceId: DEV_FIXTURE_IDS.employerUserId,
          description: 'Deterministic dev seed wallet funding (₹5,000.00)',
          entries: {
            create: [
              {
                accountId: DEV_FIXTURE_IDS.systemBankSettlementAccountId,
                amountPaise: -topupPaise,
              },
              {
                accountId: DEV_FIXTURE_IDS.employerWalletAccountId,
                amountPaise: topupPaise,
              },
            ],
          },
        },
      });

      await tx.ledgerAccount.update({
        where: { id: DEV_FIXTURE_IDS.systemBankSettlementAccountId },
        data: { balancePaise: { decrement: topupPaise } },
      });

      await tx.ledgerAccount.update({
        where: { id: DEV_FIXTURE_IDS.employerWalletAccountId },
        data: { balancePaise: { increment: topupPaise } },
      });
    });
  }

  // 5. Seed Future Open Shift in Sector V (4 hrs @ ₹100/hr = ₹400.00)
  const startTime = new Date(Date.now() + 2 * 60 * 60 * 1000);
  const endTime = new Date(startTime.getTime() + 4 * 60 * 60 * 1000);

  await prisma.shift.upsert({
    where: { id: DEV_FIXTURE_IDS.openShiftId },
    update: {},
    create: {
      id: DEV_FIXTURE_IDS.openShiftId,
      storeId: DEV_FIXTURE_IDS.sectorVStoreId,
      title: 'Evening Packaging & Counter Support',
      roleCategory: 'PACKING',
      minTrustTier: 1,
      microSop: ['Black T-shirt & closed shoes', 'Enter via Service Gate B', 'Report to Rohit'],
      startTime,
      endTime,
      hourlyWagePaise: 10_000n,
      totalWagePaise: 40_000n,
      platformFeePaise: 6_000n,
      gstPaise: 1_080n,
      slotsTotal: 2,
      slotsFilled: 0,
      standbyBonusPaise: 5_000n,
      status: 'OPEN',
    },
  });

  console.log('Seeded Rozora non-production fixtures (Salt Lake Sector V) successfully.');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
