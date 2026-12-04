import {
  type AdminApiClient,
  type AdminDisputeItem,
  type AuditLogEntry,
  type PendingKycItem,
} from '../api/client.js';

export interface AdminConsoleState {
  pendingKyc: PendingKycItem[];
  disputes: AdminDisputeItem[];
  auditLogs: AuditLogEntry[];
  loading: boolean;
}

export class AdminConsoleStore {
  private state: AdminConsoleState = {
    pendingKyc: [],
    disputes: [],
    auditLogs: [],
    loading: false,
  };

  constructor(private readonly apiClient: AdminApiClient) {}

  getState(): AdminConsoleState {
    return { ...this.state };
  }

  async loadQueues(): Promise<void> {
    this.state = { ...this.state, loading: true };
    const [{ items }, { disputes }, { logs }] = await Promise.all([
      this.apiClient.listPendingKyc(),
      this.apiClient.listDisputes(),
      this.apiClient.listAuditLogs(),
    ]);
    this.state = {
      pendingKyc: items,
      disputes,
      auditLogs: logs,
      loading: false,
    };
  }

  async approveKyc(userId: string): Promise<void> {
    await this.apiClient.reviewKyc(userId, 'VERIFIED');
    this.state = {
      ...this.state,
      pendingKyc: this.state.pendingKyc.filter((k) => k.userId !== userId),
    };
  }

  async resolveDispute(
    disputeId: string,
    resolution: 'RESOLVED' | 'REJECTED',
    penaltyPoints?: number,
  ): Promise<AdminDisputeItem> {
    const { dispute } = await this.apiClient.resolveDispute(disputeId, {
      resolution,
      ...(penaltyPoints !== undefined ? { penaltyPoints } : {}),
    });
    this.state = {
      ...this.state,
      disputes: this.state.disputes.map((d) => (d.id === disputeId ? dispute : d)),
    };
    return dispute;
  }
}
