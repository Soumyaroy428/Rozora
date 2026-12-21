import { type PrismaClient } from '@rozora/db';
import { educationDetailsSchema } from '@rozora/validators';
import { describe, expect, it, vi } from 'vitest';
import { SandboxKycProvider } from './kyc-provider.js';
import { KycService } from './kyc-service.js';

describe('Education Details (Stage 3)', () => {
  it('requires college, course, department, and academic year for STUDENT workers', () => {
    const invalid = educationDetailsSchema.safeParse({
      workerType: 'STUDENT',
      highestQualification: 'B.Tech',
    });
    expect(invalid.success).toBe(false);
    if (!invalid.success) {
      const paths = invalid.error.issues.map((i) => i.path.join('.'));
      expect(paths).toEqual(
        expect.arrayContaining(['collegeName', 'courseName', 'department', 'academicYear']),
      );
    }

    const validGeneral = educationDetailsSchema.safeParse({
      workerType: 'GENERAL',
      highestQualification: 'Higher Secondary (12th)',
    });
    expect(validGeneral.success).toBe(true);
  });

  it('saves STUDENT education details with PENDING student ID status', async () => {
    const prisma = {
      user: {
        update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
          id: 'worker-1',
          ...data,
        })),
      },
    } as unknown as PrismaClient;

    const service = new KycService(prisma, new SandboxKycProvider());
    const result = await service.saveEducationDetails('worker-1', {
      workerType: 'STUDENT',
      highestQualification: 'B.Tech',
      collegeName: 'Techno India Salt Lake',
      courseName: 'B.Tech',
      department: 'CSE',
      academicYear: 3,
      studentIdNumber: 'TISL-2024-042',
    });

    expect(result.workerType).toBe('STUDENT');
    expect(result.studentIdStatus).toBe('PENDING');
    expect(result.academicYear).toBe(3);
  });

  it('clears student-only fields and marks NOT_REQUIRED for GENERAL workers', async () => {
    const prisma = {
      user: {
        update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
          id: 'worker-2',
          ...data,
        })),
      },
    } as unknown as PrismaClient;

    const service = new KycService(prisma, new SandboxKycProvider());
    const result = await service.saveEducationDetails('worker-2', {
      workerType: 'GENERAL',
      highestQualification: 'Graduate (B.Com)',
      collegeName: 'Should be cleared',
      studentIdNumber: 'OLD-ID',
    });

    expect(result.workerType).toBe('GENERAL');
    expect(result.collegeName).toBeNull();
    expect(result.courseName).toBeNull();
    expect(result.department).toBeNull();
    expect(result.academicYear).toBeNull();
    expect(result.studentIdNumber).toBeNull();
    expect(result.studentIdStatus).toBe('NOT_REQUIRED');
  });
});
