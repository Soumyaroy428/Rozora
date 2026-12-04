import {
  type NotificationItem,
  type PayoutSummary,
  type RozoraApiClient,
} from '../../api/client.js';

export interface EarningsState {
  payouts: PayoutSummary[];
  notifications: NotificationItem[];
  loading: boolean;
  error: string | null;
}

export class EarningsStore {
  private state: EarningsState = {
    payouts: [],
    notifications: [],
    loading: false,
    error: null,
  };

  constructor(private readonly apiClient: RozoraApiClient) {}

  getState(): EarningsState {
    return { ...this.state };
  }

  async loadPayouts(): Promise<PayoutSummary[]> {
    this.state = { ...this.state, loading: true, error: null };
    try {
      const { payouts } = await this.apiClient.listPayouts();
      this.state = { ...this.state, payouts, loading: false };
      return payouts;
    } catch (err) {
      this.state = {
        ...this.state,
        loading: false,
        error: err instanceof Error ? err.message : 'Failed to load payouts',
      };
      throw err;
    }
  }

  async loadNotifications(): Promise<NotificationItem[]> {
    const { notifications } = await this.apiClient.listNotifications();
    this.state = { ...this.state, notifications };
    return notifications;
  }

  markNotificationRead(notificationId: string): void {
    this.state = {
      ...this.state,
      notifications: this.state.notifications.map((n) =>
        n.id === notificationId ? { ...n, read: true } : n,
      ),
    };
  }
}
