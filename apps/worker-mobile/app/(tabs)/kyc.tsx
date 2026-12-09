import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as SecureStore from 'expo-secure-store';
import { HttpClient } from '@rozora/api-client';
import { MOBILE_TYPOGRAPHY, mobileStyles, ROZORA_COLORS } from '../../src/theme';

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';
const http = new HttpClient(API_BASE);

export default function WorkerKycScreen() {
  const [documentType, setDocumentType] = useState<'AADHAAR' | 'PAN'>('AADHAAR');
  const [documentNumber, setDocumentNumber] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const insets = useSafeAreaInsets();

  async function handleSubmitKyc() {
    if (documentNumber.trim().length < 4) {
      setError('Enter a valid document number');
      return;
    }
    setError(null);
    setStatusMsg(null);
    setLoading(true);
    try {
      const token = await SecureStore.getItemAsync('rozora_access_token');
      if (token) http.setToken(token);

      await http.request('/api/v1/kyc/submit', {
        method: 'POST',
        body: JSON.stringify({
          documentType,
          documentNumber: documentNumber.trim(),
        }),
      });
      setStatusMsg('KYC submitted for admin review.');
      setDocumentNumber('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'KYC submission failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={[mobileStyles.safeArea, { paddingLeft: insets.left, paddingRight: insets.right }]}>
      <ScrollView contentContainerStyle={mobileStyles.scrollContent}>
        <Text style={MOBILE_TYPOGRAPHY.title}>KYC Verification</Text>

        {error && <Text style={mobileStyles.errorText}>{error}</Text>}
        {statusMsg && <Text style={mobileStyles.successText}>{statusMsg}</Text>}
        {loading && <ActivityIndicator color={ROZORA_COLORS.primary} />}

        <View style={{ flexDirection: 'row', gap: 10 }}>
          {(['AADHAAR', 'PAN'] as const).map((type) => {
            const active = documentType === type;
            return (
              <Pressable
                key={type}
                onPress={() => setDocumentType(type)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[
                  mobileStyles.buttonBase,
                  { flex: 1 },
                  active ? mobileStyles.primaryButton : mobileStyles.secondaryButton,
                ]}
              >
                <Text style={active ? mobileStyles.buttonTextLight : mobileStyles.buttonTextDark}>
                  {type}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={{ gap: 12 }}>
          <TextInput
            value={documentNumber}
            onChangeText={setDocumentNumber}
            placeholder={documentType === 'AADHAAR' ? '12-digit Aadhaar' : '10-char PAN'}
            accessibilityLabel="Document number"
            style={[mobileStyles.input, MOBILE_TYPOGRAPHY.tabular]}
          />
          <Pressable
            onPress={handleSubmitKyc}
            accessibilityRole="button"
            accessibilityLabel="Submit KYC"
            style={[mobileStyles.buttonBase, mobileStyles.primaryButton]}
          >
            <Text style={mobileStyles.buttonTextLight}>Submit KYC</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}
