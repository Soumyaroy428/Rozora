import { type ApiEnvelope } from '@rozora/shared-types';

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
      throw new Error(json.error?.message ?? `HTTP ${res.status}`);
    }
    return json.data;
  }
}
