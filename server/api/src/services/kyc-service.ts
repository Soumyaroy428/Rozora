import { createHash, createHmac, randomBytes } from 'node:crypto';
import { type KycStatus, type PrismaClient } from '@rozora/db';
import { type Redis } from 'ioredis';
import { AppError } from '../lib/errors.js';
import {
  type DigiLockerProfileDraft,
  type DigiLockerProviderAdapter,
  type GenderValue,
  SandboxDigiLockerProvider,
} from './digilocker-provider.js';
import { type KycProviderAdapter } from './kyc-provider.js';
import { StorageService } from './storage-service.js';

const DIGILOCKER_STATE_TTL_SEC = 600;
const DIGILOCKER_START_RATE_LIMIT = 5;
const DIGILOCKER_START_RATE_WINDOW_SEC = 600;

export type DigiLockerCategory = 'IDENTITY' | 'ADDRESS' | 'EDUCATION' | 'STUDENT';

function hashStateRef(state: string): string {
  return createHash('sha256').update(state).digest('hex').slice(0, 24);
}

export const PERSONAL_DETAILS_SELECT = {
  id: true,
  role: true,
  phone: true,
  email: true,
  fullName: true,
  dobYear: true,
  gender: true,
  addressLine: true,
  city: true,
  state: true,
  pincode: true,
  personalDetailsSource: true,
  personalDetailsCompletedAt: true,
  workerType: true,
  highestQualification: true,
  collegeName: true,
  courseName: true,
  department: true,
  academicYear: true,
  studentIdNumber: true,
  studentIdStatus: true,
  educationCompletedAt: true,
  kycStatus: true,
  panVerified: true,
} as const;

export class KycService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly provider: KycProviderAdapter,
    private readonly pepper = 'rozora-kyc-pepper',
    private readonly digilockerProvider: DigiLockerProviderAdapter = new SandboxDigiLockerProvider(),
    private readonly redis?: Redis,
    private readonly digilockerRedirectUri?: string,
    private readonly storageService: StorageService = new StorageService(),
  ) {}

  private hashAadhaarRef(referenceId: string): string {
    return createHmac('sha256', this.pepper).update(referenceId).digest('hex');
  }

  async verifyAadhaar(
    userId: string,
    input: { referenceId: string; fullName: string; dobYear: number },
  ): Promise<{ kycStatus: KycStatus; fullName: string }> {
    const result = await this.provider.verifyAadhaarOkyc(input);

    if (!result.verified || result.ageYears < 18) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { kycStatus: 'REJECTED' },
      });
      throw new AppError(
        422,
        result.ageYears < 18 ? 'UNDERAGE_WORKER' : 'AADHAAR_REJECTED',
        result.rejectionReason ?? 'Worker must be at least 18 years old',
      );
    }

    const aadhaarRefHash = this.hashAadhaarRef(input.referenceId);
    const duplicate = await this.prisma.user.findFirst({
      where: {
        aadhaarRefHash,
        NOT: { id: userId },
      },
      select: { id: true },
    });

    if (duplicate) {
      throw new AppError(409, 'DUPLICATE_AADHAAR', 'Aadhaar reference is already linked');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        fullName: result.fullName,
        aadhaarRefHash,
        kycStatus: 'PENDING',
      },
      select: { kycStatus: true, fullName: true },
    });

    return updated;
  }

  async verifyPan(userId: string, pan: string): Promise<{ panVerified: boolean }> {
    const result = await this.provider.verifyPan(pan);
    if (!result.verified) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { panVerified: false, kycStatus: 'REJECTED' },
      });
      throw new AppError(422, 'PAN_REJECTED', result.rejectionReason ?? 'PAN verification failed');
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { panVerified: true },
    });

    return { panVerified: true };
  }

  async verifyUpiPennyDrop(
    userId: string,
    upiVpa: string,
  ): Promise<{
    verified: boolean;
    registeredName: string;
    nameMatchScore: number;
    kycStatus: KycStatus;
  }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { fullName: true, aadhaarRefHash: true, panVerified: true },
    });

    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
    }

    const result = await this.provider.verifyUpiPennyDrop(upiVpa, user.fullName);
    const allStepsOk =
      Boolean(user.aadhaarRefHash) &&
      user.panVerified &&
      result.verified &&
      result.nameMatchScore >= 80;

    const nextStatus: KycStatus = allStepsOk ? 'VERIFIED' : 'PENDING';

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        upiVpa,
        kycStatus: nextStatus,
      },
    });

    return {
      verified: result.verified,
      registeredName: result.registeredName,
      nameMatchScore: result.nameMatchScore,
      kycStatus: nextStatus,
    };
  }

  getDigiLockerStatus(): {
    available: boolean;
    mode: DigiLockerProviderAdapter['mode'];
  } {
    return {
      available: this.digilockerProvider.mode !== 'unconfigured',
      mode: this.digilockerProvider.mode,
    };
  }

  private async recordAudit(
    userId: string,
    action: string,
    targetId: string,
    metadata: Record<string, string | number | boolean | string[]>,
  ): Promise<void> {
    if (!this.prisma.adminAuditLog?.create) return;
    try {
      await this.prisma.adminAuditLog.create({
        data: {
          actorId: userId,
          actorType: 'SYSTEM_CRON',
          action,
          targetId,
          metadata,
        },
      });
    } catch {
      // Audit logging must not block user flow on transient failures
    }
  }

  private async consumeState(state: string): Promise<string | null> {
    if (!this.redis) return null;
    const key = `digilocker:oauth:${state}`;
    const redisWithGetDel = this.redis as Redis & {
      getdel?: (k: string) => Promise<string | null>;
    };
    if (typeof redisWithGetDel.getdel === 'function') {
      return redisWithGetDel.getdel(key);
    }
    const raw = await this.redis.get(key);
    if (raw !== null) {
      await this.redis.del(key);
    }
    return raw;
  }

  async startDigiLocker(
    userId: string,
    defaultCallbackUrl: string,
    requestedCategories: DigiLockerCategory[] = ['IDENTITY'],
  ): Promise<{
    authorizeUrl: string;
    state: string;
    mode: DigiLockerProviderAdapter['mode'];
    requestedCategories: DigiLockerCategory[];
    expiresInSeconds: number;
  }> {
    if (this.digilockerProvider.mode === 'unconfigured') {
      throw new AppError(
        503,
        'DIGILOCKER_NOT_CONFIGURED',
        'DigiLocker API credentials are not configured on the server; use manual entry instead.',
      );
    }
    if (!this.redis) {
      throw new AppError(503, 'DIGILOCKER_UNAVAILABLE', 'Session store unavailable');
    }

    const rateKey = `digilocker:rate:${userId}`;
    const redisWithIncr = this.redis as Redis & {
      incr?: (k: string) => Promise<number>;
      expire?: (k: string, seconds: number) => Promise<number>;
    };
    if (typeof redisWithIncr.incr === 'function') {
      const count = await redisWithIncr.incr(rateKey);
      if (count === 1 && typeof redisWithIncr.expire === 'function') {
        await redisWithIncr.expire(rateKey, DIGILOCKER_START_RATE_WINDOW_SEC);
      }
      if (count > DIGILOCKER_START_RATE_LIMIT) {
        throw new AppError(
          429,
          'DIGILOCKER_RATE_LIMITED',
          'Too many DigiLocker connection attempts. Please wait a few minutes and try again.',
        );
      }
    }

    const state = randomBytes(24).toString('hex');
    const codeVerifier = randomBytes(32).toString('base64url');
    const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url');
    const redirectUri = this.digilockerRedirectUri?.trim() || defaultCallbackUrl;
    const uniqueCategories = Array.from(new Set(requestedCategories));

    await this.redis.set(
      `digilocker:oauth:${state}`,
      JSON.stringify({ userId, codeVerifier, redirectUri, requestedCategories: uniqueCategories }),
      'EX',
      DIGILOCKER_STATE_TTL_SEC,
    );

    const authorizeUrl = this.digilockerProvider.buildAuthorizeUrl({
      state,
      codeChallenge,
      redirectUri,
    });

    await this.recordAudit(userId, 'DIGILOCKER_SESSION_STARTED', hashStateRef(state), {
      mode: this.digilockerProvider.mode,
      requestedCategories: uniqueCategories,
    });

    return {
      authorizeUrl,
      state,
      mode: this.digilockerProvider.mode,
      requestedCategories: uniqueCategories,
      expiresInSeconds: DIGILOCKER_STATE_TTL_SEC,
    };
  }

  async cancelDigiLockerSession(userId: string, state: string): Promise<{ cancelled: true }> {
    if (!this.redis) {
      throw new AppError(503, 'DIGILOCKER_UNAVAILABLE', 'Session store unavailable');
    }
    const key = `digilocker:oauth:${state}`;
    const raw = await this.redis.get(key);
    if (!raw) {
      throw new AppError(
        404,
        'DIGILOCKER_SESSION_NOT_FOUND',
        'DigiLocker session was not found or has already expired.',
      );
    }
    const stored = JSON.parse(raw) as { userId?: string };
    if (!stored.userId || stored.userId !== userId) {
      throw new AppError(
        403,
        'DIGILOCKER_SESSION_FORBIDDEN',
        'You do not have permission to cancel this session.',
      );
    }
    await this.redis.del(key);
    await this.recordAudit(userId, 'DIGILOCKER_SESSION_CANCELLED', hashStateRef(state), {
      cancelled: true,
    });
    return { cancelled: true };
  }

  async exchangeDigiLockerCode(
    userId: string,
    input: { code: string; state: string },
  ): Promise<{
    draft: DigiLockerProfileDraft;
    source: 'DIGILOCKER';
    requestedCategories: DigiLockerCategory[];
    missingCategories: DigiLockerCategory[];
    retrievalStatus: 'FULL' | 'PARTIAL' | 'EMPTY';
  }> {
    if (!this.redis) {
      throw new AppError(503, 'DIGILOCKER_UNAVAILABLE', 'Session store unavailable');
    }

    const raw = await this.consumeState(input.state);
    if (!raw) {
      throw new AppError(
        401,
        'DIGILOCKER_STATE_INVALID',
        'DigiLocker session expired or invalid. Please retry.',
      );
    }

    const stored = JSON.parse(raw) as {
      userId?: string;
      codeVerifier?: string;
      redirectUri?: string;
      requestedCategories?: DigiLockerCategory[];
    };
    if (!stored.userId || stored.userId !== userId || !stored.codeVerifier || !stored.redirectUri) {
      throw new AppError(401, 'DIGILOCKER_STATE_INVALID', 'DigiLocker state does not match user');
    }

    const draft = await this.digilockerProvider.exchangeCode({
      code: input.code,
      codeVerifier: stored.codeVerifier,
      redirectUri: stored.redirectUri,
    });

    const digilockerIdHash = this.hashAadhaarRef(`dl:${draft.digilockerId}`);
    const duplicate = await this.prisma.user.findFirst({
      where: {
        digilockerIdHash,
        NOT: { id: userId },
      },
      select: { id: true },
    });

    if (duplicate) {
      throw new AppError(
        409,
        'DUPLICATE_DIGILOCKER',
        'This DigiLocker account is already linked to another Rozora account.',
      );
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { digilockerIdHash },
    });

    const requestedCategories: DigiLockerCategory[] = stored.requestedCategories?.length
      ? stored.requestedCategories
      : ['IDENTITY'];
    const foundCategories = new Set((draft.documents ?? []).map((doc) => doc.category));
    const missingCategories = requestedCategories.filter((cat) => !foundCategories.has(cat));
    const retrievalStatus: 'FULL' | 'PARTIAL' | 'EMPTY' =
      (draft.documents?.length ?? 0) === 0
        ? 'EMPTY'
        : missingCategories.length === 0
          ? 'FULL'
          : 'PARTIAL';

    if (this.prisma.workerDocument?.create && draft.documents?.length) {
      const retrievedAt = new Date();
      for (const doc of draft.documents) {
        try {
          await this.prisma.workerDocument.create({
            data: {
              workerId: userId,
              documentType: doc.category,
              documentSource: doc.documentSource,
              displayName: doc.displayName,
              issuerName: doc.issuerName ?? null,
              issuerDocumentReference: doc.issuerDocumentReference ?? null,
              retrievalStatus: 'RETRIEVED',
              authenticityStatus:
                doc.documentSource === 'DIGILOCKER_ISSUED' ? 'ISSUER_ATTESTED' : 'UNVERIFIED',
              verificationStatus: 'VERIFICATION_PENDING',
              sourceSnapshot: {
                displayName: doc.displayName,
                issuerName: doc.issuerName ?? null,
                doctype: doc.doctype ?? null,
                fullName: draft.fullName ?? null,
                dobYear: draft.dobYear ?? null,
              },
              consentReference: hashStateRef(input.state),
              retrievedAt,
            },
          });
        } catch {
          // Keep draft review working even if the additive migration is not yet applied
        }
      }
    }

    await this.recordAudit(userId, 'DIGILOCKER_DOCUMENTS_RETRIEVED', hashStateRef(input.state), {
      retrievalStatus,
      requestedCategories,
      missingCategories,
      documentCount: draft.documents?.length ?? 0,
    });

    return {
      draft,
      source: 'DIGILOCKER',
      requestedCategories,
      missingCategories,
      retrievalStatus,
    };
  }

  async listWorkerDocuments(userId: string) {
    return this.prisma.workerDocument.findMany({
      where: { workerId: userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        documentType: true,
        documentSource: true,
        displayName: true,
        issuerName: true,
        retrievalStatus: true,
        authenticityStatus: true,
        verificationStatus: true,
        mismatchNote: true,
        retrievedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  createDocumentUploadUrl(
    userId: string,
    contentType: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf',
  ) {
    return this.storageService.createWorkerDocumentUploadUrl({
      workerId: userId,
      contentType,
    });
  }

  async flagDocumentMismatch(userId: string, documentId: string, note: string) {
    const existing = await this.prisma.workerDocument.findFirst({
      where: { id: documentId, workerId: userId },
      select: { id: true, documentType: true },
    });
    if (!existing) {
      throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Document not found');
    }
    const updated = await this.prisma.workerDocument.update({
      where: { id: documentId },
      data: {
        mismatchNote: note.trim().slice(0, 500),
        verificationStatus: 'VERIFICATION_PENDING',
      },
      select: {
        id: true,
        documentType: true,
        verificationStatus: true,
        mismatchNote: true,
        updatedAt: true,
      },
    });
    await this.recordAudit(userId, 'DIGILOCKER_DOCUMENT_MISMATCH_FLAGGED', documentId, {
      documentType: existing.documentType,
    });
    return updated;
  }

  async removeOptionalDocument(userId: string, documentId: string) {
    const existing = await this.prisma.workerDocument.findFirst({
      where: { id: documentId, workerId: userId },
      select: { id: true, documentType: true },
    });
    if (!existing) {
      throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Document not found');
    }
    if (existing.documentType === 'IDENTITY') {
      throw new AppError(
        400,
        'IDENTITY_DOCUMENT_REQUIRED',
        'Identity document cannot be removed from verification. Report a mismatch instead.',
      );
    }
    await this.prisma.workerDocument.delete({ where: { id: documentId } });
    await this.recordAudit(userId, 'DIGILOCKER_OPTIONAL_DOCUMENT_REMOVED', documentId, {
      documentType: existing.documentType,
    });
    return { removed: true, id: documentId };
  }

  async getVerificationStatus(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        ...PERSONAL_DETAILS_SELECT,
        upiVpa: true,
      },
    });
    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
    }

    let documents: Array<{
      id: string;
      documentType: string;
      documentSource: string;
      displayName: string | null;
      verificationStatus: string;
      mismatchNote: string | null;
    }> = [];
    if (this.prisma.workerDocument?.findMany) {
      try {
        documents = await this.prisma.workerDocument.findMany({
          where: { workerId: userId },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            documentType: true,
            documentSource: true,
            displayName: true,
            verificationStatus: true,
            mismatchNote: true,
          },
        });
      } catch {
        documents = [];
      }
    }

    const outstandingRequirements: string[] = [];
    if (!user.personalDetailsCompletedAt) outstandingRequirements.push('Personal details');
    if (!user.educationCompletedAt) outstandingRequirements.push('Education details');
    if (user.kycStatus !== 'VERIFIED') outstandingRequirements.push('Identity verification');

    const payoutSetupComplete = Boolean(user.panVerified && user.upiVpa);
    const verificationStage =
      user.kycStatus === 'VERIFIED'
        ? 'VERIFIED'
        : user.kycStatus === 'REJECTED'
          ? 'REJECTED'
          : user.personalDetailsCompletedAt
            ? 'VERIFICATION_PENDING'
            : 'INCOMPLETE';

    return {
      verificationStage,
      kycStatus: user.kycStatus,
      personalDetailsCompleted: Boolean(user.personalDetailsCompletedAt),
      educationCompleted: Boolean(user.educationCompletedAt),
      payoutSetupComplete,
      outstandingRequirements,
      mismatchedDocumentsCount: documents.filter((doc) => Boolean(doc.mismatchNote)).length,
      documents,
    };
  }

  async submitVerification(userId: string, note?: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        kycStatus: true,
        personalDetailsCompletedAt: true,
        educationCompletedAt: true,
      },
    });
    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
    }
    if (!user.personalDetailsCompletedAt) {
      throw new AppError(
        400,
        'PERSONAL_DETAILS_REQUIRED',
        'Please complete and save your personal details before submitting for verification.',
      );
    }

    await this.recordAudit(userId, 'VERIFICATION_SUBMITTED', userId, {
      kycStatus: user.kycStatus,
      educationCompleted: Boolean(user.educationCompletedAt),
      ...(note?.trim() ? { hasNote: true } : {}),
    });

    return {
      submitted: true,
      status: user.kycStatus === 'VERIFIED' ? 'VERIFIED' : 'VERIFICATION_PENDING',
      message:
        user.kycStatus === 'VERIFIED'
          ? 'Your profile is already verified.'
          : 'Profile submitted for verification. You will be notified once reviewed.',
    };
  }

  async retryVerification(userId: string, note?: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { kycStatus: true, personalDetailsCompletedAt: true },
    });
    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
    }
    if (user.kycStatus === 'VERIFIED') {
      return {
        resubmitted: false,
        status: 'VERIFIED',
        message: 'Your identity is already verified.',
      };
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { kycStatus: 'PENDING' },
    });
    await this.recordAudit(userId, 'VERIFICATION_RESUBMITTED', userId, {
      previousStatus: user.kycStatus,
      ...(note?.trim() ? { hasNote: true } : {}),
    });

    return {
      resubmitted: true,
      status: 'VERIFICATION_PENDING',
      message: 'Your profile has been resubmitted for verification review.',
    };
  }

  async savePersonalDetails(
    userId: string,
    input: {
      fullName: string;
      dobYear: number;
      gender: GenderValue;
      addressLine: string;
      city: string;
      state: string;
      pincode: string;
      source: 'DIGILOCKER' | 'MANUAL';
    },
  ) {
    return this.prisma.user.update({
      where: { id: userId },
      data: {
        fullName: input.fullName,
        dobYear: input.dobYear,
        gender: input.gender,
        addressLine: input.addressLine,
        city: input.city,
        state: input.state,
        pincode: input.pincode,
        personalDetailsSource: input.source,
        personalDetailsCompletedAt: new Date(),
      },
      select: PERSONAL_DETAILS_SELECT,
    });
  }

  async saveEducationDetails(
    userId: string,
    input: {
      workerType: 'STUDENT' | 'GENERAL';
      highestQualification: string;
      collegeName?: string;
      courseName?: string;
      department?: string;
      academicYear?: number;
      studentIdNumber?: string;
    },
  ) {
    const isStudent = input.workerType === 'STUDENT';
    const trimmedStudentId = isStudent ? input.studentIdNumber?.trim() || null : null;
    // Never let clients self-mark Student ID as VERIFIED; server sets PENDING when provided.
    const studentIdStatus = isStudent
      ? trimmedStudentId
        ? 'PENDING'
        : 'NOT_SUBMITTED'
      : 'NOT_REQUIRED';

    return this.prisma.user.update({
      where: { id: userId },
      data: {
        workerType: input.workerType,
        highestQualification: input.highestQualification,
        collegeName: isStudent ? input.collegeName?.trim() || null : null,
        courseName: isStudent ? input.courseName?.trim() || null : null,
        department: isStudent ? input.department?.trim() || null : null,
        academicYear: isStudent ? (input.academicYear ?? null) : null,
        studentIdNumber: trimmedStudentId,
        studentIdStatus,
        educationCompletedAt: new Date(),
      },
      select: PERSONAL_DETAILS_SELECT,
    });
  }
}
