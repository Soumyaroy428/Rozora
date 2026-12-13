import NetInfo from '@react-native-community/netinfo';

/**
 * Connectivity awareness (CP-80).
 *
 * Policy (honest offline behaviour):
 * - Reads already loaded stay visible; screens surface stale/offline copy
 *   and a Retry affordance instead of clearing data.
 * - Mutations (claim/cancel/check-in/out) are NEVER queued offline — the
 *   backend has no replay/idempotency contract for queued mobile writes
 *   beyond claim keys, so queueing would invent behaviour. Actions check
 *   connectivity first and fail fast with clear copy.
 * - No automatic retry loops: reconnecting only updates indicators;
 *   screens refetch on explicit Refresh/tap.
 */
export type ConnectivityState = { kind: 'online' } | { kind: 'offline' } | { kind: 'unknown' };

function toState(isConnected: boolean | null | undefined): ConnectivityState {
  if (isConnected === true) return { kind: 'online' };
  if (isConnected === false) return { kind: 'offline' };
  return { kind: 'unknown' };
}

export async function getConnectivityState(): Promise<ConnectivityState> {
  try {
    const info = await NetInfo.fetch();
    return toState(info.isConnected);
  } catch {
    return { kind: 'unknown' };
  }
}

export function subscribeToConnectivity(listener: (state: ConnectivityState) => void): () => void {
  const unsubscribe = NetInfo.addEventListener((info) => {
    listener(toState(info.isConnected));
  });
  return unsubscribe;
}

export const OFFLINE_MUTATION_MESSAGE =
  "You're offline. This action needs a connection — reconnect and try again. Nothing was submitted.";
