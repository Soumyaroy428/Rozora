/**
 * QR payload extraction for check-in scanning (CP-72).
 *
 * The store QR encodes a 30-second TOTP 6-digit code (backend `QrService`).
 * This helper ONLY extracts a candidate 6-digit code from scanned text — it
 * never validates the token itself. Validity (expiry ±1 step, single-use
 * replay guard) is enforced server-side at check-in; decoded data is never
 * trusted locally. Returns null for anything without an exact 6-digit code.
 */
export function extractQrToken(raw: string): string | null {
  const text = raw.trim();
  if (/^\d{6}$/.test(text)) return text;

  try {
    const url = new URL(text);
    for (const key of ['token', 'code', 'qr', 'otp']) {
      const value = url.searchParams.get(key);
      if (value && /^\d{6}$/.test(value)) return value;
    }
  } catch {
    // Not a URL — fall through to plain-text extraction.
  }

  const match = text.match(/(?:^|[^0-9])(\d{6})(?:[^0-9]|$)/);
  return match?.[1] ?? null;
}
