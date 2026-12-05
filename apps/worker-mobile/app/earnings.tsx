import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { HttpClient } from '@rozora/api-client';
import { ROZORA_COLORS } from '@rozora/constants';

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';
const http = new HttpClient(API_BASE);

export default function WorkerEarningsScreen() {
  const [amountInr, setAmountInr] = useState('400');
  const [upiVpa, setUpiVpa] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleWithdraw() {
    const amountNum = Number(amountInr);
    if (!upiVpa.includes('@') || !Number.isFinite(amountNum) || amountNum <= 0) {
      setError('Enter a valid UPI ID (e.g. name@upi) and positive amount');
      return;
    }
    setError(null);
    setStatusMsg(null);
    setLoading(true);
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
      setStatusMsg(`Withdrawal of ₹${amountNum.toFixed(2)} queued to ${upiVpa.trim()}`);
      setUpiVpa('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Withdrawal failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView
      contentContainerStyle={{
        padding: 20,
        backgroundColor: ROZORA_COLORS.background,
        flexGrow: 1,
      }}
    >
      <Text
        style={{ fontSize: 22, fontWeight: '800', color: ROZORA_COLORS.text, marginBottom: 16 }}
      >
        Earnings &amp; Payouts
      </Text>

      {error && (
        <Text style={{ color: ROZORA_COLORS.danger, marginBottom: 12, fontWeight: '600' }}>
          {error}
        </Text>
      )}
      {statusMsg && (
        <Text style={{ color: ROZORA_COLORS.success, marginBottom: 12, fontWeight: '600' }}>
          {statusMsg}
        </Text>
      )}
      {loading && <ActivityIndicator color={ROZORA_COLORS.primary} style={{ marginBottom: 12 }} />}

      <View style={{ gap: 12 }}>
        <TextInput
          value={amountInr}
          onChangeText={setAmountInr}
          placeholder="Amount (INR)"
          keyboardType="numeric"
          style={{
            borderWidth: 1,
            borderColor: ROZORA_COLORS.border,
            padding: 12,
            borderRadius: 8,
          }}
        />
        <TextInput
          value={upiVpa}
          onChangeText={setUpiVpa}
          placeholder="UPI ID (e.g. worker@okaxis)"
          autoCapitalize="none"
          style={{
            borderWidth: 1,
            borderColor: ROZORA_COLORS.border,
            padding: 12,
            borderRadius: 8,
          }}
        />
        <Pressable
          onPress={handleWithdraw}
          style={{ backgroundColor: ROZORA_COLORS.primary, padding: 14, borderRadius: 8 }}
        >
          <Text style={{ color: '#FFFFFF', textAlign: 'center', fontWeight: '700' }}>
            Withdraw via UPI
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
