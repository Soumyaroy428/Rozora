import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { AppError } from '../lib/errors.js';

export interface SignedUrlResult {
  objectKey: string;
  url: string;
  expiresAt: string;
}

export class StorageService {
  private readonly signingSecret: string;
  private readonly baseUrl: string;

  constructor(options?: { signingSecret?: string; baseUrl?: string }) {
    this.signingSecret =
      options?.signingSecret ?? process.env.STORAGE_SIGNING_SECRET ?? 'rozora-dev-storage-secret';
    this.baseUrl = options?.baseUrl ?? 'https://private-storage.rozora.local';
  }

  createSignedUploadUrl(input: {
    bookingId: string;
    contentType: 'image/jpeg' | 'image/png' | 'image/webp';
    ttlSeconds?: number;
  }): SignedUrlResult {
    const ext =
      input.contentType === 'image/png'
        ? 'png'
        : input.contentType === 'image/webp'
          ? 'webp'
          : 'jpg';
    const objectKey = `attendance-selfies/${input.bookingId}/${randomUUID()}.${ext}`;
    const ttlSeconds = input.ttlSeconds ?? 120;
    const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
    const sig = this.sign('PUT', objectKey, exp);

    return {
      objectKey,
      url: `${this.baseUrl}/${objectKey}?op=put&exp=${exp}&sig=${sig}`,
      expiresAt: new Date(exp * 1000).toISOString(),
    };
  }

  createSignedReadUrl(input: { objectKey: string; ttlSeconds?: number }): SignedUrlResult {
    if (!input.objectKey.startsWith('attendance-selfies/')) {
      throw new AppError(400, 'INVALID_OBJECT_KEY', 'Invalid selfie object key');
    }
    const ttlSeconds = input.ttlSeconds ?? 300;
    const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
    const sig = this.sign('GET', input.objectKey, exp);

    return {
      objectKey: input.objectKey,
      url: `${this.baseUrl}/${input.objectKey}?op=get&exp=${exp}&sig=${sig}`,
      expiresAt: new Date(exp * 1000).toISOString(),
    };
  }

  createWorkerDocumentUploadUrl(input: {
    workerId: string;
    contentType: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
    ttlSeconds?: number;
  }): SignedUrlResult {
    const ext =
      input.contentType === 'image/png'
        ? 'png'
        : input.contentType === 'image/webp'
          ? 'webp'
          : input.contentType === 'application/pdf'
            ? 'pdf'
            : 'jpg';
    const objectKey = `worker-documents/${input.workerId}/${randomUUID()}.${ext}`;
    const ttlSeconds = input.ttlSeconds ?? 180;
    const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
    const sig = this.sign('PUT', objectKey, exp);

    return {
      objectKey,
      url: `${this.baseUrl}/${objectKey}?op=put&exp=${exp}&sig=${sig}`,
      expiresAt: new Date(exp * 1000).toISOString(),
    };
  }

  createWorkerDocumentReadUrl(input: {
    workerId: string;
    objectKey: string;
    ttlSeconds?: number;
  }): SignedUrlResult {
    const expectedPrefix = `worker-documents/${input.workerId}/`;
    if (!input.objectKey.startsWith(expectedPrefix)) {
      throw new AppError(403, 'DOCUMENT_ACCESS_DENIED', 'Invalid document object key for worker');
    }
    const ttlSeconds = input.ttlSeconds ?? 300;
    const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
    const sig = this.sign('GET', input.objectKey, exp);

    return {
      objectKey: input.objectKey,
      url: `${this.baseUrl}/${input.objectKey}?op=get&exp=${exp}&sig=${sig}`,
      expiresAt: new Date(exp * 1000).toISOString(),
    };
  }

  verifySignedToken(input: {
    method: 'PUT' | 'GET';
    objectKey: string;
    exp: number;
    sig: string;
  }): void {
    const now = Math.floor(Date.now() / 1000);
    if (input.exp < now) {
      throw new AppError(403, 'SIGNED_URL_EXPIRED', 'Signed storage URL has expired');
    }

    const expected = this.sign(input.method, input.objectKey, input.exp);
    const a = Buffer.from(input.sig, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new AppError(403, 'INVALID_SIGNATURE', 'Invalid storage URL signature');
    }
  }

  private sign(method: 'PUT' | 'GET', objectKey: string, exp: number): string {
    return createHmac('sha256', this.signingSecret)
      .update(`${method}:${objectKey}:${exp}`)
      .digest('hex');
  }
}
