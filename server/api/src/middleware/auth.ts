import { type PrismaClient, type UserRole } from '@rozora/db';
import type { FastifyRequest, preHandlerHookHandler } from 'fastify';
import { AppError } from '../lib/errors.js';
import { type AccessTokenClaims, type SessionService } from '../services/session-service.js';

declare module 'fastify' {
  interface FastifyRequest {
    user?: AccessTokenClaims;
  }
}

export function authenticate(sessionService: SessionService): preHandlerHookHandler {
  return async (req: FastifyRequest) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'UNAUTHORIZED', 'Missing or invalid Authorization Bearer header');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw new AppError(401, 'UNAUTHORIZED', 'Missing Bearer token');
    }

    req.user = await sessionService.verifyAccessToken(token);
  };
}

export function requireRole(...allowedRoles: UserRole[]): preHandlerHookHandler {
  return async (req: FastifyRequest) => {
    if (!req.user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    if (!allowedRoles.includes(req.user.role)) {
      throw new AppError(403, 'FORBIDDEN', 'Insufficient role permissions');
    }
  };
}

export async function assertStoreOwnership(
  prisma: PrismaClient,
  storeId: string,
  employerId: string,
) {
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: {
      id: true,
      employerId: true,
      hubSlug: true,
      name: true,
      addressLine: true,
      geofenceRadiusM: true,
    },
  });

  if (!store) {
    throw new AppError(404, 'STORE_NOT_FOUND', 'Store not found');
  }

  if (store.employerId !== employerId) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have access to this store');
  }

  return store;
}
