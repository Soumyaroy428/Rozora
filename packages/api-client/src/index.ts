import { type ApiEnvelope } from '@rozora/shared-types';

/**
 * Typed API error carrying the HTTP status and backend machine-readable code
 * (e.g. `RATE_LIMITED`, `OTP_INVALID`) alongside the human-readable message,
 * so callers can render accurate states such as 429 cooldowns. Extends
 * `Error`, so existing `err.message` handling keeps working unchanged.
 */
export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string | null;

  constructor(status: number, code: string | null, message: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

const DEFAULT_TIMEOUT_MS = 45_000;

export class HttpClient {
  private token: string | null = null;

  constructor(
    private readonly baseUrl: string,
    private readonly timeoutMs = DEFAULT_TIMEOUT_MS,
  ) {}

  setToken(token: string | null): void {
    this.token = token;
  }

  async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    if (!headers.has('content-type') && init.body !== undefined) {
      headers.set('content-type', 'application/json');
    }
    if (this.token) {
      headers.set('authorization', `Bearer ${this.token}`);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers,
        signal: init.signal ?? controller.signal,
      });
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      throw new ApiClientError(
        0,
        isAbort ? 'REQUEST_TIMEOUT' : 'NETWORK_ERROR',
        isAbort
          ? 'The server took too long to respond. Please try again in a moment.'
          : 'Could not reach the Rozora server. Check your internet connection and try again.',
      );
    } finally {
      clearTimeout(timer);
    }

    const raw = await res.text();
    let json: ApiEnvelope<T> | null = null;
    if (raw) {
      try {
        json = JSON.parse(raw) as ApiEnvelope<T>;
      } catch {
        // Non-JSON response (e.g. Render 502/503 HTML cold-start page)
      }
    }

    if (!json) {
      throw new ApiClientError(
        res.status,
        res.ok ? 'INVALID_RESPONSE' : 'SERVER_UNAVAILABLE',
        res.ok
          ? 'Received an unexpected response from the server.'
          : `Server temporarily unavailable (HTTP ${res.status}). Please retry in a moment.`,
      );
    }

    if (!res.ok || !json.success) {
      throw new ApiClientError(
        res.status,
        json.error?.code ?? null,
        json.error?.message ?? `HTTP ${res.status}`,
      );
    }
    return json.data;
  }
}
