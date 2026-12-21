import { type PrismaClient } from '@rozora/db';
import { type Redis } from 'ioredis';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../lib/errors.js';
import {
  createDigiLockerProvider,
  MeriPehchaanDigiLockerProvider,
  SandboxDigiLockerProvider,
  UnconfiguredDigiLockerProvider,
} from './digilocker-provider.js';
import { SandboxKycProvider } from './kyc-provider.js';
import { KycService } from './kyc-service.js';

describe('DigiLocker provider & personal details flow', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('builds PKCE S256 authorize URL and exchanges code for draft profile', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: 'dl_access_tok',
            digilockerid: 'DL123456789',
            name: 'Priya Sharma',
            dob: '1999-04-12',
            gender: 'F',
            eaadhaar: 'T',
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [{ name: 'Aadhaar Card', doctype: 'ADHAR' }, { doctype: 'PANCR' }],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          '<Certificate><CertificateData><KycRes><UidData><Poa house="22B" street="Park Street" loc="Salt Lake" dist="Kolkata" state="West Bengal" pc="700091"/></UidData></KycRes></CertificateData></Certificate>',
          { status: 200 },
        ),
      );

    const provider = new MeriPehchaanDigiLockerProvider({
      clientId: 'client_abc',
      clientSecret: 'secret_xyz',
    });

    const authUrl = new URL(
      provider.buildAuthorizeUrl({
        state: 'state_123',
        codeChallenge: 'challenge_abc',
        redirectUri: 'https://rozora-api.onrender.com/api/v1/kyc/digilocker/callback',
      }),
    );
    expect(authUrl.searchParams.get('client_id')).toBe('client_abc');
    expect(authUrl.searchParams.get('code_challenge_method')).toBe('S256');
    expect(authUrl.searchParams.get('code_challenge')).toBe('challenge_abc');

    const draft = await provider.exchangeCode({
      code: 'auth_code_1',
      codeVerifier: 'verifier_1',
      redirectUri: 'https://rozora-api.onrender.com/api/v1/kyc/digilocker/callback',
    });

    expect(fetchSpy).toHaveBeenCalledTimes(3);
    expect(draft).toEqual({
      digilockerId: 'DL123456789',
      fullName: 'Priya Sharma',
      dobYear: 1999,
      gender: 'FEMALE',
      addressLine: '22B, Park Street, Salt Lake',
      city: 'Kolkata',
      state: 'West Bengal',
      pincode: '700091',
      eaadhaarVerified: true,
      supportedDocuments: ['e-Aadhaar', 'Aadhaar Card', 'PANCR'],
    });
  });

  it('guards production mode when DigiLocker credentials are omitted', () => {
    expect(createDigiLockerProvider({ NODE_ENV: 'production' })).toBeInstanceOf(
      UnconfiguredDigiLockerProvider,
    );
    expect(createDigiLockerProvider({ NODE_ENV: 'test' })).toBeInstanceOf(
      SandboxDigiLockerProvider,
    );
  });

  it('validates OAuth state ownership, returns review draft, and persists edited personal details', async () => {
    const store = new Map<string, string>();
    const redis = {
      set: vi.fn(async (key: string, value: string) => {
        store.set(key, value);
        return 'OK';
      }),
      get: vi.fn(async (key: string) => store.get(key) ?? null),
      del: vi.fn(async (key: string) => (store.delete(key) ? 1 : 0)),
    } as unknown as Redis;

    const prisma = {
      user: {
        findFirst: vi.fn().mockResolvedValue(null),
        update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
          id: 'user-1',
          role: 'WORKER',
          phone: '+919999999999',
          email: null,
          kycStatus: 'PENDING',
          panVerified: false,
          ...data,
        })),
      },
    } as unknown as PrismaClient;

    const service = new KycService(
      prisma,
      new SandboxKycProvider(),
      'test-pepper',
      new SandboxDigiLockerProvider(),
      redis,
    );

    const started = await service.startDigiLocker(
      'user-1',
      'http://localhost:4000/api/v1/kyc/digilocker/callback',
    );
    expect(started.state).toHaveLength(48);

    // Cross-user code exchange must fail
    await expect(
      service.exchangeDigiLockerCode('user-2', { code: 'sandbox_ok', state: started.state }),
    ).rejects.toThrow(AppError);

    // Re-start for valid user
    const started2 = await service.startDigiLocker(
      'user-1',
      'http://localhost:4000/api/v1/kyc/digilocker/callback',
    );
    const exchanged = await service.exchangeDigiLockerCode('user-1', {
      code: 'sandbox_ok',
      state: started2.state,
    });
    expect(exchanged.source).toBe('DIGILOCKER');
    expect(exchanged.draft.fullName).toBe('Aarav Sen');

    // User reviews and corrects address before submission
    const saved = await service.savePersonalDetails('user-1', {
      fullName: 'Aarav Sen',
      dobYear: 2002,
      gender: 'MALE',
      addressLine: 'Flat 4B, 14 Sector V, Salt Lake',
      city: 'Kolkata',
      state: 'West Bengal',
      pincode: '700091',
      source: 'DIGILOCKER',
    });
    expect(saved.addressLine).toBe('Flat 4B, 14 Sector V, Salt Lake');
    expect(saved.personalDetailsSource).toBe('DIGILOCKER');
  });
});
