import type { FastifyReply, FastifyRequest } from 'fastify';

export interface ApiEnvelope<T> {
  success: boolean;
  data: T | null;
  error: {
    code: string;
    message: string;
  } | null;
  requestId: string;
}

export function sendSuccess<T>(
  req: FastifyRequest,
  reply: FastifyReply,
  data: T,
  statusCode = 200,
): FastifyReply {
  const body: ApiEnvelope<T> = {
    success: true,
    data,
    error: null,
    requestId: String(req.id),
  };
  return reply.code(statusCode).send(body);
}

export function sendError(
  req: FastifyRequest,
  reply: FastifyReply,
  statusCode: number,
  code: string,
  message: string,
): FastifyReply {
  const body: ApiEnvelope<null> = {
    success: false,
    data: null,
    error: { code, message },
    requestId: String(req.id),
  };
  return reply.code(statusCode).send(body);
}
