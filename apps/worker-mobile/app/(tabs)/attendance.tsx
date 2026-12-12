import { zodResolver } from '@hookform/resolvers/zod';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { z } from 'zod';
import { ApiClientError, HttpClient } from '@rozora/api-client';
import { clearSessionTokens, getAccessToken, refreshSession } from '../../src/lib/auth';
import { getCurrentPositionOnce } from '../../src/lib/location';
import { extractQrToken } from '../../src/lib/qrScan';
import { notifySessionInvalidated } from '../../src/lib/session';
import { MOBILE_TYPOGRAPHY, mobileStyles, ROZORA_COLORS } from '../../src/theme';

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';
const http = new HttpClient(API_BASE);

/**
 * Shift check-in screen (CP-71) — BLOCKED submit, verified preparation flow.
 *
 * Backend reality (verified in `server/api`):
 * - `AttendanceService.checkIn(workerId, bookingId, { qrToken, lat, lng,
 *   selfieObjectKey })` exists and enforces: booking exists (404), owner-only
 *   (403), CONFIRMED-only (409), QR TOTP verify+consume, PostGIS geofence.
 * - BUT no HTTP route exposes it: `registerAttendanceRoutes` only registers
 *   selfie signed-URL endpoints; `POST /api/v1/bookings/:id/check-in` returns
 *   404 today. Previous code called that route and showed local success —
 *   removed. Check-In is therefore disabled with honest BLOCKED copy until
 *   the backend route is registered (backend fix, not a frontend invention).
 * - Real preparation steps wired here: CONFIRMED booking picker from
 *   `GET /api/v1/bookings`, typed 6-digit QR (CP-72 adds scanning), CP-62
 *   foreground GPS capture, and real signed selfie upload URL request
 *   (`POST /api/v1/attendance/selfie-upload-url`). Check-out likewise has no
 *   route yet (CP-75) and is not faked.
 * - Attendance is NEVER marked locally as final: only a future server
 *   response can confirm check-in (CP-74).
 */
interface WorkerBooking {
  id: string;
  status: string;
  shift: {
    id: string;
    title: string;
    startTime: string;
    endTime: string;
    store: { id: string; name: string; hubSlug: string };
  } | null;
}

const checkInFormSchema = z.object({
  qrToken: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code shown at the store'),
});

type CheckInFormValues = z.infer<typeof checkInFormSchema>;

function formatShiftTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export default function WorkerAttendanceScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [bookings, setBookings] = useState<WorkerBooking[]>([]);
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [preparedKey, setPreparedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const scanHandledRef = useRef(false);

  useEffect(() => {
    if (scannerOpen) {
      scanHandledRef.current = false;
    }
  }, [scannerOpen]);

  const form = useForm<CheckInFormValues>({
    resolver: zodResolver(checkInFormSchema),
    defaultValues: { qrToken: '' },
    mode: 'onBlur',
  });

  const handleSessionExpired = useCallback(async () => {
    await clearSessionTokens();
    notifySessionInvalidated();
    router.replace('/sign-in');
  }, [router]);

  /** Runs `fn` with the stored access token; on 401 refreshes once and retries. */
  const withAuthRetry = useCallback(async <T,>(fn: () => Promise<T>): Promise<T> => {
    const token = await getAccessToken();
    if (token) http.setToken(token);
    try {
      return await fn();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        const refreshed = await refreshSession();
        if (!refreshed) throw err;
        http.setToken(refreshed.accessToken);
        return fn();
      }
      throw err;
    }
  }, []);

  const loadBookings = useCallback(async () => {
    setError(null);
    setLoadingBookings(true);
    try {
      const res = await withAuthRetry(() =>
        http.request<{ bookings: WorkerBooking[] }>('/api/v1/bookings'),
      );
      const confirmed = res.bookings.filter((booking) => booking.status === 'CONFIRMED');
      setBookings(confirmed);
      setSelectedBookingId((prev) =>
        prev && confirmed.some((booking) => booking.id === prev)
          ? prev
          : (confirmed[0]?.id ?? null),
      );
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        await handleSessionExpired();
        return;
      }
      setError(err instanceof Error ? err.message : 'Failed to load your confirmed shifts');
    } finally {
      setLoadingBookings(false);
    }
  }, [handleSessionExpired, withAuthRetry]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  async function captureGps() {
    setGpsError(null);
    setPreparedKey(null);
    setLocating(true);
    try {
      // User tapped Capture GPS after the button explained geofence verification,
      // so the system prompt may fire now (CP-62 shared foreground-only helper).
      const result = await getCurrentPositionOnce({ requestIfNeeded: true });
      if (result.kind === 'ready') {
        setCoords(result.position);
      } else if (result.kind === 'denied') {
        setGpsError(
          result.canAskAgain
            ? 'Location permission is required for check-in'
            : 'Location permission is off. Enable it for Rozora Worker in Settings, then capture GPS again.',
        );
      } else if (result.kind === 'services-off') {
        setGpsError('Location services are off. Turn on device location, then capture GPS again.');
      } else {
        setGpsError('Could not get your current location. Check your connection and try again.');
      }
    } finally {
      setLocating(false);
    }
  }

  async function handlePrepareCheckIn(_values: CheckInFormValues) {
    if (!selectedBookingId || !coords || preparing) return;
    setError(null);
    setPreparedKey(null);
    setPreparing(true);
    try {
      const selfieRes = await withAuthRetry(() =>
        http.request<{ objectKey: string }>('/api/v1/attendance/selfie-upload-url', {
          method: 'POST',
          body: JSON.stringify({ bookingId: selectedBookingId, contentType: 'image/jpeg' }),
        }),
      );
      setPreparedKey(selfieRes.objectKey);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        await handleSessionExpired();
        return;
      }
      setError(err instanceof Error ? err.message : 'Could not prepare check-in. Please retry.');
    } finally {
      setPreparing(false);
    }
  }

  const selectedBooking = bookings.find((booking) => booking.id === selectedBookingId) ?? null;
  const qrError = form.formState.errors.qrToken?.message;
  const busy = preparing || locating;
  const canPrepare = Boolean(selectedBooking && coords) && !busy;

  return (
    <View style={[mobileStyles.safeArea, { paddingLeft: insets.left, paddingRight: insets.right }]}>
      <ScrollView contentContainerStyle={mobileStyles.scrollContent}>
        <Text style={MOBILE_TYPOGRAPHY.title}>Shift Check-In</Text>
        <Text style={MOBILE_TYPOGRAPHY.muted}>
          Pick your confirmed shift, enter the store&apos;s live 6-digit code, and capture GPS at
          the store. Final check-in is confirmed by Rozora&apos;s server only.
        </Text>

        <View style={[mobileStyles.card, { gap: 8 }]}>
          <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Check-in unavailable right now</Text>
          <Text style={{ ...MOBILE_TYPOGRAPHY.body, lineHeight: 22 }}>
            Rozora&apos;s check-in endpoint is not live yet, so check-in can&apos;t be completed
            from the app today. You can still prepare your shift, code, and GPS below — nothing here
            marks attendance as done.
          </Text>
        </View>

        {loadingBookings && (
          <ActivityIndicator
            color={ROZORA_COLORS.primary}
            accessibilityLabel="Loading confirmed shifts"
          />
        )}

        {error && (
          <Text
            style={mobileStyles.errorText}
            accessibilityLabel={`Error: ${error}`}
            accessibilityLiveRegion="polite"
          >
            {error}
          </Text>
        )}

        {!loadingBookings && bookings.length === 0 && (
          <Text style={mobileStyles.successText}>
            No confirmed shifts to check in to. Claim a shift from Nearby shifts first.
          </Text>
        )}

        <View style={{ gap: 12 }}>
          {bookings.length > 0 && (
            <View style={{ gap: 8 }}>
              <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Your confirmed shift</Text>
              {bookings.map((booking) => {
                const selected = booking.id === selectedBookingId;
                return (
                  <Pressable
                    key={booking.id}
                    onPress={() => {
                      setSelectedBookingId(booking.id);
                      setPreparedKey(null);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Select ${booking.shift?.title ?? 'shift'} for check-in`}
                    accessibilityState={{ selected, disabled: busy }}
                    disabled={busy}
                    style={[
                      mobileStyles.card,
                      selected && { borderColor: ROZORA_COLORS.primary, borderWidth: 2 },
                      busy && { opacity: 0.55 },
                    ]}
                  >
                    <Text style={MOBILE_TYPOGRAPHY.cardTitle}>
                      {booking.shift?.title ?? 'Shift'}
                    </Text>
                    <Text style={MOBILE_TYPOGRAPHY.muted}>
                      {booking.shift?.store.name ?? 'Store'} • Zone{' '}
                      {booking.shift?.store.hubSlug ?? '—'}
                    </Text>
                    {booking.shift && (
                      <Text style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}>
                        {formatShiftTime(booking.shift.startTime)} –{' '}
                        {formatShiftTime(booking.shift.endTime)}
                      </Text>
                    )}
                  </Pressable>
                );
              })}
            </View>
          )}

          <Controller
            control={form.control}
            name="qrToken"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                value={value}
                onChangeText={(text) => {
                  onChange(text.replace(/\D/g, '').slice(0, 6));
                  setPreparedKey(null);
                }}
                onBlur={onBlur}
                placeholder="6-digit Store QR Code"
                placeholderTextColor={ROZORA_COLORS.textMuted}
                keyboardType="number-pad"
                maxLength={6}
                returnKeyType="done"
                editable={!busy}
                accessibilityLabel="6-digit store QR code"
                accessibilityHint="Type the live code shown at the store, or tap Scan Store QR below"
                style={[mobileStyles.input, MOBILE_TYPOGRAPHY.tabular]}
              />
            )}
          />
          {qrError && (
            <Text style={mobileStyles.errorText} accessibilityLabel={qrError}>
              {qrError}
            </Text>
          )}

          <Text style={MOBILE_TYPOGRAPHY.muted}>
            Or scan the store QR with your camera. Rozora only reads the 6-digit code from it — the
            server still verifies it at check-in.
          </Text>
          <Pressable
            onPress={async () => {
              setScanError(null);
              if (!permission?.granted) {
                const result = await requestPermission();
                if (!result.granted) {
                  setScanError(
                    result.canAskAgain
                      ? 'Camera permission is required to scan the store QR code.'
                      : 'Camera permission is off. Enable it for Rozora Worker in Settings, then try again.',
                  );
                  return;
                }
              }
              setScannerOpen(true);
            }}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Scan store QR code with camera"
            accessibilityState={{ disabled: busy }}
            style={[
              mobileStyles.buttonBase,
              mobileStyles.secondaryButton,
              busy && { opacity: 0.55 },
            ]}
          >
            <Text style={mobileStyles.buttonTextDark}>Scan Store QR</Text>
          </Pressable>

          {scannerOpen && permission?.granted && (
            <View style={{ gap: 10 }}>
              <CameraView
                style={{ height: 300, borderRadius: 16, overflow: 'hidden' }}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                onBarcodeScanned={({ data }) => {
                  if (scanHandledRef.current) return;
                  const code = extractQrToken(data);
                  if (!code) {
                    setScanError('This QR code does not contain a valid 6-digit store code.');
                    return;
                  }
                  scanHandledRef.current = true;
                  form.setValue('qrToken', code, { shouldValidate: true });
                  setPreparedKey(null);
                  setScannerOpen(false);
                }}
              />
              <Pressable
                onPress={() => setScannerOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Close QR scanner"
                style={[mobileStyles.buttonBase, mobileStyles.secondaryButton]}
              >
                <Text style={mobileStyles.buttonTextDark}>Cancel Scan</Text>
              </Pressable>
            </View>
          )}

          {scanError && (
            <Text
              style={mobileStyles.errorText}
              accessibilityLabel={scanError}
              accessibilityLiveRegion="polite"
            >
              {scanError}
            </Text>
          )}

          <Pressable
            onPress={() => void captureGps()}
            disabled={locating}
            accessibilityRole="button"
            accessibilityLabel="Capture GPS for geofence verification"
            accessibilityState={{ disabled: locating }}
            style={[
              mobileStyles.buttonBase,
              mobileStyles.primaryDarkButton,
              locating && { opacity: 0.55 },
            ]}
          >
            <Text style={[mobileStyles.buttonTextLight, MOBILE_TYPOGRAPHY.tabular]}>
              {locating
                ? 'Locating...'
                : coords
                  ? `GPS: ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`
                  : 'Capture GPS'}
            </Text>
          </Pressable>

          {gpsError && (
            <Text
              style={mobileStyles.errorText}
              accessibilityLabel={gpsError}
              accessibilityLiveRegion="polite"
            >
              {gpsError}
            </Text>
          )}

          {preparedKey && (
            <View style={{ gap: 6 }}>
              <Text
                style={mobileStyles.successText}
                accessibilityLabel="Selfie upload prepared"
                accessibilityLiveRegion="polite"
              >
                Selfie upload prepared (reference saved on your booking draft). Camera capture opens
                in the next step.
              </Text>
              <Text style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}>
                Reference: {preparedKey}
              </Text>
            </View>
          )}

          <Pressable
            onPress={form.handleSubmit(handlePrepareCheckIn)}
            disabled={!canPrepare}
            accessibilityRole="button"
            accessibilityLabel="Prepare check-in selfie upload"
            accessibilityState={{ disabled: !canPrepare }}
            style={[
              mobileStyles.buttonBase,
              mobileStyles.primaryButton,
              !canPrepare && { opacity: 0.55 },
            ]}
          >
            <Text style={mobileStyles.buttonTextLight}>
              {preparing ? 'Preparing...' : 'Prepare Check-In'}
            </Text>
          </Pressable>

          <Pressable
            disabled
            accessibilityRole="button"
            accessibilityLabel="Check in unavailable until the server endpoint is live"
            accessibilityState={{ disabled: true }}
            style={[mobileStyles.buttonBase, mobileStyles.successButton, { opacity: 0.55 }]}
          >
            <Text style={mobileStyles.buttonTextLight}>Check In (Unavailable)</Text>
          </Pressable>

          <Text style={MOBILE_TYPOGRAPHY.muted}>
            Check-out also opens later — attendance is only final once Rozora confirms it on the
            server.
          </Text>
          {selectedBooking?.shift?.title ? (
            <Text style={MOBILE_TYPOGRAPHY.muted}>Selected: {selectedBooking.shift.title}</Text>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}
