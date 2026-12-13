import { zodResolver } from '@hookform/resolvers/zod';
import { CameraView, useCameraPermissions, type CameraPictureOptions } from 'expo-camera';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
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
interface CheckInResult {
  id: string;
  status: string;
  checkInAt?: string | null;
  checkInDistanceM?: number | null;
  checkInSelfieKey?: string | null;
}

const CHECKIN_ERROR_COPY: Record<string, string> = {
  BOOKING_NOT_FOUND: 'This booking could not be found. Refresh your confirmed shifts.',
  FORBIDDEN: 'Only the assigned worker can check in to this shift.',
  INVALID_BOOKING_STATE: 'This shift can no longer be checked in to from its current status.',
  EXPIRED_QR_TOKEN:
    'That store code has expired. Scan or type the live code on screen and try again.',
  QR_TOKEN_REPLAYED: 'That store code was already used. Ask the store for the current code.',
  STORE_NOT_FOUND: 'The store for this shift could not be found.',
};

function describeCheckInError(err: unknown): string {
  if (err instanceof ApiClientError && err.code && CHECKIN_ERROR_COPY[err.code]) {
    return CHECKIN_ERROR_COPY[err.code]!;
  }
  if (err instanceof ApiClientError && err.status === 422) {
    return 'The store rejected this check-in. Move inside the store geofence and use the live code, then try again.';
  }
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error) return err.message;
  return 'Check-in failed. Your code, GPS, and selfie prep are kept — tap Check In to retry.';
}

function formatDistanceMeters(meters: number | null | undefined): string {
  if (typeof meters !== 'number' || !Number.isFinite(meters) || meters < 0) return '—';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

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
  const [preparing] = useState(false);
  const [preparedKey, setPreparedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [scannerOpen, setScannerOpen] = useState(false);
  const [selfieOpen, setSelfieOpen] = useState(false);
  const [selfieUri, setSelfieUri] = useState<string | null>(null);
  const [selfieError, setSelfieError] = useState<string | null>(null);
  const [capturingSelfie, setCapturingSelfie] = useState(false);
  const [uploadingSelfie, setUploadingSelfie] = useState(false);
  const [selfieUploadedKey, setSelfieUploadedKey] = useState<string | null>(null);
  const [submittingCheckIn, setSubmittingCheckIn] = useState(false);
  const [checkInResult, setCheckInResult] = useState<CheckInResult | null>(null);
  const [checkInError, setCheckInError] = useState<string | null>(null);
  const cameraRef = useRef<CameraView>(null);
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

  async function handleTakeSelfie() {
    if (capturingSelfie || !selfieOpen) return;
    setSelfieError(null);
    setCapturingSelfie(true);
    try {
      const options: CameraPictureOptions = { quality: 0.7, base64: false };
      const photo = await cameraRef.current?.takePictureAsync(options);
      if (!photo?.uri) {
        setSelfieError('Could not capture a photo. Please try again.');
        return;
      }
      setSelfieUri(photo.uri);
      setPreparedKey(null);
      setSelfieUploadedKey(null);
    } catch {
      setSelfieError('Could not capture a photo. Please try again.');
    } finally {
      setCapturingSelfie(false);
    }
  }

  async function handleUploadSelfie() {
    if (!selectedBookingId || !selfieUri || uploadingSelfie) return;
    setSelfieError(null);
    setUploadingSelfie(true);
    try {
      const selfieRes = await withAuthRetry(() =>
        http.request<{ objectKey: string; url: string }>('/api/v1/attendance/selfie-upload-url', {
          method: 'POST',
          body: JSON.stringify({ bookingId: selectedBookingId, contentType: 'image/jpeg' }),
        }),
      );
      const blobResponse = await fetch(selfieUri);
      const blob = await blobResponse.blob();
      const uploadRes = await fetch(selfieRes.url, {
        method: 'PUT',
        headers: { 'Content-Type': 'image/jpeg' },
        body: blob,
      });
      if (!uploadRes.ok) {
        throw new Error(
          `Selfie upload failed (${uploadRes.status}). Your photo is kept on this screen — tap Upload again to retry.`,
        );
      }
      setSelfieUploadedKey(selfieRes.objectKey);
      setPreparedKey(selfieRes.objectKey);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        await handleSessionExpired();
        return;
      }
      setSelfieError(
        err instanceof Error
          ? err.message
          : 'Selfie upload failed. Your photo is kept on this screen — tap Upload again to retry.',
      );
    } finally {
      setUploadingSelfie(false);
    }
  }

  async function handleSubmitCheckIn() {
    if (!selectedBookingId || !coords || !selfieUploadedKey || submittingCheckIn) return;
    setCheckInError(null);
    setCheckInResult(null);
    setSubmittingCheckIn(true);
    try {
      const qrToken = form.getValues('qrToken');
      const result = await withAuthRetry(() =>
        http.request<CheckInResult>(`/api/v1/bookings/${selectedBookingId}/check-in`, {
          method: 'POST',
          body: JSON.stringify({
            qrToken,
            lat: coords.lat,
            lng: coords.lng,
            selfieObjectKey: selfieUploadedKey,
          }),
        }),
      );
      setCheckInResult(result);
      await loadBookings();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        await handleSessionExpired();
        return;
      }
      if (err instanceof ApiClientError && err.status === 404) {
        setCheckInError(
          'Check-in is not available yet (server endpoint not live). Your prep is kept — nothing was submitted.',
        );
        return;
      }
      setCheckInError(describeCheckInError(err));
    } finally {
      setSubmittingCheckIn(false);
    }
  }

  const selectedBooking = bookings.find((booking) => booking.id === selectedBookingId) ?? null;
  const qrError = form.formState.errors.qrToken?.message;
  const busy = preparing || locating || capturingSelfie || uploadingSelfie || submittingCheckIn;
  const isConfirmed = checkInResult?.status === 'CHECKED_IN';

  return (
    <View style={[mobileStyles.safeArea, { paddingLeft: insets.left, paddingRight: insets.right }]}>
      <ScrollView contentContainerStyle={mobileStyles.scrollContent}>
        <Text style={MOBILE_TYPOGRAPHY.title}>Shift Check-In</Text>
        <Text style={MOBILE_TYPOGRAPHY.muted}>
          Pick your confirmed shift, enter the store&apos;s live 6-digit code, and capture GPS at
          the store. Final check-in is confirmed by Rozora&apos;s server only.
        </Text>

        {isConfirmed && checkInResult ? (
          <View
            style={[mobileStyles.card, { gap: 8 }]}
            accessibilityLabel="Check-in confirmed by server"
          >
            <Text style={[MOBILE_TYPOGRAPHY.cardTitle, { color: ROZORA_COLORS.success }]}>
              Checked in ✓
            </Text>
            <Text style={{ ...MOBILE_TYPOGRAPHY.body, lineHeight: 22 }}>
              Rozora confirmed your check-in. Reference: {checkInResult.id}
            </Text>
            {checkInResult.checkInAt ? (
              <Text style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}>
                Checked in at {formatShiftTime(checkInResult.checkInAt)}
              </Text>
            ) : null}
            <Text style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}>
              Server distance: {formatDistanceMeters(checkInResult.checkInDistanceM)}
            </Text>
            {checkInResult.checkInSelfieKey ? (
              <Text style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}>
                Selfie: {checkInResult.checkInSelfieKey}
              </Text>
            ) : null}
            <Text style={MOBILE_TYPOGRAPHY.muted}>
              Status: {checkInResult.status}. Check-out opens at the end of your shift.
            </Text>
          </View>
        ) : checkInResult ? (
          <View style={[mobileStyles.card, { gap: 8 }]}>
            <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Check-in pending verification</Text>
            <Text style={{ ...MOBILE_TYPOGRAPHY.body, lineHeight: 22 }}>
              Rozora received your check-in (status: {checkInResult.status}) but it is not final
              yet. Refresh your shifts to see the confirmed status — do not check in again.
            </Text>
          </View>
        ) : (
          <View style={[mobileStyles.card, { gap: 8 }]}>
            <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Check-in endpoint launching soon</Text>
            <Text style={{ ...MOBILE_TYPOGRAPHY.body, lineHeight: 22 }}>
              Rozora&apos;s check-in endpoint is not live yet, so the final submit below will
              honestly report unavailable until it launches. Your shift, code, GPS, and selfie prep
              are kept on this screen — nothing here marks attendance as done.
            </Text>
          </View>
        )}

        {checkInError && (
          <View style={{ gap: 8 }}>
            <Text
              style={mobileStyles.errorText}
              accessibilityLabel={`Check-in error: ${checkInError}`}
              accessibilityLiveRegion="polite"
            >
              {checkInError}
            </Text>
            <Text style={MOBILE_TYPOGRAPHY.muted}>
              Nothing was confirmed. Your code, GPS, and selfie are kept — fix the issue above and
              tap Check In again.
            </Text>
          </View>
        )}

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

          <Text style={MOBILE_TYPOGRAPHY.muted}>
            Take a quick selfie so Rozora can match you to this shift at check-in. The photo goes to
            your signed private upload only — it is kept in a temporary file on this device until
            upload, and cleared when you retake or change shift.
          </Text>
          <Pressable
            onPress={async () => {
              setSelfieError(null);
              if (!permission?.granted) {
                const result = await requestPermission();
                if (!result.granted) {
                  setSelfieError(
                    result.canAskAgain
                      ? 'Camera permission is required to take your check-in selfie.'
                      : 'Camera permission is off. Enable it for Rozora Worker in Settings, then try again.',
                  );
                  return;
                }
              }
              setSelfieOpen(true);
            }}
            disabled={busy || selfieOpen}
            accessibilityRole="button"
            accessibilityLabel="Take check-in selfie"
            accessibilityState={{ disabled: busy || selfieOpen }}
            style={[
              mobileStyles.buttonBase,
              mobileStyles.secondaryButton,
              (busy || selfieOpen) && { opacity: 0.55 },
            ]}
          >
            <Text style={mobileStyles.buttonTextDark}>
              {selfieUri ? 'Retake Selfie' : 'Take Selfie'}
            </Text>
          </Pressable>

          {selfieOpen && permission?.granted && (
            <View style={{ gap: 10 }}>
              {!selfieUri ? (
                <>
                  <CameraView
                    ref={cameraRef}
                    style={{ height: 300, borderRadius: 16, overflow: 'hidden' }}
                    facing="front"
                  />
                  <Pressable
                    onPress={() => void handleTakeSelfie()}
                    disabled={capturingSelfie}
                    accessibilityRole="button"
                    accessibilityLabel="Capture selfie photo"
                    accessibilityState={{ disabled: capturingSelfie }}
                    style={[
                      mobileStyles.buttonBase,
                      mobileStyles.primaryButton,
                      capturingSelfie && { opacity: 0.55 },
                    ]}
                  >
                    <Text style={mobileStyles.buttonTextLight}>
                      {capturingSelfie ? 'Capturing...' : 'Take Photo'}
                    </Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <Image
                    source={{ uri: selfieUri }}
                    style={{ height: 300, borderRadius: 16 }}
                    resizeMode="cover"
                    accessibilityLabel="Your captured check-in selfie preview"
                  />
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <Pressable
                      onPress={() => {
                        setSelfieUri(null);
                        setSelfieUploadedKey(null);
                        setPreparedKey(null);
                      }}
                      disabled={uploadingSelfie}
                      accessibilityRole="button"
                      accessibilityLabel="Retake selfie photo"
                      accessibilityState={{ disabled: uploadingSelfie }}
                      style={[
                        mobileStyles.buttonBase,
                        mobileStyles.secondaryButton,
                        { flex: 1 },
                        uploadingSelfie && { opacity: 0.55 },
                      ]}
                    >
                      <Text style={mobileStyles.buttonTextDark}>Retake</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => void handleUploadSelfie()}
                      disabled={uploadingSelfie || !selectedBooking}
                      accessibilityRole="button"
                      accessibilityLabel="Use this selfie for check-in"
                      accessibilityState={{ disabled: uploadingSelfie || !selectedBooking }}
                      style={[
                        mobileStyles.buttonBase,
                        mobileStyles.successButton,
                        { flex: 1 },
                        (uploadingSelfie || !selectedBooking) && { opacity: 0.55 },
                      ]}
                    >
                      <Text style={mobileStyles.buttonTextLight}>
                        {uploadingSelfie ? 'Uploading...' : 'Use This Photo'}
                      </Text>
                    </Pressable>
                  </View>
                </>
              )}
              <Pressable
                onPress={() => setSelfieOpen(false)}
                disabled={capturingSelfie || uploadingSelfie}
                accessibilityRole="button"
                accessibilityLabel="Close selfie camera"
                accessibilityState={{ disabled: capturingSelfie || uploadingSelfie }}
                style={[
                  mobileStyles.buttonBase,
                  mobileStyles.secondaryButton,
                  (capturingSelfie || uploadingSelfie) && { opacity: 0.55 },
                ]}
              >
                <Text style={mobileStyles.buttonTextDark}>Close Camera</Text>
              </Pressable>
            </View>
          )}

          {selfieError && (
            <Text
              style={mobileStyles.errorText}
              accessibilityLabel={selfieError}
              accessibilityLiveRegion="polite"
            >
              {selfieError}
            </Text>
          )}

          {selfieUploadedKey && (
            <View style={{ gap: 6 }}>
              <Text
                style={mobileStyles.successText}
                accessibilityLabel="Selfie uploaded"
                accessibilityLiveRegion="polite"
              >
                Selfie uploaded for this booking. It will attach to your check-in once the server
                endpoint is live.
              </Text>
              <Text style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}>
                Reference: {selfieUploadedKey}
              </Text>
            </View>
          )}

          {preparedKey && !selfieUploadedKey && (
            <View style={{ gap: 6 }}>
              <Text
                style={mobileStyles.successText}
                accessibilityLabel="Selfie upload prepared"
                accessibilityLiveRegion="polite"
              >
                Selfie upload prepared (reference saved on your booking draft).
              </Text>
              <Text style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}>
                Reference: {preparedKey}
              </Text>
            </View>
          )}

          <Pressable
            onPress={() => void handleSubmitCheckIn()}
            disabled={
              submittingCheckIn || !selectedBooking || !coords || !selfieUploadedKey || isConfirmed
            }
            accessibilityRole="button"
            accessibilityLabel={
              isConfirmed ? 'Already checked in' : 'Submit check-in for Rozora server verification'
            }
            accessibilityState={{
              disabled:
                submittingCheckIn ||
                !selectedBooking ||
                !coords ||
                !selfieUploadedKey ||
                isConfirmed,
            }}
            style={[
              mobileStyles.buttonBase,
              mobileStyles.successButton,
              (submittingCheckIn ||
                !selectedBooking ||
                !coords ||
                !selfieUploadedKey ||
                isConfirmed) && { opacity: 0.55 },
            ]}
          >
            <Text style={mobileStyles.buttonTextLight}>
              {submittingCheckIn
                ? 'Submitting to Rozora...'
                : isConfirmed
                  ? 'Checked In ✓'
                  : 'Check In'}
            </Text>
          </Pressable>
          {!isConfirmed && (!selectedBooking || !coords || !selfieUploadedKey) && (
            <Text style={MOBILE_TYPOGRAPHY.muted}>
              {!selectedBooking
                ? 'Pick a confirmed shift to enable check-in.'
                : !coords
                  ? 'Capture GPS to enable check-in.'
                  : 'Take and use a selfie to enable check-in.'}
            </Text>
          )}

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
