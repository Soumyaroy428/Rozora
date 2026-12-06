import { Link } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { HttpClient } from '@rozora/api-client';
import { ROZORA_COLORS } from '@rozora/constants';
import { phoneSchema } from '@rozora/validation';

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';
const http = new HttpClient(API_BASE);

interface NearbyShift {
  id: string;
  title: string;
  hourlyWagePaise: number;
  slotsTotal: number;
  slotsFilled: number;
}

export default function WorkerHomeScreen() {
  const [phone, setPhone] = useState('+91');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'phone' | 'otp' | 'shifts'>('phone');
  const [shifts, setShifts] = useState<NearbyShift[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRequestOtp() {
    setError(null);
    const parsed = phoneSchema.safeParse(phone.trim());
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid phone number');
      return;
    }
    setLoading(true);
    try {
      await http.request('/api/v1/auth/otp/request', {
        method: 'POST',
        body: JSON.stringify({ phone: parsed.data }),
      });
      setStep('otp');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp() {
    setError(null);
    setLoading(true);
    try {
      const res = await http.request<{ accessToken: string }>('/api/v1/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ phone: phone.trim(), otp: otp.trim() }),
      });
      await SecureStore.setItemAsync('rozora_access_token', res.accessToken);
      http.setToken(res.accessToken);
      setStep('shifts');
      await loadNearbyShifts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid OTP');
    } finally {
      setLoading(false);
    }
  }

  async function loadNearbyShifts() {
    setError(null);
    setLoading(true);
    try {
      const res = await http.request<{ shifts: NearbyShift[] }>(
        '/api/v1/shifts/nearby?lat=22.5726&lng=88.4320',
      );
      setShifts(res.shifts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load shifts');
    } finally {
      setLoading(false);
    }
  }

  async function handleClaim(shiftId: string) {
    setError(null);
    try {
      await http.request(`/api/v1/shifts/${shiftId}/claim`, { method: 'POST' });
      await loadNearbyShifts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to claim shift');
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: ROZORA_COLORS.background }}>
      <ScrollView
        contentContainerStyle={{
          padding: 20,
          backgroundColor: ROZORA_COLORS.background,
          flexGrow: 1,
        }}
      >
        <Text
          style={{ fontSize: 24, fontWeight: '800', color: ROZORA_COLORS.text, marginBottom: 16 }}
        >
          Rozora Worker
        </Text>

        {error && (
          <Text style={{ color: ROZORA_COLORS.danger, marginBottom: 12, fontWeight: '600' }}>
            {error}
          </Text>
        )}

        {loading && (
          <ActivityIndicator color={ROZORA_COLORS.primary} style={{ marginBottom: 12 }} />
        )}

        {step === 'phone' && (
          <View style={{ gap: 12 }}>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder="+919830011223"
              style={{
                borderWidth: 1,
                borderColor: ROZORA_COLORS.border,
                padding: 12,
                borderRadius: 8,
              }}
            />
            <Pressable
              onPress={handleRequestOtp}
              style={{
                backgroundColor: ROZORA_COLORS.primary,
                minHeight: 48,
                justifyContent: 'center',
                paddingHorizontal: 16,
                borderRadius: 8,
              }}
            >
              <Text style={{ color: '#FFFFFF', textAlign: 'center', fontWeight: '700' }}>
                Send OTP
              </Text>
            </Pressable>
          </View>
        )}

        {step === 'otp' && (
          <View style={{ gap: 12 }}>
            <TextInput
              value={otp}
              onChangeText={setOtp}
              placeholder="6-digit OTP"
              style={{
                borderWidth: 1,
                borderColor: ROZORA_COLORS.border,
                padding: 12,
                borderRadius: 8,
              }}
            />
            <Pressable
              onPress={handleVerifyOtp}
              style={{
                backgroundColor: ROZORA_COLORS.primary,
                minHeight: 48,
                justifyContent: 'center',
                paddingHorizontal: 16,
                borderRadius: 8,
              }}
            >
              <Text style={{ color: '#FFFFFF', textAlign: 'center', fontWeight: '700' }}>
                Verify &amp; Continue
              </Text>
            </Pressable>
          </View>
        )}

        {step === 'shifts' && (
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
              <Link href="/kyc" asChild>
                <Pressable
                  style={{
                    backgroundColor: ROZORA_COLORS.surface,
                    borderWidth: 1,
                    borderColor: ROZORA_COLORS.border,
                    borderRadius: 8,
                    minHeight: 48,
                    paddingHorizontal: 14,
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ color: ROZORA_COLORS.text, fontWeight: '600' }}>KYC</Text>
                </Pressable>
              </Link>
              <Link href="/attendance" asChild>
                <Pressable
                  style={{
                    backgroundColor: ROZORA_COLORS.surface,
                    borderWidth: 1,
                    borderColor: ROZORA_COLORS.border,
                    borderRadius: 8,
                    minHeight: 48,
                    paddingHorizontal: 14,
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ color: ROZORA_COLORS.text, fontWeight: '600' }}>Attendance</Text>
                </Pressable>
              </Link>
              <Link href="/earnings" asChild>
                <Pressable
                  style={{
                    backgroundColor: ROZORA_COLORS.surface,
                    borderWidth: 1,
                    borderColor: ROZORA_COLORS.border,
                    borderRadius: 8,
                    minHeight: 48,
                    paddingHorizontal: 14,
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ color: ROZORA_COLORS.text, fontWeight: '600' }}>Earnings</Text>
                </Pressable>
              </Link>
            </View>
            {shifts.map((s) => (
              <View
                key={s.id}
                style={{
                  backgroundColor: ROZORA_COLORS.surface,
                  padding: 16,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: ROZORA_COLORS.border,
                }}
              >
                <Text style={{ fontSize: 16, fontWeight: '700', color: ROZORA_COLORS.text }}>
                  {s.title}
                </Text>
                <Text style={{ color: ROZORA_COLORS.textMuted, marginVertical: 4 }}>
                  ₹{(s.hourlyWagePaise / 100).toFixed(2)}/hr • {s.slotsFilled}/{s.slotsTotal} filled
                </Text>
                <Pressable
                  onPress={() => handleClaim(s.id)}
                  style={{
                    backgroundColor: ROZORA_COLORS.success,
                    minHeight: 48,
                    justifyContent: 'center',
                    borderRadius: 8,
                    marginTop: 8,
                  }}
                >
                  <Text style={{ color: '#FFFFFF', textAlign: 'center', fontWeight: '700' }}>
                    Claim Shift
                  </Text>
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
