import Fastify from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { type PrismaClient } from '@rozora/db';
import { AppError } from '../lib/errors.js';
import { sendError } from '../lib/response.js';
import { type SessionService } from '../services/session-service.js';
import { StorageService } from '../services/storage-service.js';
import { VerificationService } from '../services/verification-service.js';
import { registerVerificationRoutes } from './verifications.js';

function makeSessionService(
  tokens: Record<string, { sub: string; role: 'WORKER' | 'EMPLOYER' | 'ADMIN' }>,
) {
  return {
    verifyAccessToken: vi.fn(async (token: string) => {
      const user = tokens[token];
      if (!user) throw new AppError(401, 'UNAUTHORIZED', 'Invalid token');
      return { ...user, kycStatus: 'PENDING', jti: 'jti-1' };
    }),
  } as unknown as SessionService;
}

describe('CP-11 Verification RBAC & Audit Logs', () => {
  it('enforces 401 unauthenticated, 403 cross-role, and allows ADMIN decisions with audit trail', async () => {
    const audits: Array<Record<string, unknown>> = [];
    const prisma = {
      identityVerification: {
        findMany: vi.fn(async () => []),
        findUnique: vi.fn(async () => ({
          id: '11111111-1111-4111-8111-111111111111',
          workerId: 'worker-1',
          verificationStatus: 'PENDING',
          verificationReference: 'VER-ABCDE12345',
          secureDocumentReferences: ['worker-documents/worker-1/front.jpg'],
        })),
        update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
          id: '11111111-1111-4111-8111-111111111111',
          workerId: 'worker-1',
          verificationReference: 'VER-ABCDE12345',
          ...data,
        })),
      },
      user: { update: vi.fn(async () => ({})) },
      adminAuditLog: {
        create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
          audits.push(data);
          return data;
        }),
      },
    } as unknown as PrismaClient;

    const app = Fastify({ logger: false });
    app.setErrorHandler((err, req, reply) => {
      if (err instanceof AppError) {
        return sendError(req, reply, err.statusCode, err.code, err.message);
      }
      return sendError(req, reply, 500, 'INTERNAL', 'error');
    });

    const sessionService = makeSessionService({
      worker_tok: { sub: 'worker-1', role: 'WORKER' },
      employer_tok: { sub: 'emp-1', role: 'EMPLOYER' },
      admin_tok: { sub: 'admin-1', role: 'ADMIN' },
    });
    const service = new VerificationService(
      prisma,
      new StorageService({ signingSecret: 'test-key-12345' }),
    );
    registerVerificationRoutes(app, service, sessionService);
    await app.ready();

    // Unauthenticated -> 401
    expect(
      (await app.inject({ method: 'GET', url: '/api/v1/admin/verifications' })).statusCode,
    ).toBe(401);
    expect((await app.inject({ method: 'GET', url: '/api/v1/verifications/me' })).statusCode).toBe(
      401,
    );

    // WORKER cannot access ADMIN queue or decisions -> 403
    expect(
      (
        await app.inject({
          method: 'GET',
          url: '/api/v1/admin/verifications',
          headers: { authorization: 'Bearer worker_tok' },
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/v1/admin/verifications/11111111-1111-4111-8111-111111111111/decision',
          headers: { authorization: 'Bearer worker_tok' },
          payload: { decision: 'APPROVE' },
        })
      ).statusCode,
    ).toBe(403);

    // EMPLOYER blocked from worker & admin verification routes -> 403
    expect(
      (
        await app.inject({
          method: 'GET',
          url: '/api/v1/verifications/me',
          headers: { authorization: 'Bearer employer_tok' },
        })
      ).statusCode,
    ).toBe(403);

    // ADMIN can list, fetch short-lived signed doc URL, and approve with audit trail
    expect(
      (
        await app.inject({
          method: 'GET',
          url: '/api/v1/admin/verifications',
          headers: { authorization: 'Bearer admin_tok' },
        })
      ).statusCode,
    ).toBe(200);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/v1/admin/verifications/11111111-1111-4111-8111-111111111111/document-url',
          headers: { authorization: 'Bearer admin_tok' },
          payload: { objectKey: 'worker-documents/worker-1/front.jpg' },
        })
      ).statusCode,
    ).toBe(200);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/v1/admin/verifications/11111111-1111-4111-8111-111111111111/decision',
          headers: { authorization: 'Bearer admin_tok' },
          payload: { decision: 'APPROVE', internalNote: 'ID verified' },
        })
      ).statusCode,
    ).toBe(200);

    expect(audits.map((a) => a.action)).toEqual([
      'VERIFICATION_DOCUMENT_ACCESSED',
      'VERIFICATION_APPROVE',
    ]);
    await app.close();
  });
});
