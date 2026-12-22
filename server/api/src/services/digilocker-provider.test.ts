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
      documents: [
        {
          category: 'IDENTITY',
          displayName: 'e-Aadhaar',
          documentSource: 'DIGILOCKER_ISSUED',
          issuerName: 'UIDAI',
          doctype: 'ADHAR',
        },
        {
          category: 'IDENTITY',
          displayName: 'Aadhaar Card',
          documentSource: 'DIGILOCKER_ISSUED',
          doctype: 'ADHAR',
        },
        {
          category: 'IDENTITY',
          displayName: 'PANCR',
          documentSource: 'DIGILOCKER_ISSUED',
          doctype: 'PANCR',
        },
      ],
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
    expect(exchanged.retrievalStatus).toBe('FULL');
    expect(exchanged.missingCategories).toEqual([]);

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

  it('supports requestedCategories, atomic GETDEL replay protection, cancel ownership, and rate limiting', async () => {
    const store = new Map<string, string>();
    const counts = new Map<string, number>();
    const auditLogs: Array<Record<string, unknown>> = [];
    const redis = {
      set: vi.fn(async (key: string, value: string) => {
        store.set(key, value);
        return 'OK';
      }),
      get: vi.fn(async (key: string) => store.get(key) ?? null),
      getdel: vi.fn(async (key: string) => {
        const val = store.get(key) ?? null;
        store.delete(key);
        return val;
      }),
      del: vi.fn(async (key: string) => (store.delete(key) ? 1 : 0)),
      incr: vi.fn(async (key: string) => {
        const next = (counts.get(key) ?? 0) + 1;
        counts.set(key, next);
        return next;
      }),
      expire: vi.fn(async () => 1),
    } as unknown as Redis;

    const prisma = {
      user: {
        findFirst: vi.fn().mockResolvedValue(null),
        update: vi.fn(async () => ({ id: 'user-1' })),
      },
      adminAuditLog: {
        create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
          auditLogs.push(data);
          return data;
        }),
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
      ['IDENTITY', 'STUDENT', 'IDENTITY'],
    );
    expect(started.requestedCategories).toEqual(['IDENTITY', 'STUDENT']);
    expect(started.expiresInSeconds).toBe(600);

    // Cross-user cancellation forbidden
    await expect(service.cancelDigiLockerSession('user-2', started.state)).rejects.toThrow(
      AppError,
    );

    // Owner can cancel
    await expect(service.cancelDigiLockerSession('user-1', started.state)).resolves.toEqual({
      cancelled: true,
    });
    expect(auditLogs.some((l) => l.action === 'DIGILOCKER_SESSION_CANCELLED')).toBe(true);

    // Replay / post-cancel exchange rejected atomically via GETDEL
    const s2 = await service.startDigiLocker(
      'user-1',
      'http://localhost:4000/api/v1/kyc/digilocker/callback',
      ['IDENTITY', 'STUDENT'],
    );
    const partial = await service.exchangeDigiLockerCode('user-1', {
      code: 'sandbox_ok',
      state: s2.state,
    });
    expect(partial.retrievalStatus).toBe('PARTIAL');
    expect(partial.missingCategories).toEqual(['STUDENT']);
    await expect(
      service.exchangeDigiLockerCode('user-1', { code: 'sandbox_ok', state: s2.state }),
    ).rejects.toThrow(AppError);

    // Rate limit trips after 5 starts in window
    for (let i = 0; i < 3; i++) {
      await service.startDigiLocker(
        'user-1',
        'http://localhost:4000/api/v1/kyc/digilocker/callback',
      );
    }
    await expect(
      service.startDigiLocker('user-1', 'http://localhost:4000/api/v1/kyc/digilocker/callback'),
    ).rejects.toThrow(AppError);
  });

  it('covers mismatch flagging, optional removal, IDOR protection, submission, resubmission, and decoupled status', async () => {
    const docs = new Map<string, Record<string, unknown>>([
      [
        'doc-id',
        {
          id: 'doc-id',
          workerId: 'user-1',
          documentType: 'IDENTITY',
          documentSource: 'DIGILOCKER_ISSUED',
          displayName: 'e-Aadhaar',
          verificationStatus: 'VERIFICATION_PENDING',
          mismatchNote: null,
        },
      ],
      [
        'doc-edu',
        {
          id: 'doc-edu',
          workerId: 'user-1',
          documentType: 'EDUCATION',
          documentSource: 'DIGILOCKER_ISSUED',
          displayName: 'Degree Certificate',
          verificationStatus: 'VERIFICATION_PENDING',
          mismatchNote: null,
        },
      ],
    ]);
    const userState = {
      id: 'user-1',
      role: 'WORKER',
      phone: '+919999999999',
      email: null,
      fullName: 'Aarav Sen',
      dobYear: 2002,
      kycStatus: 'PENDING' as 'PENDING' | 'VERIFIED' | 'REJECTED',
      panVerified: false,
      upiVpa: null as string | null,
      personalDetailsCompletedAt: null as Date | null,
      educationCompletedAt: new Date(),
    };
    const prisma = {
      user: {
        findUnique: vi.fn(async () => ({ ...userState })),
        update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
          Object.assign(userState, data);
          return { ...userState };
        }),
      },
      workerDocument: {
        findFirst: vi.fn(async ({ where }: { where: { id: string; workerId: string } }) => {
          const doc = docs.get(where.id);
          return doc && doc.workerId === where.workerId ? doc : null;
        }),
        findMany: vi.fn(async ({ where }: { where: { workerId: string } }) =>
          Array.from(docs.values()).filter((d) => d.workerId === where.workerId),
        ),
        update: vi.fn(
          async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
            const next = { ...docs.get(where.id), ...data };
            docs.set(where.id, next);
            return next;
          },
        ),
        delete: vi.fn(async ({ where }: { where: { id: string } }) => {
          docs.delete(where.id);
        }),
      },
      adminAuditLog: { create: vi.fn(async ({ data }: { data: unknown }) => data) },
    } as unknown as PrismaClient;

    const service = new KycService(prisma, new SandboxKycProvider(), 'test-pepper');

    // Submit requires saved personal details
    await expect(service.submitVerification('user-1')).rejects.toThrow(AppError);

    // Private document upload & cross-worker read rejection (IDOR)
    const upload = service.createDocumentUploadUrl('user-1', 'application/pdf');
    expect(upload.objectKey.startsWith('worker-documents/user-1/')).toBe(true);

    // Cross-worker mismatch / delete blocked
    await expect(
      service.flagDocumentMismatch('user-2', 'doc-id', 'Address changed'),
    ).rejects.toThrow(AppError);
    await expect(service.removeOptionalDocument('user-2', 'doc-edu')).rejects.toThrow(AppError);

    // Owner cannot remove required IDENTITY document, can flag mismatch
    await expect(service.removeOptionalDocument('user-1', 'doc-id')).rejects.toThrow(AppError);
    const flagged = await service.flagDocumentMismatch('user-1', 'doc-id', 'Updated street name');
    expect(flagged.mismatchNote).toBe('Updated street name');

    // Owner can remove optional EDUCATION document
    await expect(service.removeOptionalDocument('user-1', 'doc-edu')).resolves.toEqual({
      removed: true,
      id: 'doc-edu',
    });

    // After personal details saved, submission stays VERIFICATION_PENDING (never auto-VERIFIED)
    userState.personalDetailsCompletedAt = new Date();
    const submitted = await service.submitVerification('user-1');
    expect(submitted.status).toBe('VERIFICATION_PENDING');

    // Decoupled status: payoutSetupComplete is independent of identity verification
    const status = await service.getVerificationStatus('user-1');
    expect(status.payoutSetupComplete).toBe(false);
    expect(status.mismatchedDocumentsCount).toBe(1);

    // Rejection -> resubmission resets to PENDING; VERIFIED stays untouched
    userState.kycStatus = 'REJECTED';
    const retried = await service.retryVerification('user-1', 'Re-submitted updated address');
    expect(retried.resubmitted).toBe(true);
    expect(userState.kycStatus).toBe('PENDING');

    userState.kycStatus = 'VERIFIED';
    const alreadyVerified = await service.retryVerification('user-1');
    expect(alreadyVerified.resubmitted).toBe(false);
  });
});
