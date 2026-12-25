import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { AppError } from '../lib/errors.js';

export interface SignedUrlResult {
  objectKey: string;
  url: string;
  expiresAt: string;
}

export type AllowedDocumentMime = 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';

export const MAX_DOCUMENT_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_DOCUMENT_MIMES: ReadonlySet<string> = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

export function validateDocumentUploadMeta(input: {
  contentType: string;
  sizeBytes?: number;
  originalFileName?: string;
}): AllowedDocumentMime {
  const mime = input.contentType.trim().toLowerCase();
  if (!ALLOWED_DOCUMENT_MIMES.has(mime)) {
    throw new AppError(
      400,
      'UNSUPPORTED_DOCUMENT_TYPE',
      'Only JPG, PNG, WebP, and PDF documents are allowed.',
    );
  }
  if (input.sizeBytes !== undefined) {
    if (!Number.isFinite(input.sizeBytes) || input.sizeBytes <= 0) {
      throw new AppError(400, 'INVALID_FILE_SIZE', 'Document file cannot be empty.');
    }
    if (input.sizeBytes > MAX_DOCUMENT_SIZE_BYTES) {
      throw new AppError(413, 'FILE_TOO_LARGE', 'Document file exceeds the 5 MB limit.');
    }
  }
  if (input.originalFileName) {
    const lower = input.originalFileName.trim().toLowerCase();
    if (/\.(exe|bat|cmd|sh|ps1|js|mjs|ts|php|py|html?|svg|dll|apk|msi)$/.test(lower)) {
      throw new AppError(400, 'DISALLOWED_FILE_TYPE', 'Executable or script files are blocked.');
    }
  }
  return mime as AllowedDocumentMime;
}

export function validateDocumentMagicBytes(
  contentType: AllowedDocumentMime,
  header: Uint8Array,
): boolean {
  if (header.length < 4) return false;
  if (contentType === 'image/jpeg') {
    return header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  }
  if (contentType === 'image/png') {
    return header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47;
  }
  if (contentType === 'application/pdf') {
    return (
      header.length >= 5 &&
      header[0] === 0x25 &&
      header[1] === 0x50 &&
      header[2] === 0x44 &&
      header[3] === 0x46 &&
      header[4] === 0x2d
    );
  }
  // WebP: RIFF????WEBP
  return (
    header.length >= 12 &&
    header[0] === 0x52 &&
    header[1] === 0x49 &&
    header[2] === 0x46 &&
    header[3] === 0x46 &&
    header[8] === 0x57 &&
    header[9] === 0x45 &&
    header[10] === 0x42 &&
    header[11] === 0x50
  );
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

  createAdminDocumentReadUrl(input: { objectKey: string; ttlSeconds?: number }): SignedUrlResult {
    if (!input.objectKey.startsWith('worker-documents/') || input.objectKey.includes('..')) {
      throw new AppError(400, 'INVALID_OBJECT_KEY', 'Invalid worker document object key');
    }
    const ttlSeconds = Math.min(input.ttlSeconds ?? 120, 300);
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
