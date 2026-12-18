import { randomUUID } from 'node:crypto';
import { type PrismaClient } from '@rozora/db';
import { generateSecret } from 'otplib';
import { assertStoreOwnership } from '../middleware/auth.js';

export interface StoreDto {
  id: string;
  employerId: string;
  hubSlug: string;
  name: string;
  addressLine: string;
  gstin: string | null;
  geofenceRadiusM: number;
  lat: number;
  lng: number;
}

interface RawStoreRow {
  id: string;
  employer_id: string;
  hub_slug: string;
  name: string;
  address_line: string;
  gstin: string | null;
  geofence_radius_m: number;
  lat: number;
  lng: number;
}

function mapStore(row: RawStoreRow): StoreDto {
  return {
    id: row.id,
    employerId: row.employer_id,
    hubSlug: row.hub_slug,
    name: row.name,
    addressLine: row.address_line,
    gstin: row.gstin,
    geofenceRadiusM: row.geofence_radius_m,
    lat: Number(row.lat),
    lng: Number(row.lng),
  };
}

export class StoreService {
  constructor(private readonly prisma: PrismaClient) {}

  async createStore(
    employerId: string,
    input: {
      name: string;
      hubSlug: string;
      addressLine: string;
      gstin?: string;
      lat: number;
      lng: number;
      geofenceRadiusM: number;
    },
  ): Promise<StoreDto> {
    const id = randomUUID();
    const totpSecret = generateSecret();

    const rows = await this.prisma.$queryRaw<RawStoreRow[]>`
      INSERT INTO stores (
        id, employer_id, hub_slug, name, address_line, gstin, totp_secret, location, geofence_radius_m
      )
      VALUES (
        ${id}::uuid,
        ${employerId}::uuid,
        ${input.hubSlug},
        ${input.name},
        ${input.addressLine},
        ${input.gstin ?? null},
        ${totpSecret},
        ST_SetSRID(ST_MakePoint(${input.lng}::double precision, ${input.lat}::double precision), 4326)::geography,
        ${input.geofenceRadiusM}
      )
      RETURNING
        id,
        employer_id,
        hub_slug,
        name,
        address_line,
        gstin,
        geofence_radius_m,
        ST_Y(location::geometry) AS lat,
        ST_X(location::geometry) AS lng
    `;

    return mapStore(rows[0]!);
  }

  async listEmployerStores(employerId: string): Promise<StoreDto[]> {
    const rows = await this.prisma.$queryRaw<RawStoreRow[]>`
      SELECT
        id,
        employer_id,
        hub_slug,
        name,
        address_line,
        gstin,
        geofence_radius_m,
        ST_Y(location::geometry) AS lat,
        ST_X(location::geometry) AS lng
      FROM stores
      WHERE employer_id = ${employerId}::uuid
      ORDER BY created_at DESC
    `;

    return rows.map(mapStore);
  }

  async updateStore(
    employerId: string,
    storeId: string,
    input: {
      name?: string;
      hubSlug?: string;
      addressLine?: string;
      gstin?: string;
      lat?: number;
      lng?: number;
      geofenceRadiusM?: number;
    },
  ): Promise<StoreDto> {
    await assertStoreOwnership(this.prisma, storeId, employerId);

    if (input.lat !== undefined && input.lng !== undefined) {
      await this.prisma.$executeRaw`
        UPDATE stores
        SET location = ST_SetSRID(ST_MakePoint(${input.lng}::double precision, ${input.lat}::double precision), 4326)::geography
        WHERE id = ${storeId}::uuid
      `;
    }

    await this.prisma.store.update({
      where: { id: storeId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.hubSlug !== undefined ? { hubSlug: input.hubSlug } : {}),
        ...(input.addressLine !== undefined ? { addressLine: input.addressLine } : {}),
        ...(input.gstin !== undefined ? { gstin: input.gstin } : {}),
        ...(input.geofenceRadiusM !== undefined ? { geofenceRadiusM: input.geofenceRadiusM } : {}),
      },
    });

    const rows = await this.prisma.$queryRaw<RawStoreRow[]>`
      SELECT
        id,
        employer_id,
        hub_slug,
        name,
        address_line,
        gstin,
        geofence_radius_m,
        ST_Y(location::geometry) AS lat,
        ST_X(location::geometry) AS lng
      FROM stores
      WHERE id = ${storeId}::uuid
    `;

    return mapStore(rows[0]!);
  }
}
