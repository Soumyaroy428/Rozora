import { type BookingSummary, type RozoraApiClient } from '../../api/client.js';

export interface AttendanceState {
  activeBooking: BookingSummary | null;
  lastSelfieKey: string | null;
  submitting: boolean;
  error: string | null;
}

export class AttendanceStore {
  private state: AttendanceState = {
    activeBooking: null,
    lastSelfieKey: null,
    submitting: false,
    error: null,
  };

  constructor(private readonly apiClient: RozoraApiClient) {}

  getState(): AttendanceState {
    return { ...this.state };
  }

  async prepareSelfieUpload(bookingId: string): Promise<{ objectKey: string; url: string }> {
    const res = await this.apiClient.requestSelfieUploadUrl(bookingId, 'image/jpeg');
    this.state = { ...this.state, lastSelfieKey: res.objectKey };
    return { objectKey: res.objectKey, url: res.url };
  }

  async checkIn(
    bookingId: string,
    input: { qrToken: string; lat: number; lng: number; selfieObjectKey: string },
  ): Promise<BookingSummary> {
    this.state = { ...this.state, submitting: true, error: null };
    try {
      const { booking } = await this.apiClient.checkIn(bookingId, input);
      this.state = { ...this.state, activeBooking: booking, submitting: false };
      return booking;
    } catch (err) {
      this.state = {
        ...this.state,
        submitting: false,
        error: err instanceof Error ? err.message : 'Check-in failed',
      };
      throw err;
    }
  }

  async checkOut(bookingId: string): Promise<BookingSummary> {
    this.state = { ...this.state, submitting: true, error: null };
    try {
      const { booking } = await this.apiClient.checkOut(bookingId);
      this.state = { ...this.state, activeBooking: booking, submitting: false };
      return booking;
    } catch (err) {
      this.state = {
        ...this.state,
        submitting: false,
        error: err instanceof Error ? err.message : 'Check-out failed',
      };
      throw err;
    }
  }
}
