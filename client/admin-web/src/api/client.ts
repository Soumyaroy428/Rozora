export interface PendingKycItem {
  userId: string;
  phone: string;
  kycStatus: string;
  submittedAt: string;
}

export interface AdminDisputeItem {
  id: string;
  bookingId: string;
  reason: string;
  status: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorType: string;
  action: string;
  targetId: string | null;
  createdAt: string;
}

export class AdminApiError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'AdminApiError';
  }
}

export class AdminApiClient {
  private accessToken: string | null = null;

  constructor(
    private readonly baseUrl: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  setAccessToken(token: string | null): void {
    this.accessToken = token;
  }

  async listPendingKyc(): Promise<{ items: PendingKycItem[] }> {
    return this.request('/api/v1/admin/kyc/pending', { method: 'GET' });
  }

  async reviewKyc(
    userId: string,
    decision: 'VERIFIED' | 'REJECTED',
  ): Promise<{ user: { id: string; kycStatus: string } }> {
    return this.request(`/api/v1/admin/kyc/${userId}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision }),
    });
  }

  async listDisputes(): Promise<{ disputes: AdminDisputeItem[] }> {
    return this.request('/api/v1/admin/disputes', { method: 'GET' });
  }

  async resolveDispute(
    disputeId: string,
    payload: { resolution: 'RESOLVED' | 'REJECTED'; penaltyPoints?: number },
  ): Promise<{ dispute: AdminDisputeItem }> {
    return this.request(`/api/v1/admin/disputes/${disputeId}/resolve`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async listAuditLogs(): Promise<{ logs: AuditLogEntry[] }> {
    return this.request('/api/v1/admin/audit-logs', { method: 'GET' });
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
      throw new AdminApiError(
        res.status,
        json.error?.code ?? 'API_ERROR',
        json.error?.message ?? `Request failed with status ${res.status}`,
      );
    }
    return json.data;
  }
}
