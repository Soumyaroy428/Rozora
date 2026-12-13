/**
 * CP-82 — single source of truth for the admin console's public runtime config.
 *
 * Only `NEXT_PUBLIC_*` values belong here: they are inlined into the browser
 * bundle. Never import server secrets into this module.
 */

const DEFAULT_API_BASE = 'http://localhost:4000';

function normaliseApiBase(raw: string | undefined): string {
  const candidate = raw?.trim() || DEFAULT_API_BASE;
  return candidate.replace(/\/+$/, '');
}

function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Public Rozora API base used by every admin screen. */
export const ADMIN_API_BASE = normaliseApiBase(process.env.NEXT_PUBLIC_API_URL);

/** False when NEXT_PUBLIC_API_URL is set but is not an http(s) URL. */
export const ADMIN_API_BASE_VALID = isValidHttpUrl(ADMIN_API_BASE);

/** Where the configured base came from — useful for bootstrap diagnostics. */
export const ADMIN_API_BASE_SOURCE: 'environment' | 'local-default' =
  process.env.NEXT_PUBLIC_API_URL?.trim() ? 'environment' : 'local-default';
