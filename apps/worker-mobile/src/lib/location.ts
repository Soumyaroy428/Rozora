import * as Location from 'expo-location';

/**
 * Foreground location service (CP-62).
 *
 * Policy: request permission only when the user taps a location action and
 * only after the screen explains why (callers own the explanation copy — this
 * helper never prompts on its own). Reads are single foreground fixes only:
 * no `watchPositionAsync`, no background location, no continuous tracking.
 * The backend discovery/geofence math stays server-side (PostGIS); the app
 * only forwards one `{ lat, lng }` fix per explicit user action.
 */
export type PermissionStatus = 'granted' | 'denied' | 'undetermined';

export interface CurrentPosition {
  lat: number;
  lng: number;
}

export type LocationResult =
  | { kind: 'ready'; position: CurrentPosition }
  | { kind: 'denied'; canAskAgain: boolean }
  | { kind: 'services-off' }
  | { kind: 'unavailable' };

export async function getLocationPermissionStatus(): Promise<PermissionStatus> {
  const permission = await Location.getForegroundPermissionsAsync();
  if (permission.status === 'granted') return 'granted';
  if (permission.status === 'denied') return 'denied';
  return 'undetermined';
}

/** Triggers the system foreground-permission prompt. Call only after explaining why. */
export async function requestLocationPermission(): Promise<{
  status: PermissionStatus;
  canAskAgain: boolean;
}> {
  const permission = await Location.requestForegroundPermissionsAsync();
  return {
    status:
      permission.status === 'granted'
        ? 'granted'
        : permission.status === 'denied'
          ? 'denied'
          : 'undetermined',
    canAskAgain: permission.canAskAgain,
  };
}

export async function isLocationServicesEnabled(): Promise<boolean> {
  return Location.hasServicesEnabledAsync();
}

/**
 * Single foreground fix. When `requestIfNeeded` is true and permission is
 * still undetermined, shows the system prompt (callers must have explained
 * the purpose first). Never retries silently and never starts a watcher.
 */
export async function getCurrentPositionOnce(options?: {
  requestIfNeeded?: boolean;
}): Promise<LocationResult> {
  try {
    let status = await getLocationPermissionStatus();
    let canAskAgain = true;

    if (status === 'undetermined' && options?.requestIfNeeded) {
      const requested = await requestLocationPermission();
      status = requested.status;
      canAskAgain = requested.canAskAgain;
    }

    if (status !== 'granted') {
      return { kind: 'denied', canAskAgain: status === 'undetermined' ? true : canAskAgain };
    }

    const servicesEnabled = await isLocationServicesEnabled();
    if (!servicesEnabled) {
      return { kind: 'services-off' };
    }

    const pos = await Location.getCurrentPositionAsync({});
    return {
      kind: 'ready',
      position: { lat: pos.coords.latitude, lng: pos.coords.longitude },
    };
  } catch {
    return { kind: 'unavailable' };
  }
}
