import { create } from 'zustand';
import * as Location from 'expo-location';
import * as SecureStore from 'expo-secure-store';
import { HttpClient } from '@rozora/api-client';

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';
const http = new HttpClient(API_BASE);

interface Coords {
  lat: number;
  lng: number;
}

interface AttendanceState {
  bookingId: string;
  qrToken: string;
  coords: Coords | null;
  statusMsg: string | null;
  error: string | null;
  loading: boolean;
  setBookingId: (value: string) => void;
  setQrToken: (value: string) => void;
  setCoords: (value: Coords | null) => void;
  setStatusMsg: (value: string | null) => void;
  setError: (value: string | null) => void;
  setLoading: (value: boolean) => void;
  captureGps: () => Promise<void>;
  checkIn: () => Promise<void>;
  checkOut: () => Promise<void>;
}

export const useAttendanceStore = create<AttendanceState>((set, get) => ({
  bookingId: '',
  qrToken: '',
  coords: null,
  statusMsg: null,
  error: null,
  loading: false,

  setBookingId: (value) => set({ bookingId: value }),
  setQrToken: (value) => set({ qrToken: value }),
  setCoords: (value) => set({ coords: value }),
  setStatusMsg: (value) => set({ statusMsg: value }),
  setError: (value) => set({ error: value }),
  setLoading: (value) => set({ loading: value }),

  captureGps: async () => {
    set({ error: null });
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      set({ error: 'Location permission is required for check-in' });
      return;
    }
    const pos = await Location.getCurrentPositionAsync({});
    set({ coords: { lat: pos.coords.latitude, lng: pos.coords.longitude } });
  },

  checkIn: async () => {
    const { bookingId, qrToken, coords } = get();
    if (!bookingId.trim() || qrToken.trim().length !== 6 || !coords) {
      set({ error: 'Enter booking ID, 6-digit QR code, and capture GPS first' });
      return;
    }
    set({ loading: true, error: null });
    try {
      const token = await SecureStore.getItemAsync('rozora_access_token');
      if (token) http.setToken(token);

      const selfieRes = await http.request<{ objectKey: string }>(
        '/api/v1/attendance/selfie-upload-url',
        {
          method: 'POST',
          body: JSON.stringify({ bookingId: bookingId.trim(), contentType: 'image/jpeg' }),
        },
      );

      await http.request(`/api/v1/bookings/${bookingId.trim()}/check-in`, {
        method: 'POST',
        body: JSON.stringify({
          qrToken: qrToken.trim(),
          lat: coords.lat,
          lng: coords.lng,
          selfieObjectKey: selfieRes.objectKey,
        }),
      });
      set({ statusMsg: 'Checked in successfully' });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Check-in failed' });
    } finally {
      set({ loading: false });
    }
  },

  checkOut: async () => {
    const { bookingId } = get();
    if (!bookingId.trim()) {
      set({ error: 'Enter booking ID' });
      return;
    }
    set({ loading: true, error: null });
    try {
      const token = await SecureStore.getItemAsync('rozora_access_token');
      if (token) http.setToken(token);

      await http.request(`/api/v1/bookings/${bookingId.trim()}/check-out`, {
        method: 'POST',
      });
      set({ statusMsg: 'Checked out — shift completed' });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Check-out failed' });
    } finally {
      set({ loading: false });
    }
  },
}));
