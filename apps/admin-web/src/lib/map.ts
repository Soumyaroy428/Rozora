/**
 * City/area operations map readiness (CP-88).
 *
 * The checkpoint is explicitly gated: implement a map only if the backend
 * provides usable location data AND an approved map provider/configuration
 * exists. Neither condition is met in the verified repository.
 *
 * Verified evidence:
 * - No map SDK/config: admin-web has no Mapbox/MapLibre/Leaflet/Google Maps
 *   dependency, its .env.example exposes only NEXT_PUBLIC_API_URL, and no
 *   approved provider is recorded in the docs.
 * - No ADMIN location route: the only registered /api/v1/admin/* route is
 *   /api/v1/admin/ping (`server/api/src/routes/me.ts`).
 * - Store coordinates are returned only to the owning EMPLOYER
 *   (`server/api/src/routes/stores.ts`), and /api/v1/shifts/nearby is
 *   WORKER-only and returns distances, not coordinates.
 * - Attendance check-in/out coordinates are restricted and have no HTTP route.
 * - `rozora-docs/PRIVACY_AND_DATA_GOVERNANCE.md` marks precise location as a
 *   restricted category and prohibits reusing attendance location for
 *   unrelated profiling without an approved purpose.
 */

export type MapGateState = 'ready' | 'blocked';

export interface MapGate {
  id: string;
  label: string;
  state: MapGateState;
  requirement: string;
  evidence: string;
}

export const MAP_GATES: readonly MapGate[] = [
  {
    id: 'provider.config',
    label: 'Approved map provider and configuration',
    state: 'blocked',
    requirement:
      'An approved map provider with reviewed licensing/privacy terms and public browser configuration (key or tile endpoint).',
    evidence:
      'No Mapbox, MapLibre, Leaflet or Google Maps dependency is installed; apps/admin-web/.env.example exposes only NEXT_PUBLIC_API_URL; no provider approval is recorded.',
  },
  {
    id: 'admin.location.read',
    label: 'ADMIN location read endpoint',
    state: 'blocked',
    requirement:
      'An ADMIN-guarded route returning aggregate city/area data (counts/extents), never raw worker coordinates.',
    evidence:
      'Only /api/v1/admin/ping is registered. Store coordinates are owner-scoped under EMPLOYER /api/v1/employer/stores; WORKER /api/v1/shifts/nearby returns distances, not coordinates.',
  },
  {
    id: 'city.area.dataset',
    label: 'City/area aggregation dataset',
    state: 'blocked',
    requirement:
      'A stable city/area key, enough records for clustering, and a documented missing-coordinate policy.',
    evidence:
      'Store has hubSlug/addressLine and a PostGIS point, but no city/area field or ADMIN aggregation query. Attendance records are individual evidence, not an operations dataset.',
  },
  {
    id: 'privacy.controls',
    label: 'Privacy and access controls',
    state: 'blocked',
    requirement:
      'ADMIN-only access, aggregate cells with a minimum cohort, no PII, no precise worker tracking, audit logging, and an approved purpose.',
    evidence:
      'Precise location is a restricted category and attendance location must not be reused for unrelated profiling without an approved purpose (PRIVACY_AND_DATA_GOVERNANCE.md). No map purpose or cohort threshold is approved.',
  },
];

export const MAP_READY = MAP_GATES.every((gate) => gate.state === 'ready');

export interface LocationSource {
  id: string;
  label: string;
  storedData: string;
  exposure: string;
  adminUsable: boolean;
  note: string;
}

export const LOCATION_SOURCES: readonly LocationSource[] = [
  {
    id: 'stores.location',
    label: 'Store location',
    storedData: 'PostGIS point, addressLine, hubSlug, geofence radius',
    exposure: 'EMPLOYER /api/v1/employer/stores (owner only)',
    adminUsable: false,
    note: 'Not readable by ADMIN and not aggregated by city/area.',
  },
  {
    id: 'attendance.check-in-out',
    label: 'Attendance check-in / check-out location',
    storedData:
      'PostGIS check-in/check-out columns on ShiftBooking; AttendanceService accepts worker lat/lng (not stored as points today)',
    exposure: 'No HTTP route; only selfie upload/read-url routes are registered',
    adminUsable: false,
    note: 'Restricted attendance evidence; must not be repurposed for profiling.',
  },
  {
    id: 'shifts.nearby',
    label: 'Nearby shift discovery',
    storedData: 'Worker coordinates in the request; distances in the response',
    exposure: 'WORKER /api/v1/shifts/nearby',
    adminUsable: false,
    note: 'Returns no store coordinates and rejects non-WORKER roles.',
  },
  {
    id: 'admin.operations-map',
    label: 'Admin operations map',
    storedData: 'None',
    exposure: 'Not registered',
    adminUsable: false,
    note: 'No ADMIN location or map route exists in server/api/src/app.ts.',
  },
];

export const MAP_PRIVACY_REQUIREMENTS: readonly string[] = [
  'ADMIN-only endpoint and screen access; no public, employer or worker route.',
  'Aggregate city/area cells only; never raw worker check-in/check-out coordinates.',
  'A minimum cohort/cluster threshold so a cell cannot identify an individual worker.',
  'No PII, selfie keys, phone numbers, employer secrets or precise home locations in map payloads.',
  'An approved purpose for location use; attendance location must not be reused for unrelated profiling.',
  'Audit logging for sensitive location reads plus a documented retention schedule.',
];

export type MapTestState = 'blocked' | 'not-applicable';

export interface MapTestStatus {
  id: string;
  label: string;
  state: MapTestState;
  reason: string;
}

export const MAP_TEST_STATUS: readonly MapTestStatus[] = [
  {
    id: 'clustering',
    label: 'Clustering',
    state: 'blocked',
    reason: 'No mappable ADMIN dataset or map provider exists, so there are no points to cluster.',
  },
  {
    id: 'loading',
    label: 'Loading',
    state: 'not-applicable',
    reason:
      'This page intentionally makes no map/data request. A fake loading state would imply a map exists.',
  },
  {
    id: 'missing-coordinates',
    label: 'Missing coordinates',
    state: 'blocked',
    reason:
      'No ADMIN coordinate payload exists to validate. Missing-coordinate policy is part of the unblock checklist.',
  },
];
