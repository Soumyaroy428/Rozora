import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { HttpClient } from '@rozora/api-client';

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';
const http = new HttpClient(API_BASE);

interface Payout {
  id: string;
  amountPaise: number;
  status: string;
  utr: string | null;
  createdAt: string;
}

interface Notification {
  id: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

interface EarningsState {
  amountInr: string;
  upiVpa: string;
  payouts: Payout[];
  notifications: Notification[];
  statusMsg: string | null;
  error: string | null;
  loading: boolean;
  setAmountInr: (value: string) => void;
  setUpiVpa: (value: string) => void;
  setStatusMsg: (value: string | null) => void;
  setError: (value: string | null) => void;
  setLoading: (value: boolean) => void;
  withdraw: () => Promise<void>;
  loadPayouts: () => Promise<void>;
  loadNotifications: () => Promise<void>;
}

export const useEarningsStore = create<EarningsState>((set, get) => ({
  amountInr: '400',
  upiVpa: '',
  payouts: [],
  notifications: [],
  statusMsg: null,
  error: null,
  loading: false,

  setAmountInr: (value) => set({ amountInr: value }),
  setUpiVpa: (value) => set({ upiVpa: value }),
  setStatusMsg: (value) => set({ statusMsg: value }),
  setError: (value) => set({ error: value }),
  setLoading: (value) => set({ loading: value }),

  withdraw: async () => {
    const { amountInr, upiVpa } = get();
    const amountNum = Number(amountInr);
    if (!upiVpa.includes('@') || !Number.isFinite(amountNum) || amountNum <= 0) {
      set({ error: 'Enter a valid UPI ID (e.g. name@upi) and positive amount' });
      return;
    }
    set({ loading: true, error: null, statusMsg: null });
    try {
      const token = await SecureStore.getItemAsync('rozora_access_token');
      if (token) http.setToken(token);

      await http.request('/api/v1/worker/payouts/withdraw', {
        method: 'POST',
        body: JSON.stringify({
          amountPaise: Math.round(amountNum * 100),
          upiVpa: upiVpa.trim(),
        }),
      });
      set({
        statusMsg: `Withdrawal of ₹${amountNum.toFixed(2)} queued to ${upiVpa.trim()}`,
        upiVpa: '',
      });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Withdrawal failed' });
    } finally {
      set({ loading: false });
    }
  },

  loadPayouts: async () => {
    set({ loading: true, error: null });
    try {
      const token = await SecureStore.getItemAsync('rozora_access_token');
      if (token) http.setToken(token);
      const res = await http.request<{ payouts: Payout[] }>('/api/v1/worker/payouts');
      set({ payouts: res.payouts });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to load payouts' });
    } finally {
      set({ loading: false });
    }
  },

  loadNotifications: async () => {
    set({ loading: true, error: null });
    try {
      const token = await SecureStore.getItemAsync('rozora_access_token');
      if (token) http.setToken(token);
      const res = await http.request<{ notifications: Notification[] }>('/api/v1/notifications');
      set({ notifications: res.notifications });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to load notifications' });
    } finally {
      set({ loading: false });
    }
  },
}));
