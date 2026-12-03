import { createHmac } from 'node:crypto';
import { type KycStatus, type PrismaClient } from '@rozora/db';
import { AppError } from '../lib/errors.js';
import { type KycProviderAdapter } from './kyc-provider.js';

export class KycService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly provider: KycProviderAdapter,
    private readonly pepper = 'rozora-kyc-pepper',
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
}
