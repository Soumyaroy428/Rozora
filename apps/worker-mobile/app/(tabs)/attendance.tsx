import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getCurrentPositionOnce } from '../../src/lib/location';
import * as SecureStore from 'expo-secure-store';
import { HttpClient } from '@rozora/api-client';
import { MOBILE_TYPOGRAPHY, mobileStyles, ROZORA_COLORS } from '../../src/theme';

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';
const http = new HttpClient(API_BASE);

export default function WorkerAttendanceScreen() {
  const [bookingId, setBookingId] = useState('');
  const [qrToken, setQrToken] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const insets = useSafeAreaInsets();

  async function captureGps() {
    setError(null);
    // User tapped Capture GPS after the button explained geofence verification,
    // so the system prompt may fire now (CP-62 shared foreground-only helper).
    const result = await getCurrentPositionOnce({ requestIfNeeded: true });
    if (result.kind === 'ready') {
      setCoords(result.position);
    } else if (result.kind === 'denied') {
      setError(
        result.canAskAgain
          ? 'Location permission is required for check-in'
          : 'Location permission is off. Enable it for Rozora Worker in Settings, then capture GPS again.',
      );
    } else if (result.kind === 'services-off') {
      setError('Location services are off. Turn on device location, then capture GPS again.');
    } else {
      setError('Could not get your current location. Check your connection and try again.');
    }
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
    <View style={[mobileStyles.safeArea, { paddingLeft: insets.left, paddingRight: insets.right }]}>
      <ScrollView contentContainerStyle={mobileStyles.scrollContent}>
        <Text style={MOBILE_TYPOGRAPHY.title}>Shift Attendance</Text>

        {error && <Text style={mobileStyles.errorText}>{error}</Text>}
        {statusMsg && <Text style={mobileStyles.successText}>{statusMsg}</Text>}
        {loading && <ActivityIndicator color={ROZORA_COLORS.primary} />}

        <View style={{ gap: 12 }}>
          <TextInput
            value={bookingId}
            onChangeText={setBookingId}
            placeholder="Booking UUID"
            accessibilityLabel="Booking UUID"
            style={mobileStyles.input}
          />
          <TextInput
            value={qrToken}
            onChangeText={setQrToken}
            placeholder="6-digit Store QR Code"
            keyboardType="number-pad"
            accessibilityLabel="6-digit Store QR Code"
            style={[mobileStyles.input, MOBILE_TYPOGRAPHY.tabular]}
          />
          <Pressable
            onPress={captureGps}
            accessibilityRole="button"
            accessibilityLabel="Capture GPS coordinates"
            style={[mobileStyles.buttonBase, mobileStyles.primaryDarkButton]}
          >
            <Text style={[mobileStyles.buttonTextLight, MOBILE_TYPOGRAPHY.tabular]}>
              {coords ? `GPS: ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}` : 'Capture GPS'}
            </Text>
          </Pressable>
          <Pressable
            onPress={handleCheckIn}
            accessibilityRole="button"
            accessibilityLabel="Check In"
            style={[mobileStyles.buttonBase, mobileStyles.primaryButton]}
          >
            <Text style={mobileStyles.buttonTextLight}>Check In</Text>
          </Pressable>
          <Pressable
            onPress={handleCheckOut}
            accessibilityRole="button"
            accessibilityLabel="Check Out"
            style={[mobileStyles.buttonBase, mobileStyles.successButton]}
          >
            <Text style={mobileStyles.buttonTextLight}>Check Out</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}
