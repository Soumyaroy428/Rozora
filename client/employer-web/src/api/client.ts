export interface EmployerStore {
  id: string;
  name: string;
  hubSlug: string;
  addressLine: string;
  geofenceRadiusM: number;
}

export interface StoreQrSeed {
  storeId: string;
  totpCode: string;
  stepSeconds: number;
  expiresAt: string;
}

export interface EmployerWallet {
  availablePaise: number;
  escrowPaise: number;
}

export interface EmployerShift {
  id: string;
  storeId: string;
  title: string;
  status: string;
  slotsTotal: number;
  slotsFilled: number;
}

export interface RosterEntry {
  bookingId: string;
  workerId: string;
  workerName: string;
  status: string;
}

export class EmployerApiError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'EmployerApiError';
  }
}

export class EmployerApiClient {
  private accessToken: string | null = null;

  constructor(
    private readonly baseUrl: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  setAccessToken(token: string | null): void {
    this.accessToken = token;
  }

  async listStores(): Promise<{ stores: EmployerStore[] }> {
    return this.request('/api/v1/employer/stores', { method: 'GET' });
  }

  async createStore(payload: {
    name: string;
    hubSlug: string;
    addressLine: string;
    lat: number;
    lng: number;
    geofenceRadiusM?: number;
  }): Promise<{ store: EmployerStore }> {
    return this.request('/api/v1/employer/stores', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getStoreQrSeed(storeId: string): Promise<StoreQrSeed> {
    return this.request(`/api/v1/employer/stores/${storeId}/qr-seed`, { method: 'GET' });
  }

  async getWallet(): Promise<EmployerWallet> {
    return this.request('/api/v1/employer/wallet', { method: 'GET' });
  }

  async createShift(payload: {
    storeId: string;
    title: string;
    hourlyWagePaise: number;
    slotsTotal: number;
    startAt: string;
    endAt: string;
  }): Promise<{ shift: EmployerShift }> {
    return this.request('/api/v1/shifts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async cancelShift(shiftId: string): Promise<{ shift: EmployerShift }> {
    return this.request(`/api/v1/shifts/${shiftId}/cancel`, { method: 'POST' });
  }

  async listShiftRoster(shiftId: string): Promise<{ roster: RosterEntry[] }> {
    return this.request(`/api/v1/shifts/${shiftId}/roster`, { method: 'GET' });
  }

  private async request<T>(path: string, init: RequestInit): Promise<T> {
    const headers = new Headers(init.headers);
    headers.set('content-type', 'application/json');
    if (this.accessToken) {
      headers.set('authorization', `Bearer ${this.accessToken}`);
    }

    const res = await this.fetchImpl(`${this.baseUrl}${path}`, { ...init, headers });
    const json = (await res.json()) as {
      success: boolean;
      data: T;
      error?: { code: string; message: string };
    };
    if (!res.ok || !json.success) {
      throw new EmployerApiError(
        res.status,
        json.error?.code ?? 'API_ERROR',
        json.error?.message ?? `Request failed with status ${res.status}`,
      );
    }
    return json.data;
  }
}
