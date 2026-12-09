import { create } from 'zustand';
import { HttpClient } from '@rozora/api-client';
import { clearSessionTokens, logoutSession, saveSessionTokens } from '../lib/auth';

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';
const http = new HttpClient(API_BASE);

interface AuthState {
  phone: string;
  otp: string;
  step: 'phone' | 'otp' | 'authed';
  accessToken: string | null;
  loading: boolean;
  error: string | null;
  setPhone: (value: string) => void;
  setOtp: (value: string) => void;
  setStep: (value: 'phone' | 'otp' | 'authed') => void;
  setLoading: (value: boolean) => void;
  setError: (value: string | null) => void;
  requestOtp: () => Promise<void>;
  verifyOtp: () => Promise<boolean>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  phone: '+91',
  otp: '',
  step: 'phone',
  accessToken: null,
  loading: false,
  error: null,

  setPhone: (value) => set({ phone: value }),
  setOtp: (value) => set({ otp: value }),
  setStep: (value) => set({ step: value }),
  setLoading: (value) => set({ loading: value }),
  setError: (value) => set({ error: value }),

  requestOtp: async () => {
    const { phone } = get();
    set({ loading: true, error: null });
    try {
      await http.request('/api/v1/auth/otp/send', {
        method: 'POST',
        body: JSON.stringify({ phone: phone.trim(), role: 'WORKER' }),
      });
      set({ step: 'otp' });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to send OTP' });
    } finally {
      set({ loading: false });
    }
  },

  verifyOtp: async () => {
    const { phone, otp } = get();
    set({ loading: true, error: null });
    try {
      const res = await http.request<{ accessToken: string; refreshToken: string }>(
        '/api/v1/auth/otp/verify',
        {
          method: 'POST',
          body: JSON.stringify({ phone: phone.trim(), otp: otp.trim() }),
        },
      );
      await saveSessionTokens({
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
      });
      http.setToken(res.accessToken);
      set({ step: 'authed', accessToken: res.accessToken });
      return true;
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Invalid OTP' });
      return false;
    } finally {
      set({ loading: false });
    }
  },

  logout: async () => {
    await logoutSession(http);
    await clearSessionTokens();
    set({ step: 'phone', accessToken: null, phone: '+91', otp: '' });
  },
}));
