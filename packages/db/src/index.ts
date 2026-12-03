import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';

const DEFAULT_DEV_DATABASE_URL =
  'postgresql://rozora:rozora_dev_password@localhost:5432/rozora_db?schema=public';

export function createPrismaClient(connectionString?: string): PrismaClient {
  const pool = new Pool({
    connectionString: connectionString ?? process.env.DATABASE_URL ?? DEFAULT_DEV_DATABASE_URL,
  });
  const adapter = new PrismaPg(pool);
  return new PrismaClient({ adapter });
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/** Shared PrismaClient singleton for Rozora server packages. */
export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export * from '@prisma/client';
export * from './fixtures.js';
export * from './ledger-service.js';
