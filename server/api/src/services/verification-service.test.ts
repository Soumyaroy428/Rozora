import { type PrismaClient } from '@rozora/db';
import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../lib/errors.js';
import { StorageService } from './storage-service.js';
import { VerificationService, assertVerificationTransition } from './verification-service.js';

describe('CP-07 Manual-first VerificationService', () => {
  it('blocks future disabled providers (AADHAAR_OTP, DIGILOCKER) and keeps MANUAL active', async () => {
    const prisma = {} as PrismaClient;
    const service = new VerificationService(
      prisma,
      new StorageService({ signingSecret: 'test-key-12345' }),
    );

    expect(service.getProviderAvailability()).toEqual({
      MANUAL: true,
      AADHAAR_OTP: false,
      DIGILOCKER: false,
    });

    await expect(
      service.submitManualVerification('worker-1', {
        method: 'AADHAAR_OTP',
        documentType: 'AADHAAR_OPTIONAL',
        secureDocumentReferences: ['worker-documents/worker-1/a.jpg'],
        consentVersion: 'mvp-v1.0',
        consentGiven: true,
      }),
    ).rejects.toThrow(AppError);

    await expect(
      service.submitManualVerification('worker-1', {
        method: 'DIGILOCKER',
        documentType: 'VOTER_ID',
        secureDocumentReferences: ['worker-documents/worker-1/a.jpg'],
        consentVersion: 'mvp-v1.0',
        consentGiven: true,
      }),
    ).rejects.toThrow(AppError);
  });

  it('enforces state machine, consent, ownership, audit log, and strips internal notes for workers', async () => {
    const records = new Map<string, Record<string, unknown>>();
    const audits: Array<Record<string, unknown>> = [];
    let lastUserKyc = 'PENDING';

    const prisma = {
      identityVerification: {
        create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
          const rec: Record<string, unknown> = { id: 'ver-1', ...data };
          records.set('ver-1', rec);
          return {
            id: rec.id,
            verificationReference: rec.verificationReference,
            verificationMethod: rec.verificationMethod,
            verificationStatus: rec.verificationStatus,
            documentType: rec.documentType,
            consentVersion: rec.consentVersion,
            consentTimestamp: rec.consentTimestamp,
            submittedAt: rec.submittedAt,
            reviewedAt: null,
            rejectionReason: null,
            resubmissionRequired: false,
          };
        }),
        findUnique: vi.fn(
          async ({ where }: { where: { id: string } }) => records.get(where.id) ?? null,
        ),
        update: vi.fn(
          async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
            const next = { ...records.get(where.id), ...data };
            records.set(where.id, next);
            return next;
          },
        ),
      },
      user: {
        update: vi.fn(async ({ data }: { data: { kycStatus: string } }) => {
          lastUserKyc = data.kycStatus;
          return { kycStatus: lastUserKyc };
        }),
      },
      adminAuditLog: {
        create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
          audits.push(data);
          return data;
        }),
      },
    } as unknown as PrismaClient;

    const service = new VerificationService(
      prisma,
      new StorageService({ signingSecret: 'test-key-12345' }),
    );

    // Cross-worker document ref rejected
    await expect(
      service.submitManualVerification('worker-1', {
        documentType: 'VOTER_ID',
        secureDocumentReferences: ['worker-documents/worker-2/front.jpg'],
        consentVersion: 'mvp-v1.0',
        consentGiven: true,
      }),
    ).rejects.toThrow(AppError);

    const submitted = await service.submitManualVerification('worker-1', {
      documentType: 'VOTER_ID',
      secureDocumentReferences: ['worker-documents/worker-1/front.jpg'],
      consentVersion: 'mvp-v1.0',
      consentGiven: true,
    });
    expect(submitted.verificationStatus).toBe('PENDING');
    expect(submitted.verificationReference).toMatch(/^VER-/);
    expect('internalNote' in submitted).toBe(false);

    // Reject requires reason
    await expect(service.adminDecide('admin-1', 'ver-1', { decision: 'REJECT' })).rejects.toThrow(
      AppError,
    );

    // Admin approve syncs User.kycStatus and writes audit log
    const approved = await service.adminDecide('admin-1', 'ver-1', {
      decision: 'APPROVE',
      internalNote: 'Clear photo matched name.',
    });
    expect(approved.verificationStatus).toBe('VERIFIED');
    expect(lastUserKyc).toBe('VERIFIED');
    expect(audits.some((a) => a.action === 'VERIFICATION_APPROVE')).toBe(true);

    // Cannot revert VERIFIED -> REJECTED
    expect(() => assertVerificationTransition('VERIFIED', 'REJECTED')).toThrow(AppError);
  });
});
