import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as SecureStore from 'expo-secure-store';
import { HttpClient } from '@rozora/api-client';
import { MOBILE_TYPOGRAPHY, mobileStyles, ROZORA_COLORS } from '../../src/theme';

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';
const http = new HttpClient(API_BASE);

export default function WorkerEarningsScreen() {
  const [amountInr, setAmountInr] = useState('400');
  const [upiVpa, setUpiVpa] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const insets = useSafeAreaInsets();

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
    <View style={[mobileStyles.safeArea, { paddingLeft: insets.left, paddingRight: insets.right }]}>
      <ScrollView contentContainerStyle={mobileStyles.scrollContent}>
        <Text style={MOBILE_TYPOGRAPHY.title}>Earnings &amp; Payouts</Text>

        {error && <Text style={mobileStyles.errorText}>{error}</Text>}
        {statusMsg && (
          <Text style={[mobileStyles.successText, MOBILE_TYPOGRAPHY.tabular]}>{statusMsg}</Text>
        )}
        {loading && <ActivityIndicator color={ROZORA_COLORS.primary} />}

        <View style={{ gap: 12 }}>
          <TextInput
            value={amountInr}
            onChangeText={setAmountInr}
            placeholder="Amount (INR)"
            keyboardType="numeric"
            accessibilityLabel="Withdrawal amount in INR"
            style={[mobileStyles.input, MOBILE_TYPOGRAPHY.tabular]}
          />
          <TextInput
            value={upiVpa}
            onChangeText={setUpiVpa}
            placeholder="UPI ID (e.g. worker@okaxis)"
            autoCapitalize="none"
            accessibilityLabel="UPI ID"
            style={mobileStyles.input}
          />
          <Pressable
            onPress={handleWithdraw}
            accessibilityRole="button"
            accessibilityLabel="Withdraw via UPI"
            style={[mobileStyles.buttonBase, mobileStyles.primaryButton]}
          >
            <Text style={mobileStyles.buttonTextLight}>Withdraw via UPI</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}
