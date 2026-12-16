import { describe, expect, it } from 'vitest';
import { ApiClientError } from '@rozora/api-client';
import { AdminSessionExpiredError, AdminSessionMissingError } from './admin-api';
import { describeAdminError } from './admin-errors';

describe('describeAdminError (CP-84/CP-119 classification)', () => {
  it('maps session errors to kind=session', () => {
    expect(describeAdminError(new AdminSessionExpiredError(), 'fallback').kind).toBe('session');
    expect(describeAdminError(new AdminSessionMissingError(), 'fallback').kind).toBe('session');
  });

  it('maps HTTP 401 to session with sign-in guidance', () => {
    const info = describeAdminError(new ApiClientError(401, 'UNAUTHORIZED', 'mine'), 'fallback');
    expect(info.kind).toBe('session');
    expect(info.message).toContain('Sign in again');
  });

  it('maps 403 FORBIDDEN to permission denial and says nothing changed', () => {
    const info = describeAdminError(new ApiClientError(403, 'FORBIDDEN', 'nope'), 'fallback');
    expect(info.kind).toBe('permission');
    expect(info.message).toContain('Nothing was changed');
  });

  it('maps 404 NOT_FOUND to unavailable honesty', () => {
    const info = describeAdminError(new ApiClientError(404, 'NOT_FOUND', 'no route'), 'fallback');
    expect(info.kind).toBe('unavailable');
    expect(info.message).toContain('not registered');
  });

  it('passes RATE_LIMITED through with the server message', () => {
    const info = describeAdminError(new ApiClientError(429, 'RATE_LIMITED', 'slow down'), 'fb');
    expect(info.kind).toBe('rate-limit');
    expect(info.message).toBe('slow down');
  });

  it('falls back for generic errors and unknown values', () => {
    expect(describeAdminError(new Error('boom'), 'fb')).toEqual({ kind: 'error', message: 'boom' });
    expect(describeAdminError('string-throw', 'fallback-msg')).toEqual({
      kind: 'error',
      message: 'fallback-msg',
    });
  });
});
