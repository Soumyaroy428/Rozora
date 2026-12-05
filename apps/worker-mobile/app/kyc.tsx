import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { HttpClient } from '@rozora/api-client';
import { ROZORA_COLORS } from '@rozora/constants';

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';
const http = new HttpClient(API_BASE);

export default function WorkerKycScreen() {
  const [documentType, setDocumentType] = useState<'AADHAAR' | 'PAN'>('AADHAAR');
  const [documentNumber, setDocumentNumber] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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
        KYC Verification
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

      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
        {(['AADHAAR', 'PAN'] as const).map((type) => (
          <Pressable
            key={type}
            onPress={() => setDocumentType(type)}
            style={{
              flex: 1,
              padding: 10,
              borderRadius: 8,
              backgroundColor:
                documentType === type ? ROZORA_COLORS.primary : ROZORA_COLORS.surface,
              borderWidth: 1,
              borderColor: ROZORA_COLORS.border,
            }}
          >
            <Text
              style={{
                textAlign: 'center',
                fontWeight: '700',
                color: documentType === type ? '#FFFFFF' : ROZORA_COLORS.text,
              }}
            >
              {type}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={{ gap: 12 }}>
        <TextInput
          value={documentNumber}
          onChangeText={setDocumentNumber}
          placeholder={documentType === 'AADHAAR' ? '12-digit Aadhaar' : '10-char PAN'}
          style={{
            borderWidth: 1,
            borderColor: ROZORA_COLORS.border,
            padding: 12,
            borderRadius: 8,
          }}
        />
        <Pressable
          onPress={handleSubmitKyc}
          style={{ backgroundColor: ROZORA_COLORS.primary, padding: 14, borderRadius: 8 }}
        >
          <Text style={{ color: '#FFFFFF', textAlign: 'center', fontWeight: '700' }}>
            Submit KYC
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
