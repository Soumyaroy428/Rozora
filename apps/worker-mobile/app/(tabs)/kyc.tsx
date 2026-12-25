import { zodResolver } from '@hookform/resolvers/zod';
import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { z } from 'zod';
import { ApiClientError, HttpClient } from '@rozora/api-client';
import {
  educationDetailsFormSchema,
  genderSchema,
  personalDetailsFormSchema,
  workerTypeSchema,
} from '@rozora/validation';
import {
  clearSessionTokens,
  getAccessToken,
  refreshSession,
  type SessionUser,
} from '../../src/lib/auth';
import { notifySessionInvalidated } from '../../src/lib/session';
import { DigiLockerConfirmationCard } from '../../src/components/digilocker-confirmation-card';
import {
  DigiLockerDocumentReview,
  type ReviewDocumentItem,
} from '../../src/components/digilocker-document-review';
import { DigiLockerMethodChooser } from '../../src/components/digilocker-method-chooser';
import {
  ManualDocumentSubmissionCard,
  type ManualSubmissionPayload,
} from '../../src/components/manual-document-submission-card';
import {
  VerificationStatusCard,
  type WorkerVerificationStatus,
} from '../../src/components/verification-status-card';
import {
  ManualVerificationIntro,
  VERIFICATION_CONSENT_VERSION,
} from '../../src/components/manual-verification-intro';
import {
  DigiLockerRequestExplanation,
  type DigiLockerCategory,
} from '../../src/components/digilocker-request-explanation';
import { MOBILE_TYPOGRAPHY, mobileStyles, ROZORA_COLORS } from '../../src/theme';

import { API_BASE } from '../../src/lib/env';
const http = new HttpClient(API_BASE);

/**
 * KYC status overview (CP-57) + identity document verification (CP-58).
 *
 * Backend contracts (verified in `server/api` before wiring):
 * - `GET /api/v1/me` -> aggregate `kycStatus`: `PENDING` | `VERIFIED` | `REJECTED`.
 * - `POST /api/v1/kyc/aadhaar/verify` `{ referenceId (6-128), fullName (2-120),
 *   dobYear (int 1940-2020) }` -> `{ kycStatus, fullName }`. Errors:
 *   422 `AADHAAR_REJECTED` / `UNDERAGE_WORKER` (server sets REJECTED),
 *   409 `DUPLICATE_AADHAAR`.
 * - `POST /api/v1/kyc/pan/verify` `{ pan: /^[A-Z]{5}[0-9]{4}[A-Z]$/ }` ->
 *   `{ panVerified: true }`. Error: 422 `PAN_REJECTED` (server sets REJECTED).
 *
 * There is NO KYC document file-upload endpoint in the backend (the signed
 * selfie-upload flow is attendance-only), so this screen submits typed OKYC /
 * PAN details through the verified endpoints — no fake upload, no camera or
 * photo-library permission is requested. UPI penny-drop is CP-60 and is not
 * implemented here. Sensitive values are never persisted on-device and are
 * cleared from the form after every submit attempt.
 *
 * DigiLocker handoff (CP-59): no backend DigiLocker endpoint or provider
 * configuration exists yet, so the screen shows an honest "not yet available"
 * card. An "Open DigiLocker" link is rendered only when
 * `EXPO_PUBLIC_DIGILOCKER_URL` is configured; it opens DigiLocker externally,
 * never collects DigiLocker credentials, and never treats the return trip as
 * a government verification result.
 */
type KycStatus = SessionUser['kycStatus'];

interface MeUser {
  id: string;
  phone: string;
  role: string;
  kycStatus: KycStatus;
  fullName: string | null;
  dobYear?: number | null;
  gender?: z.infer<typeof genderSchema> | null;
  addressLine?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  personalDetailsSource?: 'DIGILOCKER' | 'MANUAL' | null;
  personalDetailsCompletedAt?: string | null;
  workerType?: z.infer<typeof workerTypeSchema> | null;
  highestQualification?: string | null;
  collegeName?: string | null;
  courseName?: string | null;
  department?: string | null;
  academicYear?: number | null;
  studentIdNumber?: string | null;
  studentIdStatus?: string | null;
  educationCompletedAt?: string | null;
}

type PersonalDetailsFormValues = z.infer<typeof personalDetailsFormSchema>;
type EducationDetailsFormValues = z.infer<typeof educationDetailsFormSchema>;

const GENDER_OPTIONS: Array<{ value: z.infer<typeof genderSchema>; label: string }> = [
  { value: 'MALE', label: 'Male' },
  { value: 'FEMALE', label: 'Female' },
  { value: 'OTHER', label: 'Other' },
  { value: 'PREFER_NOT_TO_SAY', label: 'Prefer not to say' },
];

const STATUS_COPY: Record<KycStatus, { title: string; body: string; accent: string }> = {
  PENDING: {
    title: 'Verification in progress',
    body: 'Your identity verification is being reviewed. Complete the Aadhaar OKYC and PAN steps below if you have not already; UPI verification is a separate later step.',
    accent: ROZORA_COLORS.warning,
  },
  VERIFIED: {
    title: 'KYC verified',
    body: 'Your identity is verified. You can claim shifts and receive payouts.',
    accent: ROZORA_COLORS.success,
  },
  REJECTED: {
    title: 'Verification rejected',
    body: 'Your verification was not approved. Correct the details below and try again.',
    accent: ROZORA_COLORS.danger,
  },
};

const aadhaarFormSchema = z.object({
  referenceId: z.string().trim().min(6).max(128),
  fullName: z.string().trim().min(2).max(120),
  dobYear: z
    .string()
    .regex(/^\d{4}$/, 'Enter a 4-digit birth year')
    .refine((value) => {
      const year = Number.parseInt(value, 10);
      return year >= 1940 && year <= 2020;
    }, 'Birth year must be between 1940 and 2020'),
});

const panFormSchema = z.object({
  pan: z
    .string()
    .trim()
    .regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'Invalid PAN format'),
});

const upiFormSchema = z.object({
  upiVpa: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/, 'Invalid UPI VPA format')
    .max(100),
});

type AadhaarFormValues = z.infer<typeof aadhaarFormSchema>;
type PanFormValues = z.infer<typeof panFormSchema>;
type UpiFormValues = z.infer<typeof upiFormSchema>;

interface UpiPennyDropResult {
  verified: boolean;
  registeredName: string;
  nameMatchScore: number;
  kycStatus: KycStatus;
}

export default function WorkerKycScreen() {
  const router = useRouter();
  const callbackParams = useLocalSearchParams<{
    code?: string | string[];
    state?: string | string[];
    digilockerError?: string | string[];
    section?: string | string[];
  }>();
  const rawSection = Array.isArray(callbackParams.section)
    ? callbackParams.section[0]
    : callbackParams.section;
  const activeSection = (
    rawSection &&
    ['personal', 'education', 'identity', 'payout', 'confirm', 'induction'].includes(rawSection)
      ? rawSection
      : 'all'
  ) as 'all' | 'personal' | 'education' | 'identity' | 'payout' | 'confirm' | 'induction';
  const showSection = (name: 'personal' | 'education' | 'identity' | 'payout' | 'confirm') =>
    activeSection === 'all' || activeSection === name;
  const insets = useSafeAreaInsets();
  const [meUser, setMeUser] = useState<MeUser | null>(null);
  const [kycStatus, setKycStatus] = useState<KycStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [digilockerAvailable, setDigilockerAvailable] = useState(false);
  const [digilockerMode, setDigilockerMode] = useState<'meripehchaan' | 'sandbox' | 'unconfigured'>(
    'unconfigured',
  );
  const [digilockerConsent, setDigilockerConsent] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<DigiLockerCategory[]>([
    'IDENTITY',
    'ADDRESS',
  ]);
  const [digilockerBusy, setDigilockerBusy] = useState(false);
  const [digilockerPhase, setDigilockerPhase] = useState<
    'idle' | 'connecting' | 'waiting' | 'retrieving' | 'preparing'
  >('idle');
  const [activeDigilockerState, setActiveDigilockerState] = useState<string | null>(null);
  const [digilockerError, setDigilockerError] = useState<string | null>(null);
  const [retrievedDocs, setRetrievedDocs] = useState<string[]>([]);
  const [retrievalStatus, setRetrievalStatus] = useState<'FULL' | 'PARTIAL' | 'EMPTY' | null>(null);
  const [missingCategories, setMissingCategories] = useState<DigiLockerCategory[]>([]);
  const [retrievedDocRecords, setRetrievedDocRecords] = useState<
    Array<{
      category: DigiLockerCategory;
      displayName: string;
      documentSource: 'DIGILOCKER_ISSUED' | 'DIGILOCKER_UPLOADED';
      issuerName?: string;
      doctype?: string;
    }>
  >([]);
  const [detailsSource, setDetailsSource] = useState<'DIGILOCKER' | 'MANUAL'>('MANUAL');
  const [showPersonalForm, setShowPersonalForm] = useState(true);
  const [personalBusy, setPersonalBusy] = useState(false);
  const [personalError, setPersonalError] = useState<string | null>(null);
  const [personalSuccess, setPersonalSuccess] = useState<string | null>(null);
  const [showEducationForm, setShowEducationForm] = useState(true);
  const [educationBusy, setEducationBusy] = useState(false);
  const [educationError, setEducationError] = useState<string | null>(null);
  const [educationSuccess, setEducationSuccess] = useState<string | null>(null);
  const [submitBusy, setSubmitBusy] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [manualConsentGiven, setManualConsentGiven] = useState(false);
  const [manualIntroDone, setManualIntroDone] = useState(false);
  const [manualBusy, setManualBusy] = useState(false);
  const [manualError, setManualError] = useState<string | null>(null);
  const [manualSubmittedRef, setManualSubmittedRef] = useState<string | null>(null);
  const [aadhaarBusy, setAadhaarBusy] = useState(false);
  const [panBusy, setPanBusy] = useState(false);
  const [aadhaarError, setAadhaarError] = useState<string | null>(null);
  const [aadhaarSuccess, setAadhaarSuccess] = useState<string | null>(null);
  const [panError, setPanError] = useState<string | null>(null);
  const [panSuccess, setPanSuccess] = useState<string | null>(null);
  const [upiBusy, setUpiBusy] = useState(false);
  const [upiError, setUpiError] = useState<string | null>(null);
  const [upiResult, setUpiResult] = useState<UpiPennyDropResult | null>(null);

  const personalForm = useForm<PersonalDetailsFormValues>({
    resolver: zodResolver(personalDetailsFormSchema),
    defaultValues: {
      fullName: '',
      dobYear: '',
      gender: 'MALE',
      addressLine: '',
      city: '',
      state: '',
      pincode: '',
    },
    mode: 'onBlur',
  });
  const educationForm = useForm<EducationDetailsFormValues>({
    resolver: zodResolver(educationDetailsFormSchema),
    defaultValues: {
      workerType: 'STUDENT',
      highestQualification: '',
      collegeName: '',
      courseName: '',
      department: '',
      academicYear: '',
      studentIdNumber: '',
    },
    mode: 'onBlur',
  });
  const aadhaarForm = useForm<AadhaarFormValues>({
    resolver: zodResolver(aadhaarFormSchema),
    defaultValues: { referenceId: '', fullName: '', dobYear: '' },
    mode: 'onBlur',
  });
  const panForm = useForm<PanFormValues>({
    resolver: zodResolver(panFormSchema),
    defaultValues: { pan: '' },
    mode: 'onBlur',
  });
  const upiForm = useForm<UpiFormValues>({
    resolver: zodResolver(upiFormSchema),
    defaultValues: { upiVpa: '' },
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

  const loadStatus = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const [meRes, dlRes] = await Promise.all([
        withAuthRetry(() => http.request<{ user: MeUser }>('/api/v1/me')),
        withAuthRetry(() =>
          http.request<{ available: boolean; mode: 'meripehchaan' | 'sandbox' | 'unconfigured' }>(
            '/api/v1/kyc/digilocker/status',
          ),
        ).catch(() => ({ available: false, mode: 'unconfigured' as const })),
      ]);
      const user = meRes.user;
      setMeUser(user);
      setKycStatus(user.kycStatus);
      setDigilockerAvailable(dlRes.available);
      setDigilockerMode(dlRes.mode);
      if (user.personalDetailsCompletedAt) {
        setShowPersonalForm(false);
      }
      if (user.educationCompletedAt) {
        setShowEducationForm(false);
      }
      if (user.personalDetailsSource === 'DIGILOCKER' || user.personalDetailsSource === 'MANUAL') {
        setDetailsSource(user.personalDetailsSource);
      }
      personalForm.reset({
        fullName: user.fullName && user.fullName !== 'Rozora User' ? user.fullName : '',
        dobYear: user.dobYear ? String(user.dobYear) : '',
        gender: user.gender ?? 'MALE',
        addressLine: user.addressLine ?? '',
        city: user.city ?? '',
        state: user.state ?? '',
        pincode: user.pincode ?? '',
      });
      educationForm.reset({
        workerType: user.workerType ?? 'STUDENT',
        highestQualification: user.highestQualification ?? '',
        collegeName: user.collegeName ?? '',
        courseName: user.courseName ?? '',
        department: user.department ?? '',
        academicYear: user.academicYear ? String(user.academicYear) : '',
        studentIdNumber: user.studentIdNumber ?? '',
      });
      if (user.fullName && user.fullName !== 'Rozora User') {
        aadhaarForm.setValue('fullName', user.fullName);
      }
      if (user.dobYear) {
        aadhaarForm.setValue('dobYear', String(user.dobYear));
      }
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        await handleSessionExpired();
        return;
      }
      setError(err instanceof Error ? err.message : 'Failed to load KYC status');
    } finally {
      setLoading(false);
    }
  }, [aadhaarForm, educationForm, handleSessionExpired, personalForm, withAuthRetry]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  async function handleVerifyAadhaar(values: AadhaarFormValues) {
    if (aadhaarBusy) return;
    setAadhaarError(null);
    setAadhaarSuccess(null);
    setAadhaarBusy(true);
    try {
      const res = await withAuthRetry(() =>
        http.request<{ kycStatus: KycStatus; fullName: string }>('/api/v1/kyc/aadhaar/verify', {
          method: 'POST',
          body: JSON.stringify({
            referenceId: values.referenceId.trim(),
            fullName: values.fullName.trim(),
            dobYear: Number.parseInt(values.dobYear, 10),
          }),
        }),
      );
      setAadhaarSuccess(
        `Aadhaar OKYC accepted. Name on file: ${res.fullName}. KYC status: ${res.kycStatus}. Complete PAN and UPI verification below to finish.`,
      );
      await loadStatus();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        await handleSessionExpired();
        return;
      }
      if (err instanceof ApiClientError && err.code === 'DUPLICATE_AADHAAR') {
        setAadhaarError('This Aadhaar reference is already linked to another Rozora account.');
      } else if (err instanceof ApiClientError && err.status === 422) {
        setAadhaarError(err.message);
        await loadStatus();
      } else {
        setAadhaarError(
          err instanceof Error ? err.message : 'Aadhaar verification failed. Please retry.',
        );
      }
    } finally {
      aadhaarForm.setValue('referenceId', '');
      setAadhaarBusy(false);
    }
  }

  async function handleVerifyPan(values: PanFormValues) {
    if (panBusy) return;
    setPanError(null);
    setPanSuccess(null);
    setPanBusy(true);
    try {
      await withAuthRetry(() =>
        http.request<{ panVerified: boolean }>('/api/v1/kyc/pan/verify', {
          method: 'POST',
          body: JSON.stringify({ pan: values.pan.trim() }),
        }),
      );
      setPanSuccess(
        'PAN verified by the provider. Your overall KYC status is shown above; complete UPI verification below to finish.',
      );
      await loadStatus();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        await handleSessionExpired();
        return;
      }
      if (err instanceof ApiClientError && err.status === 422) {
        setPanError(err.message);
        await loadStatus();
      } else {
        setPanError(err instanceof Error ? err.message : 'PAN verification failed. Please retry.');
      }
    } finally {
      panForm.setValue('pan', '');
      setPanBusy(false);
    }
  }

  async function handleVerifyUpi(values: UpiFormValues) {
    if (upiBusy) return;
    setUpiError(null);
    setUpiResult(null);
    setUpiBusy(true);
    try {
      const res = await withAuthRetry(() =>
        http.request<UpiPennyDropResult>('/api/v1/kyc/upi/penny-drop', {
          method: 'POST',
          body: JSON.stringify({ upiVpa: values.upiVpa.trim() }),
        }),
      );
      setUpiResult(res);
      await loadStatus();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        await handleSessionExpired();
        return;
      }
      setUpiError(err instanceof Error ? err.message : 'UPI verification failed. Please retry.');
    } finally {
      upiForm.setValue('upiVpa', '');
      setUpiBusy(false);
    }
  }

  const completeDigiLockerExchange = useCallback(
    async (code: string, state: string) => {
      setDigilockerError(null);
      setDigilockerBusy(true);
      setDigilockerPhase('retrieving');
      try {
        const res = await withAuthRetry(() =>
          http.request<{
            source: 'DIGILOCKER';
            requestedCategories?: DigiLockerCategory[];
            missingCategories?: DigiLockerCategory[];
            retrievalStatus?: 'FULL' | 'PARTIAL' | 'EMPTY';
            draft: {
              fullName?: string;
              dobYear?: number;
              gender?: z.infer<typeof genderSchema>;
              addressLine?: string;
              city?: string;
              state?: string;
              pincode?: string;
              supportedDocuments: string[];
              documents?: Array<{
                category: DigiLockerCategory;
                displayName: string;
                documentSource: 'DIGILOCKER_ISSUED' | 'DIGILOCKER_UPLOADED';
                issuerName?: string;
                doctype?: string;
              }>;
            };
          }>('/api/v1/kyc/digilocker/exchange', {
            method: 'POST',
            body: JSON.stringify({ code, state }),
          }),
        );
        setDigilockerPhase('preparing');
        setActiveDigilockerState(null);
        setDetailsSource('DIGILOCKER');
        setRetrievedDocs(res.draft.supportedDocuments ?? []);
        setRetrievedDocRecords(res.draft.documents ?? []);
        setRetrievalStatus(res.retrievalStatus ?? null);
        setMissingCategories(res.missingCategories ?? []);
        setShowPersonalForm(true);
        personalForm.reset({
          fullName: res.draft.fullName ?? personalForm.getValues('fullName'),
          dobYear: res.draft.dobYear
            ? String(res.draft.dobYear)
            : personalForm.getValues('dobYear'),
          gender: res.draft.gender ?? personalForm.getValues('gender'),
          addressLine: res.draft.addressLine ?? personalForm.getValues('addressLine'),
          city: res.draft.city ?? personalForm.getValues('city'),
          state: res.draft.state ?? personalForm.getValues('state'),
          pincode: res.draft.pincode ?? personalForm.getValues('pincode'),
        });
        if (res.draft.fullName) aadhaarForm.setValue('fullName', res.draft.fullName);
        if (res.draft.dobYear) aadhaarForm.setValue('dobYear', String(res.draft.dobYear));
        setPersonalSuccess(
          res.retrievalStatus === 'EMPTY'
            ? 'No issued documents were returned by DigiLocker. Please complete your details manually below.'
            : res.retrievalStatus === 'PARTIAL'
              ? 'Some requested documents were unavailable in DigiLocker. Review the retrieved details below and fill any missing information manually.'
              : 'DigiLocker details retrieved. Please review and correct any field below before saving.',
        );
      } catch (err) {
        if (
          err instanceof ApiClientError &&
          err.status === 401 &&
          err.code !== 'DIGILOCKER_STATE_INVALID'
        ) {
          await handleSessionExpired();
          return;
        }
        setDigilockerError(
          err instanceof Error ? err.message : 'Failed to retrieve DigiLocker details.',
        );
      } finally {
        setActiveDigilockerState(null);
        setDigilockerPhase('idle');
        setDigilockerBusy(false);
      }
    },
    [aadhaarForm, handleSessionExpired, personalForm, withAuthRetry],
  );

  useEffect(() => {
    const code = Array.isArray(callbackParams.code) ? callbackParams.code[0] : callbackParams.code;
    const state = Array.isArray(callbackParams.state)
      ? callbackParams.state[0]
      : callbackParams.state;
    const cbError = Array.isArray(callbackParams.digilockerError)
      ? callbackParams.digilockerError[0]
      : callbackParams.digilockerError;
    if (cbError) {
      setActiveDigilockerState(null);
      setDigilockerPhase('idle');
      setDigilockerError(cbError);
      return;
    }
    if (code && state) {
      void completeDigiLockerExchange(code, state);
    }
  }, [
    callbackParams.code,
    callbackParams.digilockerError,
    callbackParams.state,
    completeDigiLockerExchange,
  ]);

  async function handleCancelActiveDigiLockerSession() {
    const stateToCancel = activeDigilockerState;
    setActiveDigilockerState(null);
    setDigilockerPhase('idle');
    if (!stateToCancel) return;
    try {
      await withAuthRetry(() =>
        http.request<{ cancelled: true }>(
          `/api/v1/kyc/digilocker/sessions/${encodeURIComponent(stateToCancel)}/cancel`,
          { method: 'POST' },
        ),
      );
      setDigilockerError('DigiLocker connection cancelled. You can retry or enter manually.');
    } catch {
      setDigilockerError('Session cleared locally. You can retry or enter details manually.');
    }
  }

  async function handleStartDigiLocker(skipCheckbox = false) {
    if (digilockerBusy) return;
    if (!skipCheckbox && !digilockerConsent) {
      setDigilockerError('Please select at least one document category to continue.');
      return;
    }
    setDigilockerError(null);
    setPersonalSuccess(null);
    setDigilockerBusy(true);
    setDigilockerPhase('connecting');
    try {
      const started = await withAuthRetry(() =>
        http.request<{
          authorizeUrl: string;
          state: string;
          mode: 'meripehchaan' | 'sandbox' | 'unconfigured';
        }>('/api/v1/kyc/digilocker/start', {
          method: 'POST',
          body: JSON.stringify({
            consentGiven: true,
            requestedCategories: selectedCategories,
          }),
        }),
      );
      if (started.mode === 'sandbox') {
        await completeDigiLockerExchange('sandbox_ok', started.state);
        return;
      }
      setActiveDigilockerState(started.state);
      setDigilockerPhase('waiting');
      await Linking.openURL(started.authorizeUrl);
    } catch (err) {
      setActiveDigilockerState(null);
      setDigilockerPhase('idle');
      if (err instanceof ApiClientError && err.status === 401) {
        await handleSessionExpired();
        return;
      }
      setDigilockerError(
        err instanceof Error ? err.message : 'Could not start DigiLocker connection.',
      );
    } finally {
      setDigilockerBusy(false);
    }
  }

  async function handleSavePersonalDetails(values: PersonalDetailsFormValues) {
    if (personalBusy) return;
    setPersonalError(null);
    setPersonalSuccess(null);
    setPersonalBusy(true);
    try {
      const res = await withAuthRetry(() =>
        http.request<{ user: MeUser }>('/api/v1/kyc/personal-details', {
          method: 'POST',
          body: JSON.stringify({
            fullName: values.fullName.trim(),
            dobYear: Number.parseInt(values.dobYear, 10),
            gender: values.gender,
            addressLine: values.addressLine.trim(),
            city: values.city.trim(),
            state: values.state.trim(),
            pincode: values.pincode.trim(),
            source: detailsSource,
          }),
        }),
      );
      setMeUser(res.user);
      setShowPersonalForm(false);
      setPersonalSuccess(
        `Personal details saved (${res.user.personalDetailsSource ?? detailsSource}). Proceed with identity verification below.`,
      );
      if (res.user.fullName) aadhaarForm.setValue('fullName', res.user.fullName);
      if (res.user.dobYear) aadhaarForm.setValue('dobYear', String(res.user.dobYear));
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        await handleSessionExpired();
        return;
      }
      setPersonalError(
        err instanceof Error ? err.message : 'Could not save personal details. Please retry.',
      );
    } finally {
      setPersonalBusy(false);
    }
  }

  async function handleSaveEducationDetails(values: EducationDetailsFormValues) {
    if (educationBusy) return;
    setEducationError(null);
    setEducationSuccess(null);
    setEducationBusy(true);
    try {
      const isStudent = values.workerType === 'STUDENT';
      const parsedYear =
        isStudent && values.academicYear ? Number.parseInt(values.academicYear, 10) : undefined;
      const res = await withAuthRetry(() =>
        http.request<{ user: MeUser }>('/api/v1/kyc/education-details', {
          method: 'POST',
          body: JSON.stringify({
            workerType: values.workerType,
            highestQualification: values.highestQualification.trim(),
            ...(isStudent
              ? {
                  collegeName: values.collegeName?.trim(),
                  courseName: values.courseName?.trim(),
                  department: values.department?.trim(),
                  academicYear: parsedYear,
                  ...(values.studentIdNumber?.trim()
                    ? { studentIdNumber: values.studentIdNumber.trim() }
                    : {}),
                }
              : {}),
          }),
        }),
      );
      setMeUser(res.user);
      setShowEducationForm(false);
      setEducationSuccess(
        res.user.workerType === 'STUDENT'
          ? `Education details saved. Student ID status: ${res.user.studentIdStatus ?? 'NOT_SUBMITTED'}.`
          : 'Education details saved (General Worker).',
      );
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        await handleSessionExpired();
        return;
      }
      setEducationError(
        err instanceof Error ? err.message : 'Could not save education details. Please retry.',
      );
    } finally {
      setEducationBusy(false);
    }
  }

  const status = kycStatus ? STATUS_COPY[kycStatus] : null;
  const aadhaarRefError = aadhaarForm.formState.errors.referenceId?.message;
  const aadhaarNameError = aadhaarForm.formState.errors.fullName?.message;
  const aadhaarDobError = aadhaarForm.formState.errors.dobYear?.message;
  const panValueError = panForm.formState.errors.pan?.message;
  const upiVpaError = upiForm.formState.errors.upiVpa?.message;

  return (
    <View style={[mobileStyles.safeArea, { paddingLeft: insets.left, paddingRight: insets.right }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={mobileStyles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={MOBILE_TYPOGRAPHY.title}>KYC Verification</Text>

          {loading && <ActivityIndicator color={ROZORA_COLORS.primary} />}

          {error && (
            <Text
              style={mobileStyles.errorText}
              accessibilityLabel={`Error: ${error}`}
              accessibilityLiveRegion="polite"
            >
              {error}
            </Text>
          )}

          {status && kycStatus && (
            <View style={[mobileStyles.card, { gap: 8 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: 6,
                    backgroundColor: status.accent,
                  }}
                />
                <Text style={MOBILE_TYPOGRAPHY.cardTitle}>{status.title}</Text>
              </View>
              <Text
                style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}
                accessibilityLabel={`KYC status: ${kycStatus}`}
              >
                Status: {kycStatus}
              </Text>
              <Text style={{ ...MOBILE_TYPOGRAPHY.body, lineHeight: 22 }}>{status.body}</Text>
            </View>
          )}

          <Pressable
            onPress={() => void loadStatus()}
            disabled={loading}
            accessibilityRole="button"
            accessibilityLabel="Refresh KYC status"
            accessibilityState={{ disabled: loading }}
            style={[
              mobileStyles.buttonBase,
              mobileStyles.secondaryButton,
              loading && { opacity: 0.55 },
            ]}
          >
            <Text style={mobileStyles.buttonTextDark}>
              {loading ? 'Refreshing...' : 'Refresh Status'}
            </Text>
          </Pressable>

          {activeSection !== 'all' && (
            <Pressable
              onPress={() => router.push('/manage-profile')}
              accessibilityRole="button"
              accessibilityLabel="Back to Manage Profile"
              style={[
                mobileStyles.buttonBase,
                mobileStyles.secondaryButton,
                { alignSelf: 'flex-start' },
              ]}
            >
              <Text style={mobileStyles.buttonTextDark}>‹ Manage Profile</Text>
            </Pressable>
          )}

          {activeSection === 'induction' && (
            <View style={[mobileStyles.card, { gap: 8 }]}>
              <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Induction Programme</Text>
              <Text style={{ ...MOBILE_TYPOGRAPHY.body, lineHeight: 22 }}>
                Complete the Rozora Induction Programme before applying for or accepting gigs. This
                covers workplace safety, check-in/check-out rules, worker rights, payout policies,
                and dispute procedures.
              </Text>
              <Text style={MOBILE_TYPOGRAPHY.muted}>
                Status: Pending — the interactive induction module will be enabled here soon.
              </Text>
            </View>
          )}

          {kycStatus && (
            <VerificationStatusCard
              status={
                (manualSubmittedRef
                  ? 'PENDING'
                  : kycStatus === 'VERIFIED'
                    ? 'VERIFIED'
                    : kycStatus === 'REJECTED'
                      ? 'REJECTED'
                      : meUser?.personalDetailsCompletedAt
                        ? 'PENDING'
                        : 'NOT_STARTED') as WorkerVerificationStatus
              }
              verificationReference={manualSubmittedRef}
              onStartOrResubmit={() => {
                setManualSubmittedRef(null);
                setManualIntroDone(false);
                if (activeSection !== 'all') {
                  router.push({ pathname: '/(tabs)/kyc', params: { section: 'identity' } });
                }
              }}
            />
          )}

          {showSection('identity') && !manualIntroDone && kycStatus !== 'VERIFIED' && (
            <ManualVerificationIntro
              consentGiven={manualConsentGiven}
              onToggleConsent={() => setManualConsentGiven((prev) => !prev)}
              onContinue={() => setManualIntroDone(true)}
              onNeedHelp={() => router.push('/onboarding')}
            />
          )}

          {showSection('identity') && manualIntroDone && kycStatus !== 'VERIFIED' && (
            <ManualDocumentSubmissionCard
              busy={manualBusy}
              error={manualError}
              submittedReference={manualSubmittedRef}
              onSubmit={(payload: ManualSubmissionPayload) => {
                setManualBusy(true);
                setManualError(null);
                void withAuthRetry(() =>
                  http.request<{ verificationReference?: string; message?: string }>(
                    '/api/v1/kyc/verification/submit',
                    {
                      method: 'POST',
                      body: JSON.stringify({
                        note: `${payload.documentType} (${VERIFICATION_CONSENT_VERSION}) front=${payload.frontFileName}${payload.backFileName ? ` back=${payload.backFileName}` : ''}`,
                      }),
                    },
                  ),
                )
                  .then((res) => {
                    setManualSubmittedRef(
                      res.verificationReference ??
                        `VER-${meUser?.id?.slice(-8).toUpperCase() ?? 'PENDING'}`,
                    );
                  })
                  .catch((err) =>
                    setManualError(
                      err instanceof Error
                        ? err.message
                        : 'Could not submit documents for manual review.',
                    ),
                  )
                  .finally(() => setManualBusy(false));
              }}
            />
          )}

          {showSection('identity') && manualIntroDone && kycStatus !== 'VERIFIED' && (
            <ManualDocumentSubmissionCard
              busy={manualBusy}
              error={manualError}
              submittedReference={manualSubmittedRef}
              onSubmit={(payload: ManualSubmissionPayload) => {
                setManualBusy(true);
                setManualError(null);
                void withAuthRetry(() =>
                  http.request<{ verificationReference?: string; message?: string }>(
                    '/api/v1/kyc/verification/submit',
                    {
                      method: 'POST',
                      body: JSON.stringify({
                        note: `${payload.documentType} (${VERIFICATION_CONSENT_VERSION}) front=${payload.frontFileName}${payload.backFileName ? ` back=${payload.backFileName}` : ''}`,
                      }),
                    },
                  ),
                )
                  .then((res) => {
                    setManualSubmittedRef(
                      res.verificationReference ??
                        `VER-${meUser?.id?.slice(-8).toUpperCase() ?? 'PENDING'}`,
                    );
                  })
                  .catch((err) =>
                    setManualError(
                      err instanceof Error
                        ? err.message
                        : 'Could not submit documents for manual review.',
                    ),
                  )
                  .finally(() => setManualBusy(false));
              }}
            />
          )}

          {kycStatus && kycStatus !== 'VERIFIED' && (
            <>
              {showSection('identity') && (
                <View style={[mobileStyles.card, { gap: 8 }]}>
                  <Text style={MOBILE_TYPOGRAPHY.cardTitle}>How your details are used</Text>
                  <Text style={{ ...MOBILE_TYPOGRAPHY.body, lineHeight: 22 }}>
                    Enter details exactly as printed on your documents. Rozora sends them to the
                    verification provider to confirm your identity. Nothing is saved on this device,
                    and no camera or photo-library permission is requested — there is no document
                    photo upload in this step. Only the verification result is kept on your Rozora
                    account.
                  </Text>
                </View>
              )}

              {showSection('personal') && (
                <View style={[mobileStyles.card, { gap: 12 }]}>
                  <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Personal details & DigiLocker</Text>
                  <Text style={{ ...MOBILE_TYPOGRAPHY.body, lineHeight: 22 }}>
                    Choose DigiLocker to fetch your supported personal details with consent, or
                    enter them manually. You can review and edit all fields before saving.
                  </Text>

                  {meUser?.personalDetailsCompletedAt && !showPersonalForm ? (
                    <View style={{ gap: 6 }}>
                      <Text style={mobileStyles.successText}>
                        Personal details saved ({meUser.personalDetailsSource ?? detailsSource})
                      </Text>
                      <Text style={MOBILE_TYPOGRAPHY.body}>
                        {meUser.fullName} · Born {meUser.dobYear} · {meUser.gender}
                      </Text>
                      <Text style={MOBILE_TYPOGRAPHY.muted}>
                        {meUser.addressLine}, {meUser.city}, {meUser.state} - {meUser.pincode}
                      </Text>
                      <Pressable
                        onPress={() => setShowPersonalForm(true)}
                        accessibilityRole="button"
                        accessibilityLabel="Edit personal details"
                        style={[mobileStyles.buttonBase, mobileStyles.secondaryButton]}
                      >
                        <Text style={mobileStyles.buttonTextDark}>Edit Personal Details</Text>
                      </Pressable>
                    </View>
                  ) : (
                    <View style={{ gap: 12 }}>
                      <DigiLockerMethodChooser
                        selected={detailsSource}
                        digilockerAvailable={digilockerAvailable}
                        digilockerMode={digilockerMode}
                        onSelect={(method) => {
                          setDetailsSource(method);
                          setDigilockerError(null);
                        }}
                      />

                      {detailsSource === 'DIGILOCKER' && (
                        <View style={{ gap: 8 }}>
                          <DigiLockerRequestExplanation
                            selectedCategories={selectedCategories}
                            digilockerAvailable={digilockerAvailable}
                            digilockerMode={digilockerMode}
                            busy={digilockerBusy}
                            onToggleCategory={(category) => {
                              setSelectedCategories((prev) =>
                                prev.includes(category)
                                  ? prev.filter((item) => item !== category)
                                  : [...prev, category],
                              );
                            }}
                            onContinue={() => {
                              setDigilockerConsent(true);
                              void handleStartDigiLocker(true);
                            }}
                            onCancel={() => {
                              setDetailsSource('MANUAL');
                              setDigilockerError(null);
                            }}
                          />
                          {digilockerPhase !== 'idle' && (
                            <View style={[mobileStyles.card, { gap: 8 }]}>
                              <ActivityIndicator color={ROZORA_COLORS.primary} />
                              <Text
                                style={[MOBILE_TYPOGRAPHY.body, { textAlign: 'center' }]}
                                accessibilityLiveRegion="polite"
                              >
                                {digilockerPhase === 'connecting'
                                  ? 'Connecting securely to DigiLocker...'
                                  : digilockerPhase === 'waiting'
                                    ? 'Waiting for official DigiLocker sign-in in your browser...'
                                    : digilockerPhase === 'retrieving'
                                      ? 'Retrieving your authorised documents...'
                                      : 'Preparing your profile information...'}
                              </Text>
                              {digilockerPhase === 'waiting' && (
                                <Pressable
                                  onPress={() => void handleCancelActiveDigiLockerSession()}
                                  accessibilityRole="button"
                                  accessibilityLabel="Cancel active DigiLocker session"
                                  style={[mobileStyles.buttonBase, mobileStyles.secondaryButton]}
                                >
                                  <Text style={mobileStyles.buttonTextDark}>
                                    Cancel Active Session
                                  </Text>
                                </Pressable>
                              )}
                            </View>
                          )}
                          {digilockerError && (
                            <Text style={mobileStyles.errorText} accessibilityLiveRegion="polite">
                              {digilockerError}
                            </Text>
                          )}
                          <DigiLockerDocumentReview
                            documents={retrievedDocRecords as ReviewDocumentItem[]}
                            retrievalStatus={retrievalStatus}
                            missingCategories={missingCategories}
                            onFlagMismatch={(doc, note) => {
                              if (doc.id) {
                                void withAuthRetry(() =>
                                  http.request(`/api/v1/kyc/documents/${doc.id}/mismatch`, {
                                    method: 'POST',
                                    body: JSON.stringify({ note }),
                                  }),
                                ).catch(() => {});
                              }
                              setPersonalSuccess(
                                `Mismatch noted for ${doc.displayName}. Your original issued record stays unchanged.`,
                              );
                            }}
                            onRemoveOptional={(doc) => {
                              if (doc.id) {
                                void withAuthRetry(() =>
                                  http.request(`/api/v1/kyc/documents/${doc.id}`, {
                                    method: 'DELETE',
                                  }),
                                ).catch(() => {});
                              }
                              setRetrievedDocRecords((prev) =>
                                prev.filter((item) => item.displayName !== doc.displayName),
                              );
                            }}
                            onSwitchManual={() => {
                              setDetailsSource('MANUAL');
                              setDigilockerError(null);
                            }}
                          />
                          {retrievedDocRecords.length === 0 && retrievedDocs.length > 0 && (
                            <Text style={MOBILE_TYPOGRAPHY.muted}>
                              Retrieved documents: {retrievedDocs.join(', ')}
                            </Text>
                          )}
                        </View>
                      )}

                      {personalError && (
                        <Text style={mobileStyles.errorText} accessibilityLiveRegion="polite">
                          {personalError}
                        </Text>
                      )}
                      {personalSuccess && (
                        <Text style={mobileStyles.successText} accessibilityLiveRegion="polite">
                          {personalSuccess}
                        </Text>
                      )}

                      <Text style={MOBILE_TYPOGRAPHY.muted}>
                        Review and correct any details below before submitting ({detailsSource}):
                      </Text>

                      <Controller
                        control={personalForm.control}
                        name="fullName"
                        render={({ field: { onChange, onBlur, value } }) => (
                          <TextInput
                            value={value}
                            onChangeText={onChange}
                            onBlur={onBlur}
                            placeholder="Full name (as on ID)"
                            placeholderTextColor={ROZORA_COLORS.textMuted}
                            maxLength={120}
                            editable={!personalBusy}
                            accessibilityLabel="Personal full name"
                            style={mobileStyles.input}
                          />
                        )}
                      />
                      {personalForm.formState.errors.fullName?.message && (
                        <Text style={mobileStyles.errorText}>
                          {personalForm.formState.errors.fullName.message}
                        </Text>
                      )}

                      <Controller
                        control={personalForm.control}
                        name="dobYear"
                        render={({ field: { onChange, onBlur, value } }) => (
                          <TextInput
                            value={value}
                            onChangeText={onChange}
                            onBlur={onBlur}
                            placeholder="Birth year (e.g. 2002)"
                            placeholderTextColor={ROZORA_COLORS.textMuted}
                            keyboardType="number-pad"
                            maxLength={4}
                            editable={!personalBusy}
                            accessibilityLabel="Personal birth year"
                            style={[mobileStyles.input, MOBILE_TYPOGRAPHY.tabular]}
                          />
                        )}
                      />
                      {personalForm.formState.errors.dobYear?.message && (
                        <Text style={mobileStyles.errorText}>
                          {personalForm.formState.errors.dobYear.message}
                        </Text>
                      )}

                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                        {GENDER_OPTIONS.map((opt) => {
                          const selected = personalForm.watch('gender') === opt.value;
                          return (
                            <Pressable
                              key={opt.value}
                              onPress={() => personalForm.setValue('gender', opt.value)}
                              accessibilityRole="button"
                              accessibilityState={{ selected }}
                              style={[
                                mobileStyles.buttonBase,
                                selected
                                  ? mobileStyles.primaryButton
                                  : mobileStyles.secondaryButton,
                                { paddingHorizontal: 12, paddingVertical: 8, minHeight: 38 },
                              ]}
                            >
                              <Text
                                style={
                                  selected
                                    ? mobileStyles.buttonTextLight
                                    : mobileStyles.buttonTextDark
                                }
                              >
                                {opt.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>

                      <Controller
                        control={personalForm.control}
                        name="addressLine"
                        render={({ field: { onChange, onBlur, value } }) => (
                          <TextInput
                            value={value}
                            onChangeText={onChange}
                            onBlur={onBlur}
                            placeholder="Street address"
                            placeholderTextColor={ROZORA_COLORS.textMuted}
                            maxLength={300}
                            editable={!personalBusy}
                            accessibilityLabel="Street address"
                            style={mobileStyles.input}
                          />
                        )}
                      />
                      {personalForm.formState.errors.addressLine?.message && (
                        <Text style={mobileStyles.errorText}>
                          {personalForm.formState.errors.addressLine.message}
                        </Text>
                      )}

                      <Controller
                        control={personalForm.control}
                        name="city"
                        render={({ field: { onChange, onBlur, value } }) => (
                          <TextInput
                            value={value}
                            onChangeText={onChange}
                            onBlur={onBlur}
                            placeholder="City"
                            placeholderTextColor={ROZORA_COLORS.textMuted}
                            maxLength={80}
                            editable={!personalBusy}
                            accessibilityLabel="City"
                            style={mobileStyles.input}
                          />
                        )}
                      />
                      {personalForm.formState.errors.city?.message && (
                        <Text style={mobileStyles.errorText}>
                          {personalForm.formState.errors.city.message}
                        </Text>
                      )}

                      <Controller
                        control={personalForm.control}
                        name="state"
                        render={({ field: { onChange, onBlur, value } }) => (
                          <TextInput
                            value={value}
                            onChangeText={onChange}
                            onBlur={onBlur}
                            placeholder="State"
                            placeholderTextColor={ROZORA_COLORS.textMuted}
                            maxLength={80}
                            editable={!personalBusy}
                            accessibilityLabel="State"
                            style={mobileStyles.input}
                          />
                        )}
                      />
                      {personalForm.formState.errors.state?.message && (
                        <Text style={mobileStyles.errorText}>
                          {personalForm.formState.errors.state.message}
                        </Text>
                      )}

                      <Controller
                        control={personalForm.control}
                        name="pincode"
                        render={({ field: { onChange, onBlur, value } }) => (
                          <TextInput
                            value={value}
                            onChangeText={onChange}
                            onBlur={onBlur}
                            placeholder="6-digit Pincode"
                            placeholderTextColor={ROZORA_COLORS.textMuted}
                            keyboardType="number-pad"
                            maxLength={6}
                            editable={!personalBusy}
                            accessibilityLabel="Pincode"
                            style={[mobileStyles.input, MOBILE_TYPOGRAPHY.tabular]}
                          />
                        )}
                      />
                      {personalForm.formState.errors.pincode?.message && (
                        <Text style={mobileStyles.errorText}>
                          {personalForm.formState.errors.pincode.message}
                        </Text>
                      )}

                      <Pressable
                        onPress={personalForm.handleSubmit(handleSavePersonalDetails)}
                        disabled={personalBusy}
                        accessibilityRole="button"
                        accessibilityLabel="Save personal details"
                        accessibilityState={{ disabled: personalBusy }}
                        style={[
                          mobileStyles.buttonBase,
                          mobileStyles.primaryButton,
                          personalBusy && { opacity: 0.55 },
                        ]}
                      >
                        <Text style={mobileStyles.buttonTextLight}>
                          {personalBusy ? 'Saving...' : 'Review & Save Personal Details'}
                        </Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              )}

              {showSection('education') && (
                <View style={[mobileStyles.card, { gap: 12 }]}>
                  <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Education details</Text>
                  <Text style={{ ...MOBILE_TYPOGRAPHY.body, lineHeight: 22 }}>
                    Select whether you are a Student or General Worker and share your qualification
                    details.
                  </Text>

                  {meUser?.educationCompletedAt && !showEducationForm ? (
                    <View style={{ gap: 6 }}>
                      <Text style={mobileStyles.successText}>
                        Education saved (
                        {meUser.workerType === 'STUDENT' ? 'Student' : 'General Worker'})
                      </Text>
                      <Text style={MOBILE_TYPOGRAPHY.body}>
                        Qualification: {meUser.highestQualification}
                      </Text>
                      {meUser.workerType === 'STUDENT' && (
                        <>
                          <Text style={MOBILE_TYPOGRAPHY.muted}>
                            {meUser.collegeName} · {meUser.courseName} ({meUser.department}), Year{' '}
                            {meUser.academicYear}
                          </Text>
                          <Text style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}>
                            Student ID status: {meUser.studentIdStatus ?? 'NOT_SUBMITTED'}
                          </Text>
                        </>
                      )}
                      <Pressable
                        onPress={() => setShowEducationForm(true)}
                        accessibilityRole="button"
                        accessibilityLabel="Edit education details"
                        style={[mobileStyles.buttonBase, mobileStyles.secondaryButton]}
                      >
                        <Text style={mobileStyles.buttonTextDark}>Edit Education Details</Text>
                      </Pressable>
                    </View>
                  ) : (
                    <View style={{ gap: 12 }}>
                      <View style={{ flexDirection: 'row', gap: 10 }}>
                        {(
                          [
                            { value: 'STUDENT', label: 'Student' },
                            { value: 'GENERAL', label: 'General Worker' },
                          ] as const
                        ).map((opt) => {
                          const selected = educationForm.watch('workerType') === opt.value;
                          return (
                            <Pressable
                              key={opt.value}
                              onPress={() => educationForm.setValue('workerType', opt.value)}
                              accessibilityRole="button"
                              accessibilityState={{ selected }}
                              style={[
                                mobileStyles.buttonBase,
                                selected
                                  ? mobileStyles.primaryButton
                                  : mobileStyles.secondaryButton,
                                { flex: 1 },
                              ]}
                            >
                              <Text
                                style={
                                  selected
                                    ? mobileStyles.buttonTextLight
                                    : mobileStyles.buttonTextDark
                                }
                              >
                                {opt.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>

                      {educationError && (
                        <Text style={mobileStyles.errorText} accessibilityLiveRegion="polite">
                          {educationError}
                        </Text>
                      )}
                      {educationSuccess && (
                        <Text style={mobileStyles.successText} accessibilityLiveRegion="polite">
                          {educationSuccess}
                        </Text>
                      )}

                      <Controller
                        control={educationForm.control}
                        name="highestQualification"
                        render={({ field: { onChange, onBlur, value } }) => (
                          <TextInput
                            value={value}
                            onChangeText={onChange}
                            onBlur={onBlur}
                            placeholder="Qualification (e.g. B.Tech, B.Com, 12th Pass)"
                            placeholderTextColor={ROZORA_COLORS.textMuted}
                            maxLength={120}
                            editable={!educationBusy}
                            accessibilityLabel="Highest qualification"
                            style={mobileStyles.input}
                          />
                        )}
                      />
                      {educationForm.formState.errors.highestQualification?.message && (
                        <Text style={mobileStyles.errorText}>
                          {educationForm.formState.errors.highestQualification.message}
                        </Text>
                      )}

                      {educationForm.watch('workerType') === 'STUDENT' && (
                        <>
                          <Controller
                            control={educationForm.control}
                            name="collegeName"
                            render={({ field: { onChange, onBlur, value } }) => (
                              <TextInput
                                value={value ?? ''}
                                onChangeText={onChange}
                                onBlur={onBlur}
                                placeholder="College / Institution name"
                                placeholderTextColor={ROZORA_COLORS.textMuted}
                                maxLength={160}
                                editable={!educationBusy}
                                accessibilityLabel="College name"
                                style={mobileStyles.input}
                              />
                            )}
                          />
                          {educationForm.formState.errors.collegeName?.message && (
                            <Text style={mobileStyles.errorText}>
                              {educationForm.formState.errors.collegeName.message}
                            </Text>
                          )}

                          <Controller
                            control={educationForm.control}
                            name="courseName"
                            render={({ field: { onChange, onBlur, value } }) => (
                              <TextInput
                                value={value ?? ''}
                                onChangeText={onChange}
                                onBlur={onBlur}
                                placeholder="Course (e.g. B.Tech, BBA, B.Sc)"
                                placeholderTextColor={ROZORA_COLORS.textMuted}
                                maxLength={120}
                                editable={!educationBusy}
                                accessibilityLabel="Course name"
                                style={mobileStyles.input}
                              />
                            )}
                          />
                          {educationForm.formState.errors.courseName?.message && (
                            <Text style={mobileStyles.errorText}>
                              {educationForm.formState.errors.courseName.message}
                            </Text>
                          )}

                          <Controller
                            control={educationForm.control}
                            name="department"
                            render={({ field: { onChange, onBlur, value } }) => (
                              <TextInput
                                value={value ?? ''}
                                onChangeText={onChange}
                                onBlur={onBlur}
                                placeholder="Department (e.g. CSE, Finance)"
                                placeholderTextColor={ROZORA_COLORS.textMuted}
                                maxLength={120}
                                editable={!educationBusy}
                                accessibilityLabel="Department"
                                style={mobileStyles.input}
                              />
                            )}
                          />
                          {educationForm.formState.errors.department?.message && (
                            <Text style={mobileStyles.errorText}>
                              {educationForm.formState.errors.department.message}
                            </Text>
                          )}

                          <Controller
                            control={educationForm.control}
                            name="academicYear"
                            render={({ field: { onChange, onBlur, value } }) => (
                              <TextInput
                                value={value ?? ''}
                                onChangeText={onChange}
                                onBlur={onBlur}
                                placeholder="Current academic year (1 to 6)"
                                placeholderTextColor={ROZORA_COLORS.textMuted}
                                keyboardType="number-pad"
                                maxLength={1}
                                editable={!educationBusy}
                                accessibilityLabel="Academic year"
                                style={[mobileStyles.input, MOBILE_TYPOGRAPHY.tabular]}
                              />
                            )}
                          />
                          {educationForm.formState.errors.academicYear?.message && (
                            <Text style={mobileStyles.errorText}>
                              {educationForm.formState.errors.academicYear.message}
                            </Text>
                          )}

                          <Controller
                            control={educationForm.control}
                            name="studentIdNumber"
                            render={({ field: { onChange, onBlur, value } }) => (
                              <TextInput
                                value={value ?? ''}
                                onChangeText={onChange}
                                onBlur={onBlur}
                                placeholder="Student ID number (optional for verification)"
                                placeholderTextColor={ROZORA_COLORS.textMuted}
                                maxLength={60}
                                editable={!educationBusy}
                                accessibilityLabel="Student ID number"
                                style={[mobileStyles.input, MOBILE_TYPOGRAPHY.tabular]}
                              />
                            )}
                          />
                        </>
                      )}

                      <Pressable
                        onPress={educationForm.handleSubmit(handleSaveEducationDetails)}
                        disabled={educationBusy}
                        accessibilityRole="button"
                        accessibilityLabel="Save education details"
                        accessibilityState={{ disabled: educationBusy }}
                        style={[
                          mobileStyles.buttonBase,
                          mobileStyles.primaryButton,
                          educationBusy && { opacity: 0.55 },
                        ]}
                      >
                        <Text style={mobileStyles.buttonTextLight}>
                          {educationBusy ? 'Saving...' : 'Save Education Details'}
                        </Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              )}

              {showSection('identity') && (
                <View style={[mobileStyles.card, { gap: 12 }]}>
                  <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Aadhaar OKYC verification</Text>
                  <Text style={MOBILE_TYPOGRAPHY.muted}>
                    Enter the OKYC reference ID from your Aadhaar verification session (not your
                    12-digit Aadhaar number), your full name, and birth year.
                  </Text>
                  {aadhaarError && (
                    <Text
                      style={mobileStyles.errorText}
                      accessibilityLabel={`Aadhaar error: ${aadhaarError}`}
                      accessibilityLiveRegion="polite"
                    >
                      {aadhaarError}
                    </Text>
                  )}
                  {aadhaarSuccess && (
                    <Text
                      style={mobileStyles.successText}
                      accessibilityLabel={aadhaarSuccess}
                      accessibilityLiveRegion="polite"
                    >
                      {aadhaarSuccess}
                    </Text>
                  )}
                  <Controller
                    control={aadhaarForm.control}
                    name="referenceId"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <TextInput
                        value={value}
                        onChangeText={onChange}
                        onBlur={onBlur}
                        placeholder="OKYC reference ID"
                        placeholderTextColor={ROZORA_COLORS.textMuted}
                        autoCapitalize="characters"
                        autoCorrect={false}
                        maxLength={128}
                        returnKeyType="next"
                        editable={!aadhaarBusy}
                        accessibilityLabel="Aadhaar OKYC reference ID"
                        style={[mobileStyles.input, MOBILE_TYPOGRAPHY.tabular]}
                      />
                    )}
                  />
                  {aadhaarRefError && (
                    <Text style={mobileStyles.errorText} accessibilityLabel={aadhaarRefError}>
                      {aadhaarRefError}
                    </Text>
                  )}
                  <Controller
                    control={aadhaarForm.control}
                    name="fullName"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <TextInput
                        value={value}
                        onChangeText={onChange}
                        onBlur={onBlur}
                        placeholder="Full name as on Aadhaar"
                        placeholderTextColor={ROZORA_COLORS.textMuted}
                        autoComplete="name"
                        textContentType="name"
                        maxLength={120}
                        returnKeyType="next"
                        editable={!aadhaarBusy}
                        accessibilityLabel="Full name as on Aadhaar"
                        style={mobileStyles.input}
                      />
                    )}
                  />
                  {aadhaarNameError && (
                    <Text style={mobileStyles.errorText} accessibilityLabel={aadhaarNameError}>
                      {aadhaarNameError}
                    </Text>
                  )}
                  <Controller
                    control={aadhaarForm.control}
                    name="dobYear"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <TextInput
                        value={value}
                        onChangeText={onChange}
                        onBlur={onBlur}
                        placeholder="Birth year (e.g. 2002)"
                        placeholderTextColor={ROZORA_COLORS.textMuted}
                        keyboardType="number-pad"
                        maxLength={4}
                        returnKeyType="done"
                        editable={!aadhaarBusy}
                        accessibilityLabel="Birth year"
                        style={[mobileStyles.input, MOBILE_TYPOGRAPHY.tabular]}
                        onSubmitEditing={aadhaarForm.handleSubmit(handleVerifyAadhaar)}
                      />
                    )}
                  />
                  {aadhaarDobError && (
                    <Text style={mobileStyles.errorText} accessibilityLabel={aadhaarDobError}>
                      {aadhaarDobError}
                    </Text>
                  )}
                  <Pressable
                    onPress={aadhaarForm.handleSubmit(handleVerifyAadhaar)}
                    disabled={aadhaarBusy}
                    accessibilityRole="button"
                    accessibilityLabel="Verify Aadhaar OKYC"
                    accessibilityState={{ disabled: aadhaarBusy }}
                    style={[
                      mobileStyles.buttonBase,
                      mobileStyles.primaryButton,
                      aadhaarBusy && { opacity: 0.55 },
                    ]}
                  >
                    <Text style={mobileStyles.buttonTextLight}>
                      {aadhaarBusy ? 'Verifying...' : 'Verify Aadhaar'}
                    </Text>
                  </Pressable>
                </View>
              )}

              {showSection('payout') && (
                <View style={[mobileStyles.card, { gap: 12 }]}>
                  <Text style={MOBILE_TYPOGRAPHY.cardTitle}>PAN verification</Text>
                  <Text style={MOBILE_TYPOGRAPHY.muted}>
                    Enter your 10-character PAN exactly as issued (letters and digits, uppercase).
                  </Text>
                  {panError && (
                    <Text
                      style={mobileStyles.errorText}
                      accessibilityLabel={`PAN error: ${panError}`}
                      accessibilityLiveRegion="polite"
                    >
                      {panError}
                    </Text>
                  )}
                  {panSuccess && (
                    <Text
                      style={mobileStyles.successText}
                      accessibilityLabel={panSuccess}
                      accessibilityLiveRegion="polite"
                    >
                      {panSuccess}
                    </Text>
                  )}
                  <Controller
                    control={panForm.control}
                    name="pan"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <TextInput
                        value={value}
                        onChangeText={(text) => onChange(text.toUpperCase())}
                        onBlur={onBlur}
                        placeholder="PAN number (e.g. ABCDE1234F)"
                        placeholderTextColor={ROZORA_COLORS.textMuted}
                        autoCapitalize="characters"
                        autoCorrect={false}
                        maxLength={10}
                        returnKeyType="done"
                        editable={!panBusy}
                        accessibilityLabel="PAN number"
                        style={[mobileStyles.input, MOBILE_TYPOGRAPHY.tabular]}
                        onSubmitEditing={panForm.handleSubmit(handleVerifyPan)}
                      />
                    )}
                  />
                  {panValueError && (
                    <Text style={mobileStyles.errorText} accessibilityLabel={panValueError}>
                      {panValueError}
                    </Text>
                  )}
                  <Pressable
                    onPress={panForm.handleSubmit(handleVerifyPan)}
                    disabled={panBusy}
                    accessibilityRole="button"
                    accessibilityLabel="Verify PAN"
                    accessibilityState={{ disabled: panBusy }}
                    style={[
                      mobileStyles.buttonBase,
                      mobileStyles.primaryButton,
                      panBusy && { opacity: 0.55 },
                    ]}
                  >
                    <Text style={mobileStyles.buttonTextLight}>
                      {panBusy ? 'Verifying...' : 'Verify PAN'}
                    </Text>
                  </Pressable>
                </View>
              )}

              {showSection('payout') && (
                <View style={[mobileStyles.card, { gap: 12 }]}>
                  <Text style={MOBILE_TYPOGRAPHY.cardTitle}>UPI account verification</Text>
                  <Text style={MOBILE_TYPOGRAPHY.muted}>
                    Enter your UPI VPA (e.g. yourname@okaxis). Rozora sends a penny-drop to confirm
                    the account belongs to you — the result below comes only from the provider.
                  </Text>
                  {upiError && (
                    <Text
                      style={mobileStyles.errorText}
                      accessibilityLabel={`UPI error: ${upiError}`}
                      accessibilityLiveRegion="polite"
                    >
                      {upiError}
                    </Text>
                  )}
                  {upiResult && (
                    <View style={{ gap: 6 }}>
                      <Text
                        style={[
                          upiResult.kycStatus === 'VERIFIED'
                            ? mobileStyles.successText
                            : mobileStyles.errorText,
                          MOBILE_TYPOGRAPHY.tabular,
                        ]}
                        accessibilityLabel={`UPI result: verified ${upiResult.verified}, name match score ${upiResult.nameMatchScore}, KYC status ${upiResult.kycStatus}`}
                        accessibilityLiveRegion="polite"
                      >
                        {upiResult.kycStatus === 'VERIFIED'
                          ? 'UPI verified — KYC complete. You can claim shifts and receive payouts.'
                          : 'UPI check complete — KYC is still in progress. Complete Aadhaar OKYC, PAN, and a matching UPI name (score 80+) to finish, or wait for manual review.'}
                      </Text>
                      <Text style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}>
                        Registered name: {upiResult.registeredName}
                      </Text>
                      <Text style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}>
                        Name match: {upiResult.nameMatchScore}%
                      </Text>
                      <Text style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}>
                        KYC status: {upiResult.kycStatus}
                      </Text>
                    </View>
                  )}
                  <Controller
                    control={upiForm.control}
                    name="upiVpa"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <TextInput
                        value={value}
                        onChangeText={onChange}
                        onBlur={onBlur}
                        placeholder="UPI ID (e.g. worker@okaxis)"
                        placeholderTextColor={ROZORA_COLORS.textMuted}
                        autoCapitalize="none"
                        autoCorrect={false}
                        maxLength={100}
                        returnKeyType="done"
                        editable={!upiBusy}
                        accessibilityLabel="UPI VPA"
                        style={mobileStyles.input}
                        onSubmitEditing={upiForm.handleSubmit(handleVerifyUpi)}
                      />
                    )}
                  />
                  {upiVpaError && (
                    <Text style={mobileStyles.errorText} accessibilityLabel={upiVpaError}>
                      {upiVpaError}
                    </Text>
                  )}
                  <Pressable
                    onPress={upiForm.handleSubmit(handleVerifyUpi)}
                    disabled={upiBusy}
                    accessibilityRole="button"
                    accessibilityLabel="Verify UPI account"
                    accessibilityState={{ disabled: upiBusy }}
                    style={[
                      mobileStyles.buttonBase,
                      mobileStyles.primaryButton,
                      upiBusy && { opacity: 0.55 },
                    ]}
                  >
                    <Text style={mobileStyles.buttonTextLight}>
                      {upiBusy ? 'Verifying...' : 'Verify UPI'}
                    </Text>
                  </Pressable>
                </View>
              )}

              {showSection('confirm') && (
                <DigiLockerConfirmationCard
                  personalDetailsSaved={Boolean(meUser?.personalDetailsCompletedAt)}
                  personalSummary={
                    meUser?.fullName
                      ? `${meUser.fullName}${meUser.city ? `, ${meUser.city}` : ''}`
                      : undefined
                  }
                  educationSaved={Boolean(meUser?.educationCompletedAt)}
                  educationSummary={
                    meUser?.workerType
                      ? `${meUser.workerType}${meUser.highestQualification ? ` · ${meUser.highestQualification}` : ''}`
                      : undefined
                  }
                  retrievedCount={retrievedDocRecords.length || retrievedDocs.length}
                  missingCount={missingCategories.length}
                  kycStatus={kycStatus}
                  busy={submitBusy}
                  message={submitMessage}
                  error={submitError}
                  onConfirmSubmit={() => {
                    setSubmitBusy(true);
                    setSubmitError(null);
                    setSubmitMessage(null);
                    void withAuthRetry(() =>
                      http.request<{ message: string }>('/api/v1/kyc/verification/submit', {
                        method: 'POST',
                        body: JSON.stringify({}),
                      }),
                    )
                      .then((res) => setSubmitMessage(res.message))
                      .catch((err) =>
                        setSubmitError(
                          err instanceof Error ? err.message : 'Could not submit verification.',
                        ),
                      )
                      .finally(() => setSubmitBusy(false));
                  }}
                  onResubmit={() => {
                    setSubmitBusy(true);
                    setSubmitError(null);
                    setSubmitMessage(null);
                    void withAuthRetry(() =>
                      http.request<{ message: string }>('/api/v1/kyc/verification/retry', {
                        method: 'POST',
                        body: JSON.stringify({}),
                      }),
                    )
                      .then((res) => {
                        setSubmitMessage(res.message);
                        setKycStatus('PENDING');
                      })
                      .catch((err) =>
                        setSubmitError(
                          err instanceof Error ? err.message : 'Could not resubmit verification.',
                        ),
                      )
                      .finally(() => setSubmitBusy(false));
                  }}
                  onGoBackEdit={() => {
                    setShowPersonalForm(true);
                    setSubmitError(null);
                    if (activeSection !== 'all') {
                      router.push({ pathname: '/(tabs)/kyc', params: { section: 'personal' } });
                    }
                  }}
                />
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
