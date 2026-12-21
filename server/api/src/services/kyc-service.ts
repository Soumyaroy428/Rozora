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

const DIGILOCKER_STATE_TTL_SEC = 600;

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

  async startDigiLocker(
    userId: string,
    defaultCallbackUrl: string,
  ): Promise<{
    authorizeUrl: string;
    state: string;
    mode: DigiLockerProviderAdapter['mode'];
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

    const state = randomBytes(24).toString('hex');
    const codeVerifier = randomBytes(32).toString('base64url');
    const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url');
    const redirectUri = this.digilockerRedirectUri?.trim() || defaultCallbackUrl;

    await this.redis.set(
      `digilocker:oauth:${state}`,
      JSON.stringify({ userId, codeVerifier, redirectUri }),
      'EX',
      DIGILOCKER_STATE_TTL_SEC,
    );

    const authorizeUrl = this.digilockerProvider.buildAuthorizeUrl({
      state,
      codeChallenge,
      redirectUri,
    });

    return {
      authorizeUrl,
      state,
      mode: this.digilockerProvider.mode,
    };
  }

  async exchangeDigiLockerCode(
    userId: string,
    input: { code: string; state: string },
  ): Promise<{ draft: DigiLockerProfileDraft; source: 'DIGILOCKER' }> {
    if (!this.redis) {
      throw new AppError(503, 'DIGILOCKER_UNAVAILABLE', 'Session store unavailable');
    }

    const key = `digilocker:oauth:${input.state}`;
    const raw = await this.redis.get(key);
    await this.redis.del(key);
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

    return { draft, source: 'DIGILOCKER' };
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
