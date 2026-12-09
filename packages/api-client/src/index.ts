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

export class HttpClient {
  private token: string | null = null;

  constructor(private readonly baseUrl: string) {}

  setToken(token: string | null): void {
    this.token = token;
  }

  async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    headers.set('content-type', 'application/json');
    if (this.token) {
      headers.set('authorization', `Bearer ${this.token}`);
    }
    const res = await fetch(`${this.baseUrl}${path}`, { ...init, headers });
    const json = (await res.json()) as ApiEnvelope<T>;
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
