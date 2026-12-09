type SessionInvalidatedListener = () => void;

const listeners = new Set<SessionInvalidatedListener>();

/**
 * Minimal session-invalidation bridge (CP-55).
 *
 * Any screen that receives a 401 after `restoreSession()` has already tried a
 * refresh calls `notifySessionInvalidated()`; the root tabs bootstrap listens
 * and routes to sign-in. Kept deliberately tiny — no global auth store rewrite.
 */
export function subscribeToSessionInvalidation(listener: SessionInvalidatedListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifySessionInvalidated(): void {
  listeners.forEach((listener) => listener());
}
