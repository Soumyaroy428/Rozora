import {
  type EmployerApiClient,
  type EmployerShift,
  type EmployerStore,
  type EmployerWallet,
  type RosterEntry,
  type StoreQrSeed,
} from '../api/client.js';

export interface EmployerPortalState {
  stores: EmployerStore[];
  activeQrSeed: StoreQrSeed | null;
  wallet: EmployerWallet | null;
  shifts: EmployerShift[];
  roster: RosterEntry[];
  loading: boolean;
}

export class EmployerPortalStore {
  private state: EmployerPortalState = {
    stores: [],
    activeQrSeed: null,
    wallet: null,
    shifts: [],
    roster: [],
    loading: false,
  };

  constructor(private readonly apiClient: EmployerApiClient) {}

  getState(): EmployerPortalState {
    return { ...this.state };
  }

  async loadDashboard(): Promise<void> {
    this.state = { ...this.state, loading: true };
    const [{ stores }, wallet] = await Promise.all([
      this.apiClient.listStores(),
      this.apiClient.getWallet(),
    ]);
    this.state = { ...this.state, stores, wallet, loading: false };
  }

  async refreshQrSeed(storeId: string): Promise<StoreQrSeed> {
    const qrSeed = await this.apiClient.getStoreQrSeed(storeId);
    this.state = { ...this.state, activeQrSeed: qrSeed };
    return qrSeed;
  }

  async publishShift(payload: {
    storeId: string;
    title: string;
    hourlyWagePaise: number;
    slotsTotal: number;
    startAt: string;
    endAt: string;
  }): Promise<EmployerShift> {
    const { shift } = await this.apiClient.createShift(payload);
    this.state = { ...this.state, shifts: [shift, ...this.state.shifts] };
    return shift;
  }

  async loadRoster(shiftId: string): Promise<RosterEntry[]> {
    const { roster } = await this.apiClient.listShiftRoster(shiftId);
    this.state = { ...this.state, roster };
    return roster;
  }
}
