import { type PrismaClient } from '@rozora/db';
import { AppError } from '../lib/errors.js';

interface GeofenceCheckRow {
  distanceMeters: number;
  allowedRadiusMeters: number;
  withinGeofence: boolean;
}

export class GeofenceService {
  constructor(private readonly prisma: PrismaClient) {}

  async verifyWithinStoreGeofence(input: {
    storeId: string;
    lat: number;
    lng: number;
  }): Promise<{ distanceMeters: number; allowedRadiusMeters: number }> {
    const rows = await this.prisma.$queryRaw<GeofenceCheckRow[]>`
      SELECT
        ST_Distance(
          location::geography,
          ST_SetSRID(ST_MakePoint(${input.lng}, ${input.lat}), 4326)::geography
        )::double precision AS "distanceMeters",
        geofence_radius_m AS "allowedRadiusMeters",
        ST_DWithin(
          location::geography,
          ST_SetSRID(ST_MakePoint(${input.lng}, ${input.lat}), 4326)::geography,
          geofence_radius_m
        ) AS "withinGeofence"
      FROM stores
      WHERE id = ${input.storeId}::uuid
    `;

    const row = rows[0];
    if (!row) {
      throw new AppError(404, 'STORE_NOT_FOUND', 'Store not found');
    }

    const distanceMeters = Math.round(row.distanceMeters);
    if (!row.withinGeofence) {
      throw new AppError(
        422,
        'GEOFENCE_VIOLATION',
        `Worker is ${distanceMeters}m away from store (allowed: ${row.allowedRadiusMeters}m)`,
      );
    }

    return {
      distanceMeters,
      allowedRadiusMeters: row.allowedRadiusMeters,
    };
  }
}
