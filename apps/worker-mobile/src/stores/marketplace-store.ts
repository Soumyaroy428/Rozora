import { create } from 'zustand';
import { HttpClient } from '@rozora/api-client';
import { claimShift as claimShiftRequest, describeClaimError } from '../lib/booking';

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';
const http = new HttpClient(API_BASE);

interface NearbyShift {
  id: string;
  title: string;
  hourlyWagePaise: number;
  slotsTotal: number;
  slotsFilled: number;
}

interface Booking {
  id: string;
  shiftId: string;
  status: string;
  createdAt: string;
}

interface MarketplaceState {
  shifts: NearbyShift[];
  bookings: Booking[];
  loading: boolean;
  error: string | null;
  setLoading: (value: boolean) => void;
  setError: (value: string | null) => void;
  loadNearbyShifts: (lat: number, lng: number) => Promise<void>;
  claimShift: (shiftId: string, lat?: number, lng?: number) => Promise<void>;
  loadBookings: () => Promise<void>;
}

export const useMarketplaceStore = create<MarketplaceState>((set, get) => ({
  shifts: [],
  bookings: [],
  loading: false,
  error: null,

  setLoading: (value) => set({ loading: value }),
  setError: (value) => set({ error: value }),

  loadNearbyShifts: async (lat: number, lng: number) => {
    set({ loading: true, error: null });
    try {
      const res = await http.request<{ shifts: NearbyShift[] }>(
        `/api/v1/shifts/nearby?lat=${lat}&lng=${lng}`,
      );
      set({ shifts: res.shifts });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to load shifts' });
    } finally {
      set({ loading: false });
    }
  },

  claimShift: async (shiftId: string, lat?: number, lng?: number) => {
    set({ loading: true, error: null });
    try {
      await claimShiftRequest(http, shiftId);
      if (typeof lat === 'number' && typeof lng === 'number') {
        await get().loadNearbyShifts(lat, lng);
      }
    } catch (err) {
      set({ error: describeClaimError(err) });
    } finally {
      set({ loading: false });
    }
  },

  loadBookings: async () => {
    set({ loading: true, error: null });
    try {
      const res = await http.request<{ bookings: Booking[] }>('/api/v1/bookings');
      set({ bookings: res.bookings });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to load bookings' });
    } finally {
      set({ loading: false });
    }
  },
}));
