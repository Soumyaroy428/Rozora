import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import * as Location from 'expo-location';
import * as SecureStore from 'expo-secure-store';
import { HttpClient } from '@rozora/api-client';
import { ROZORA_COLORS } from '@rozora/constants';

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';
const http = new HttpClient(API_BASE);

export default function WorkerAttendanceScreen() {
  const [bookingId, setBookingId] = useState('');
  const [qrToken, setQrToken] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function captureGps() {
    setError(null);
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      setError('Location permission is required for check-in');
      return;
    }
    const pos = await Location.getCurrentPositionAsync({});
    setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
  }

  async function handleCheckIn() {
    if (!bookingId.trim() || qrToken.trim().length !== 6 || !coords) {
      setError('Enter booking ID, 6-digit QR code, and capture GPS first');
      return;
    }
    setError(null);
    setLoading(true);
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
      setStatusMsg('Checked in successfully');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check-in failed');
    } finally {
      setLoading(false);
    }
  }

  async function handleCheckOut() {
    if (!bookingId.trim()) {
      setError('Enter booking ID');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const token = await SecureStore.getItemAsync('rozora_access_token');
      if (token) http.setToken(token);

      await http.request(`/api/v1/bookings/${bookingId.trim()}/check-out`, { method: 'POST' });
      setStatusMsg('Checked out — shift completed');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check-out failed');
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
        Shift Attendance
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
          value={bookingId}
          onChangeText={setBookingId}
          placeholder="Booking UUID"
          style={{
            borderWidth: 1,
            borderColor: ROZORA_COLORS.border,
            padding: 12,
            borderRadius: 8,
          }}
        />
        <TextInput
          value={qrToken}
          onChangeText={setQrToken}
          placeholder="6-digit Store QR Code"
          keyboardType="number-pad"
          style={{
            borderWidth: 1,
            borderColor: ROZORA_COLORS.border,
            padding: 12,
            borderRadius: 8,
          }}
        />
        <Pressable
          onPress={captureGps}
          style={{ backgroundColor: ROZORA_COLORS.primaryDark, padding: 12, borderRadius: 8 }}
        >
          <Text style={{ color: '#FFFFFF', textAlign: 'center', fontWeight: '700' }}>
            {coords ? `GPS: ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}` : 'Capture GPS'}
          </Text>
        </Pressable>
        <Pressable
          onPress={handleCheckIn}
          style={{ backgroundColor: ROZORA_COLORS.primary, padding: 14, borderRadius: 8 }}
        >
          <Text style={{ color: '#FFFFFF', textAlign: 'center', fontWeight: '700' }}>Check In</Text>
        </Pressable>
        <Pressable
          onPress={handleCheckOut}
          style={{ backgroundColor: ROZORA_COLORS.success, padding: 14, borderRadius: 8 }}
        >
          <Text style={{ color: '#FFFFFF', textAlign: 'center', fontWeight: '700' }}>
            Check Out
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
