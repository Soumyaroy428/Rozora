import * as Linking from 'expo-linking';

/**
 * Store navigation handoff (CP-70).
 *
 * Backend reality (verified): the worker-facing nearby/bookings DTOs expose
 * store name, hub slug and PostGIS distance only — no coordinates and no
 * street `addressLine` (those exist only on the employer-owned `StoreDto`).
 * So this helper builds a Google Maps **search** by store name + zone (never
 * fabricated coordinates), and a coordinate **directions** URL only when a
 * caller genuinely has verified lat/lng. Deep-linking out is a handoff, not
 * in-app navigation, and never claims a live route.
 */
export interface NavigationDestination {
  storeName: string;
  hubSlug?: string | null;
  lat?: number | null;
  lng?: number | null;
}

export function hasValidCoordinates(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function buildDirectionsUrl(destination: NavigationDestination): string {
  const query = [destination.storeName, destination.hubSlug].filter(Boolean).join(' ');
  if (hasValidCoordinates(destination.lat, destination.lng)) {
    return `https://www.google.com/maps/dir/?api=1&destination=${destination.lat},${destination.lng}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export async function openDirections(destination: NavigationDestination): Promise<boolean> {
  try {
    await Linking.openURL(buildDirectionsUrl(destination));
    return true;
  } catch {
    return false;
  }
}
