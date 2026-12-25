import { describe, expect, it } from 'vitest';
import { AppError } from '../lib/errors.js';
import {
  MAX_DOCUMENT_SIZE_BYTES,
  StorageService,
  validateDocumentMagicBytes,
  validateDocumentUploadMeta,
} from './storage-service.js';

describe('CP-05 Document upload security', () => {
  it('allows valid MIME types and blocks executables / oversized files', () => {
    expect(
      validateDocumentUploadMeta({
        contentType: 'application/pdf',
        sizeBytes: 1024,
        originalFileName: 'voter-id.pdf',
      }),
    ).toBe('application/pdf');

    expect(() => validateDocumentUploadMeta({ contentType: 'text/html', sizeBytes: 100 })).toThrow(
      AppError,
    );
    expect(() =>
      validateDocumentUploadMeta({
        contentType: 'image/jpeg',
        sizeBytes: MAX_DOCUMENT_SIZE_BYTES + 1,
      }),
    ).toThrow(AppError);
    expect(() =>
      validateDocumentUploadMeta({
        contentType: 'image/jpeg',
        sizeBytes: 100,
        originalFileName: 'payload.exe',
      }),
    ).toThrow(AppError);
  });

  it('validates file magic bytes for JPEG, PNG, PDF, and WebP', () => {
    expect(validateDocumentMagicBytes('image/jpeg', new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(
      true,
    );
    expect(validateDocumentMagicBytes('image/png', new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe(
      true,
    );
    expect(
      validateDocumentMagicBytes('application/pdf', new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])),
    ).toBe(true);
    expect(validateDocumentMagicBytes('image/png', new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(
      false,
    );
  });

  it('enforces worker-scoped and admin-scoped signed read URLs', () => {
    const storage = new StorageService({ signingSecret: 'test-secret-key-12345' });
    const put = storage.createWorkerDocumentUploadUrl({
      workerId: 'worker-1',
      contentType: 'application/pdf',
    });
    expect(put.objectKey.startsWith('worker-documents/worker-1/')).toBe(true);

    expect(() =>
      storage.createWorkerDocumentReadUrl({
        workerId: 'worker-2',
        objectKey: put.objectKey,
      }),
    ).toThrow(AppError);

    const adminRead = storage.createAdminDocumentReadUrl({ objectKey: put.objectKey });
    expect(adminRead.url).toContain('op=get');
    expect(() =>
      storage.createAdminDocumentReadUrl({ objectKey: 'worker-documents/../secrets.env' }),
    ).toThrow(AppError);
  });
});
