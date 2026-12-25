import { type PrismaClient } from '@rozora/db';
import { type Redis } from 'ioredis';

export const OPEN_SHIFTS_CACHE_KEY = 'cache:shifts:open:v1';
const OPEN_SHIFTS_CACHE_TTL_SEC = 45;

export interface NearbyShiftDto {
  id: string;
  storeId: string;
  storeName: string;
  hubSlug: string;
  title: string;
  roleCategory: string;
  minTrustTier: number;
  microSop: unknown;
  startTime: string;
  endTime: string;
  hourlyWagePaise: number;
  totalWagePaise: number;
  distanceMeters: number;
  slotsRemaining: number;
}

interface RawNearbyRow {
  id: string;
  store_id: string;
  store_name: string;
  hub_slug: string;
  title: string;
  role_category: string;
  min_trust_tier: number;
  micro_sop: unknown;
  start_time: Date;
  end_time: Date;
  hourly_wage_paise: bigint;
  total_wage_paise: bigint;
  distance_m: number;
  slots_remaining: number;
}

function toIstDayAndMinute(date: Date): { dayOfWeek: number; minuteOfDay: number } {
  // IST is UTC+5:30 (330 minutes)
  const istMs = date.getTime() + 330 * 60_000;
  const ist = new Date(istMs);
  return {
    dayOfWeek: ist.getUTCDay(),
    minuteOfDay: ist.getUTCHours() * 60 + ist.getUTCMinutes(),
  };
}

export class DiscoveryService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly redis?: Redis,
  ) {}

  async findOpenShifts(workerId: string): Promise<NearbyShiftDto[]> {
    if (this.redis) {
      try {
        const cached = await this.redis.get(OPEN_SHIFTS_CACHE_KEY);
        if (cached) {
          return JSON.parse(cached) as NearbyShiftDto[];
        }
      } catch {
        // Fallback to Postgres if Redis is temporarily unavailable
      }
    }

    const shifts = await this.findNearbyShifts(workerId, {
      lat: 22.5726,
      lng: 88.432,
      radiusKm: 500,
      excludeClassConflicts: false,
    });

    if (this.redis) {
      try {
        await this.redis.set(
          OPEN_SHIFTS_CACHE_KEY,
          JSON.stringify(shifts),
          'EX',
          OPEN_SHIFTS_CACHE_TTL_SEC,
        );
      } catch {
        // Caching is best-effort
      }
    }

    return shifts;
  }

  async findNearbyShifts(
    workerId: string,
    query: {
      lat: number;
      lng: number;
      radiusKm: number;
      excludeClassConflicts: boolean;
      roleCategory?: string;
    },
  ): Promise<NearbyShiftDto[]> {
    const radiusMeters = Math.round(query.radiusKm * 1000);

    const rows = await this.prisma.$queryRaw<RawNearbyRow[]>`
      SELECT
        sh.id,
        sh.store_id,
        st.name AS store_name,
        st.hub_slug,
        sh.title,
        sh.role_category,
        sh.min_trust_tier,
        sh.micro_sop,
        sh.start_time,
        sh.end_time,
        sh.hourly_wage_paise,
        sh.total_wage_paise,
        ROUND(
          ST_Distance(
            st.location,
            ST_SetSRID(ST_MakePoint(${query.lng}::double precision, ${query.lat}::double precision), 4326)::geography
          )::numeric,
          0
        )::double precision AS distance_m,
        (sh.slots_total - sh.slots_filled)::int AS slots_remaining
      FROM shifts sh
      JOIN stores st ON st.id = sh.store_id
      WHERE sh.status = 'OPEN'
        AND sh.start_time > NOW()
        AND (${query.roleCategory ?? null}::text IS NULL OR sh.role_category = ${query.roleCategory ?? null})
        AND ST_DWithin(
          st.location,
          ST_SetSRID(ST_MakePoint(${query.lng}::double precision, ${query.lat}::double precision), 4326)::geography,
          ${radiusMeters}::double precision
        )
      ORDER BY sh.start_time ASC, distance_m ASC
      LIMIT 100
    `;

    let filtered = rows;
    if (query.excludeClassConflicts && rows.length > 0) {
      const blocks = await this.prisma.workerTimetableBlock.findMany({
        where: { workerId },
        select: { dayOfWeek: true, startMinute: true, endMinute: true },
      });

      if (blocks.length > 0) {
        filtered = rows.filter((row) => {
          const startIst = toIstDayAndMinute(new Date(row.start_time));
          const endIst = toIstDayAndMinute(new Date(row.end_time));
          return !blocks.some(
            (b) =>
              b.dayOfWeek === startIst.dayOfWeek &&
              startIst.minuteOfDay < b.endMinute &&
              endIst.minuteOfDay > b.startMinute,
          );
        });
      }
    }

    return filtered.map((r) => ({
      id: r.id,
      storeId: r.store_id,
      storeName: r.store_name,
      hubSlug: r.hub_slug,
      title: r.title,
      roleCategory: r.role_category,
      minTrustTier: r.min_trust_tier,
      microSop: r.micro_sop,
      startTime: new Date(r.start_time).toISOString(),
      endTime: new Date(r.end_time).toISOString(),
      hourlyWagePaise: Number(r.hourly_wage_paise),
      totalWagePaise: Number(r.total_wage_paise),
      distanceMeters: Number(r.distance_m),
      slotsRemaining: Number(r.slots_remaining),
    }));
  }
}
