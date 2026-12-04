import { type BookingSummary, type RozoraApiClient, type ShiftSummary } from '../../api/client.js';

export interface MarketplaceState {
  shifts: ShiftSummary[];
  selectedShift: ShiftSummary | null;
  bookings: BookingSummary[];
  loading: boolean;
  error: string | null;
}

export class MarketplaceStore {
  private state: MarketplaceState = {
    shifts: [],
    selectedShift: null,
    bookings: [],
    loading: false,
    error: null,
  };

  constructor(private readonly apiClient: RozoraApiClient) {}

  getState(): MarketplaceState {
    return { ...this.state };
  }

  async searchNearby(params: {
    lat: number;
    lng: number;
    radiusKm?: number;
  }): Promise<ShiftSummary[]> {
    this.state = { ...this.state, loading: true, error: null };
    try {
      const { shifts } = await this.apiClient.discoverShifts(params);
      this.state = { ...this.state, shifts, loading: false };
      return shifts;
    } catch (err) {
      this.state = {
        ...this.state,
        loading: false,
        error: err instanceof Error ? err.message : 'Failed to discover shifts',
      };
      throw err;
    }
  }

  selectShift(shiftId: string): ShiftSummary | null {
    const found = this.state.shifts.find((s) => s.id === shiftId) ?? null;
    this.state = { ...this.state, selectedShift: found };
    return found;
  }

  async claimShift(shiftId: string): Promise<BookingSummary> {
    this.state = { ...this.state, loading: true, error: null };
    try {
      const { booking } = await this.apiClient.claimShift(shiftId);
      this.state = {
        ...this.state,
        loading: false,
        bookings: [booking, ...this.state.bookings],
        shifts: this.state.shifts.map((s) =>
          s.id === shiftId ? { ...s, slotsFilled: Math.min(s.slotsTotal, s.slotsFilled + 1) } : s,
        ),
      };
      return booking;
    } catch (err) {
      this.state = {
        ...this.state,
        loading: false,
        error: err instanceof Error ? err.message : 'Failed to claim shift',
      };
      throw err;
    }
  }

  async loadBookings(): Promise<BookingSummary[]> {
    this.state = { ...this.state, loading: true, error: null };
    try {
      const { bookings } = await this.apiClient.listBookings();
      this.state = { ...this.state, bookings, loading: false };
      return bookings;
    } catch (err) {
      this.state = {
        ...this.state,
        loading: false,
        error: err instanceof Error ? err.message : 'Failed to load bookings',
      };
      throw err;
    }
  }

  async cancelBooking(bookingId: string): Promise<BookingSummary> {
    const { booking } = await this.apiClient.cancelBooking(bookingId);
    this.state = {
      ...this.state,
      bookings: this.state.bookings.map((b) => (b.id === bookingId ? booking : b)),
    };
    return booking;
  }
}
