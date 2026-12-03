import { createHash } from 'node:crypto';

/** Deterministic non-production UUIDs for local dev and automated tests. */
export const DEV_FIXTURE_IDS = {
  adminUserId: '00000000-0000-4000-8000-000000000001',
  employerUserId: '00000000-0000-4000-8000-000000000002',
  workerUserId: '00000000-0000-4000-8000-000000000003',
  sectorVStoreId: '00000000-0000-4000-8000-000000000101',
  openShiftId: '00000000-0000-4000-8000-000000000201',
  systemBankSettlementAccountId: '00000000-0000-4000-8000-000000000301',
  systemPlatformRevenueAccountId: '00000000-0000-4000-8000-000000000302',
  systemGstPayableAccountId: '00000000-0000-4000-8000-000000000303',
  employerWalletAccountId: '00000000-0000-4000-8000-000000000304',
  employerEscrowAccountId: '00000000-0000-4000-8000-000000000305',
  workerPayableAccountId: '00000000-0000-4000-8000-000000000306',
  seedTopupTxId: '00000000-0000-4000-8000-000000000401',
} as const;

/** Salt Lake Sector V, Kolkata coordinates (SETUP.md & TESTING.md). */
export const SECTOR_V_COORDS = {
  lat: 22.5726,
  lng: 88.4339,
  hubSlug: 'kolkata-sector-v',
  geofenceRadiusM: 100,
} as const;

export function hashSyntheticAadhaarRef(seedTag: string): string {
  return createHash('sha256').update(`rozora-dev-salt:${seedTag}`).digest('hex');
}
