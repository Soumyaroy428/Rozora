import { randomBytes } from 'node:crypto';
import {
  type ManualVerificationStatus,
  type PrismaClient,
  type VerificationMethod,
} from '@rozora/db';
import { AppError } from '../lib/errors.js';
import { StorageService } from './storage-service.js';
import { type NotificationService } from './notification-service.js';

export type AdminVerificationDecision = 'APPROVE' | 'REJECT' | 'REQUEST_RESUBMISSION';

export interface VerificationProviderAdapter {
  readonly method: VerificationMethod;
  readonly active: boolean;
  assertAvailable(): void;
}

export class ManualVerificationProvider implements VerificationProviderAdapter {
  public readonly method = 'MANUAL' as const;
  public readonly active = true;

  assertAvailable(): void {
    // Active MVP verification method
  }
}

export class DisabledFutureVerificationProvider implements VerificationProviderAdapter {
  public readonly active = false;

  constructor(public readonly method: 'AADHAAR_OTP' | 'DIGILOCKER') {}

  assertAvailable(): void {
    throw new AppError(
      503,
      'PROVIDER_DISABLED',
      `${this.method} verification is disabled in the MVP. Use manual document verification instead.`,
    );
  }
}

const ALLOWED_TRANSITIONS: Record<
  ManualVerificationStatus,
  ReadonlySet<ManualVerificationStatus>
> = {
  NOT_STARTED: new Set(['PENDING']),
  PENDING: new Set(['UNDER_REVIEW', 'VERIFIED', 'REJECTED', 'RESUBMISSION_REQUIRED']),
  UNDER_REVIEW: new Set(['VERIFIED', 'REJECTED', 'RESUBMISSION_REQUIRED']),
  VERIFIED: new Set([]),
  REJECTED: new Set(['PENDING']),
  RESUBMISSION_REQUIRED: new Set(['PENDING']),
};

export function assertVerificationTransition(
  from: ManualVerificationStatus,
  to: ManualVerificationStatus,
): void {
  if (!ALLOWED_TRANSITIONS[from]?.has(to)) {
    throw new AppError(
      409,
      'INVALID_VERIFICATION_TRANSITION',
      `Cannot transition verification from ${from} to ${to}.`,
    );
  }
}

/**
 * Worker-facing projection: strictly excludes `internalNote` and `reviewedById`.
 */
export const WORKER_VERIFICATION_SELECT = {
  id: true,
  verificationReference: true,
  verificationMethod: true,
  verificationStatus: true,
  documentType: true,
  consentVersion: true,
  consentTimestamp: true,
  submittedAt: true,
  reviewedAt: true,
  rejectionReason: true,
  resubmissionRequired: true,
  createdAt: true,
  updatedAt: true,
} as const;

export const ADMIN_VERIFICATION_SELECT = {
  ...WORKER_VERIFICATION_SELECT,
  workerId: true,
  secureDocumentReferences: true,
  reviewedById: true,
  internalNote: true,
} as const;

function generateVerificationReference(): string {
  return `VER-${randomBytes(5).toString('hex').toUpperCase()}`;
}

export class VerificationService {
  private readonly providers: Record<VerificationMethod, VerificationProviderAdapter>;

  constructor(
    private readonly prisma: PrismaClient,
    private readonly storageService: StorageService = new StorageService(),
    private readonly notificationService?: NotificationService,
  ) {
    this.providers = {
      MANUAL: new ManualVerificationProvider(),
      AADHAAR_OTP: new DisabledFutureVerificationProvider('AADHAAR_OTP'),
      DIGILOCKER: new DisabledFutureVerificationProvider('DIGILOCKER'),
    };
  }

  getProviderAvailability() {
    return {
      MANUAL: this.providers.MANUAL.active,
      AADHAAR_OTP: this.providers.AADHAAR_OTP.active,
      DIGILOCKER: this.providers.DIGILOCKER.active,
    };
  }

  private async writeAudit(
    actorId: string,
    action: string,
    targetId: string,
    metadata: Record<string, string | boolean | number>,
  ): Promise<void> {
    if (!this.prisma.adminAuditLog?.create) return;
    await this.prisma.adminAuditLog.create({
      data: {
        actorId,
        actorType: 'ADMIN_USER',
        action,
        targetId,
        metadata,
      },
    });
  }

  private async notifyWorker(userId: string, title: string, body: string): Promise<void> {
    if (!this.notificationService) return;
    try {
      await this.notificationService.enqueue({
        userId,
        channel: 'PUSH',
        title,
        body,
      });
    } catch {
      // Notifications must not roll back verification decisions
    }
  }

  async submitManualVerification(
    workerId: string,
    input: {
      documentType: string;
      secureDocumentReferences: string[];
      consentVersion: string;
      consentGiven: boolean;
      method?: VerificationMethod;
    },
  ) {
    const method = input.method ?? 'MANUAL';
    this.providers[method].assertAvailable();

    if (!input.consentGiven) {
      throw new AppError(
        400,
        'CONSENT_REQUIRED',
        'Explicit consent is required before submission.',
      );
    }
    if (input.secureDocumentReferences.length === 0) {
      throw new AppError(400, 'DOCUMENTS_REQUIRED', 'At least one document reference is required.');
    }
    const expectedPrefix = `worker-documents/${workerId}/`;
    for (const ref of input.secureDocumentReferences) {
      if (!ref.startsWith(expectedPrefix) || ref.includes('..')) {
        throw new AppError(
          403,
          'INVALID_DOCUMENT_REFERENCE',
          'Document reference is not owned by worker.',
        );
      }
    }

    const record = await this.prisma.identityVerification.create({
      data: {
        workerId,
        verificationReference: generateVerificationReference(),
        verificationMethod: 'MANUAL',
        verificationStatus: 'PENDING',
        documentType: input.documentType,
        secureDocumentReferences: input.secureDocumentReferences,
        consentVersion: input.consentVersion,
        consentTimestamp: new Date(),
        submittedAt: new Date(),
        resubmissionRequired: false,
      },
      select: WORKER_VERIFICATION_SELECT,
    });

    await this.writeAudit(workerId, 'VERIFICATION_SUBMITTED', record.id, {
      method: 'MANUAL',
      documentType: input.documentType,
      reference: record.verificationReference,
    });

    await this.notifyWorker(
      workerId,
      'Documents Submitted',
      `Your identity verification (${record.verificationReference}) is pending admin review.`,
    );

    return record;
  }

  async getLatestForWorker(workerId: string) {
    const latest = await this.prisma.identityVerification.findFirst({
      where: { workerId },
      orderBy: { createdAt: 'desc' },
      select: WORKER_VERIFICATION_SELECT,
    });
    if (!latest) {
      return {
        verificationStatus: 'NOT_STARTED' as ManualVerificationStatus,
        verification: null,
        methods: this.getProviderAvailability(),
      };
    }
    return {
      verificationStatus: latest.verificationStatus,
      verification: latest,
      methods: this.getProviderAvailability(),
    };
  }

  async listForAdmin(query: { status?: ManualVerificationStatus; search?: string }) {
    const trimmed = query.search?.trim();
    return this.prisma.identityVerification.findMany({
      where: {
        ...(query.status ? { verificationStatus: query.status } : {}),
        ...(trimmed
          ? {
              OR: [{ verificationReference: { contains: trimmed, mode: 'insensitive' } }],
            }
          : {}),
      },
      orderBy: { submittedAt: 'asc' },
      take: 50,
      select: ADMIN_VERIFICATION_SELECT,
    });
  }

  async adminDecide(
    adminId: string,
    verificationId: string,
    input: {
      decision: AdminVerificationDecision;
      rejectionReason?: string;
      internalNote?: string;
    },
  ) {
    const existing = await this.prisma.identityVerification.findUnique({
      where: { id: verificationId },
      select: { id: true, workerId: true, verificationStatus: true, verificationReference: true },
    });
    if (!existing) {
      throw new AppError(404, 'VERIFICATION_NOT_FOUND', 'Verification record not found.');
    }

    const nextStatus: ManualVerificationStatus =
      input.decision === 'APPROVE'
        ? 'VERIFIED'
        : input.decision === 'REJECT'
          ? 'REJECTED'
          : 'RESUBMISSION_REQUIRED';

    assertVerificationTransition(existing.verificationStatus, nextStatus);

    if (
      (input.decision === 'REJECT' || input.decision === 'REQUEST_RESUBMISSION') &&
      !input.rejectionReason?.trim()
    ) {
      throw new AppError(
        400,
        'REJECTION_REASON_REQUIRED',
        'A clear reason is required when rejecting or requesting resubmission.',
      );
    }

    const updated = await this.prisma.identityVerification.update({
      where: { id: verificationId },
      data: {
        verificationStatus: nextStatus,
        reviewedAt: new Date(),
        reviewedById: adminId,
        rejectionReason: input.decision === 'APPROVE' ? null : input.rejectionReason!.trim(),
        internalNote: input.internalNote?.trim() ?? null,
        resubmissionRequired: input.decision === 'REQUEST_RESUBMISSION',
      },
      select: ADMIN_VERIFICATION_SELECT,
    });

    await this.prisma.user.update({
      where: { id: existing.workerId },
      data: {
        kycStatus:
          nextStatus === 'VERIFIED'
            ? 'VERIFIED'
            : nextStatus === 'REJECTED'
              ? 'REJECTED'
              : 'PENDING',
      },
    });

    await this.writeAudit(adminId, `VERIFICATION_${input.decision}`, verificationId, {
      reference: existing.verificationReference,
      fromStatus: existing.verificationStatus,
      toStatus: nextStatus,
    });

    if (input.decision === 'APPROVE') {
      await this.notifyWorker(
        existing.workerId,
        'Verification Approved',
        `Your identity verification (${existing.verificationReference}) has been approved.`,
      );
    } else if (input.decision === 'REJECT') {
      await this.notifyWorker(
        existing.workerId,
        'Verification Rejected',
        `Verification ${existing.verificationReference} was rejected: ${input.rejectionReason!.trim()}`,
      );
    } else {
      await this.notifyWorker(
        existing.workerId,
        'Resubmission Required',
        `Please resubmit documents for ${existing.verificationReference}: ${input.rejectionReason!.trim()}`,
      );
    }

    return updated;
  }

  async getDocumentReadUrlForAdmin(adminId: string, verificationId: string, objectKey: string) {
    const existing = await this.prisma.identityVerification.findUnique({
      where: { id: verificationId },
      select: { id: true, secureDocumentReferences: true },
    });
    if (!existing) {
      throw new AppError(404, 'VERIFICATION_NOT_FOUND', 'Verification record not found.');
    }
    const refs = Array.isArray(existing.secureDocumentReferences)
      ? (existing.secureDocumentReferences as string[])
      : [];
    if (!refs.includes(objectKey)) {
      throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Document not attached to this verification.');
    }
    const signed = this.storageService.createAdminDocumentReadUrl({ objectKey, ttlSeconds: 120 });
    await this.writeAudit(adminId, 'VERIFICATION_DOCUMENT_ACCESSED', verificationId, {
      ttlSeconds: 120,
    });
    return signed;
  }
}
