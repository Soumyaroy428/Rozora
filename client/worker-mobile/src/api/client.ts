export interface ApiResponse<T> {
  success: boolean;
  data: T;
  error?: {
    code: string;
    message: string;
  };
}

export class ApiClientError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

export interface WorkerUser {
  id: string;
  phone: string;
  role: 'WORKER' | 'EMPLOYER' | 'ADMIN';
  kycStatus: string;
}

export interface ShiftSummary {
  id: string;
  title: string;
  hourlyWagePaise: number;
  totalWagePaise: number;
  slotsTotal: number;
  slotsFilled: number;
  startAt: string;
  endAt: string;
}

export interface BookingSummary {
  id: string;
  shiftId: string;
  status: string;
  createdAt: string;
  shift?: ShiftSummary;
}

export interface PayoutSummary {
  id: string;
  amountPaise: number;
  status: string;
  utr: string | null;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export class RozoraApiClient {
  private accessToken: string | null = null;

  constructor(
    private readonly baseUrl: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  setAccessToken(token: string | null): void {
    this.accessToken = token;
  }

  async requestOtp(phone: string): Promise<{ message: string }> {
    return this.request('/api/v1/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify({ phone }),
    });
  }

  async verifyOtp(
    phone: string,
    otp: string,
  ): Promise<{ accessToken: string; refreshToken: string; user: WorkerUser }> {
    return this.request('/api/v1/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify({ phone, otp }),
    });
  }

  async getMe(): Promise<{ user: WorkerUser }> {
    return this.request('/api/v1/me', { method: 'GET' });
  }

  async discoverShifts(params: {
    lat: number;
    lng: number;
    radiusKm?: number;
  }): Promise<{ shifts: ShiftSummary[] }> {
    const query = new URLSearchParams({
      lat: String(params.lat),
      lng: String(params.lng),
      ...(params.radiusKm !== undefined ? { radiusKm: String(params.radiusKm) } : {}),
    });
    return this.request(`/api/v1/shifts/discover?${query.toString()}`, { method: 'GET' });
  }

  async claimShift(shiftId: string): Promise<{ booking: BookingSummary }> {
    return this.request(`/api/v1/shifts/${shiftId}/claim`, { method: 'POST' });
  }

  async listBookings(): Promise<{ bookings: BookingSummary[] }> {
    return this.request('/api/v1/bookings', { method: 'GET' });
  }

  async cancelBooking(bookingId: string): Promise<{ booking: BookingSummary }> {
    return this.request(`/api/v1/bookings/${bookingId}/cancel`, { method: 'POST' });
  }

  async requestSelfieUploadUrl(
    bookingId: string,
    contentType: 'image/jpeg' | 'image/png' | 'image/webp' = 'image/jpeg',
  ): Promise<{ objectKey: string; url: string; expiresAt: string }> {
    return this.request('/api/v1/attendance/selfie-upload-url', {
      method: 'POST',
      body: JSON.stringify({ bookingId, contentType }),
    });
  }

  async checkIn(
    bookingId: string,
    payload: { qrToken: string; lat: number; lng: number; selfieObjectKey: string },
  ): Promise<{ booking: BookingSummary }> {
    return this.request(`/api/v1/bookings/${bookingId}/check-in`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async checkOut(bookingId: string): Promise<{ booking: BookingSummary }> {
    return this.request(`/api/v1/bookings/${bookingId}/check-out`, { method: 'POST' });
  }

  async listPayouts(): Promise<{ payouts: PayoutSummary[] }> {
    return this.request('/api/v1/worker/payouts', { method: 'GET' });
  }

  async listNotifications(): Promise<{ notifications: NotificationItem[] }> {
    return this.request('/api/v1/notifications', { method: 'GET' });
  }

  private async request<T>(path: string, init: RequestInit): Promise<T> {
    const headers = new Headers(init.headers);
    headers.set('content-type', 'application/json');
    if (this.accessToken) {
      headers.set('authorization', `Bearer ${this.accessToken}`);
    }

    const res = await this.fetchImpl(`${this.baseUrl}${path}`, {
      ...init,
      headers,
    });

    const json = (await res.json()) as ApiResponse<T>;
    if (!res.ok || !json.success) {
      throw new ApiClientError(
        res.status,
        json.error?.code ?? 'API_ERROR',
        json.error?.message ?? `Request failed with status ${res.status}`,
      );
    }

    return json.data;
  }
}
