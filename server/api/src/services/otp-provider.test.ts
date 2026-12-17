import { type PrismaClient } from '@rozora/db';
import { type Redis } from 'ioredis';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../lib/errors.js';
import {
  DevSandboxOtpProvider,
  Msg91OtpProvider,
  ResendEmailOtpProvider,
  SendGridEmailOtpProvider,
} from './otp-provider.js';
import { OtpService } from './otp-service.js';

describe('OTP providers & failure cleanup', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('strips accidental wrapping quotes and whitespace on Resend credentials', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ id: 'email_123' }), { status: 200 }));
    const provider = new ResendEmailOtpProvider(
      '  "re_test_key_123456"  ',
      " 'onboarding@resend.dev' ",
    );

    await provider.sendEmailOtp('employer@example.com', '123456');

    expect(fetchSpy).toHaveBeenCalledOnce();
    const [, init] = fetchSpy.mock.calls[0]!;
    expect((init?.headers as Record<string, string>).Authorization).toBe(
      'Bearer re_test_key_123456',
    );
    expect(JSON.parse(String(init?.body)).from).toBe('onboarding@resend.dev');
  });

  it('maps Resend HTTP errors to 502 OTP_DISPATCH_FAILED with provider message', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          statusCode: 403,
          message: 'The rozora.in domain is not verified.',
        }),
        { status: 403 },
      ),
    );
    const provider = new ResendEmailOtpProvider('re_live_1234567890', 'noreply@rozora.in');

    await expect(provider.sendEmailOtp('employer@example.com', '123456')).rejects.toMatchObject({
      name: 'AppError',
      statusCode: 502,
      code: 'OTP_DISPATCH_FAILED',
      message: 'Resend OTP dispatch failed (HTTP 403): The rozora.in domain is not verified.',
    });
  });

  it('maps SendGrid and MSG91 network/HTTP errors to 502 AppError', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ errors: [{ message: 'Invalid sender identity' }] }), {
          status: 403,
        }),
      )
      .mockRejectedValueOnce(new Error('ETIMEDOUT'));

    const sg = new SendGridEmailOtpProvider('SG.key_12345678', 'noreply@rozora.in');
    await expect(sg.sendEmailOtp('employer@example.com', '123456')).rejects.toMatchObject({
      statusCode: 502,
      code: 'OTP_DISPATCH_FAILED',
      message: 'SendGrid OTP dispatch failed (HTTP 403): Invalid sender identity',
    });

    const msg91 = new Msg91OtpProvider('authkey', 'tmpl');
    await expect(msg91.sendOtp('+919876543210', '123456')).rejects.toMatchObject({
      statusCode: 502,
      code: 'OTP_DISPATCH_FAILED',
      message: 'MSG91 request failed: ETIMEDOUT',
    });
  });

  it('cleans up stored Redis OTP challenge when email dispatch fails', async () => {
    const del = vi.fn().mockResolvedValue(1);
    const redis = {
      incr: vi.fn().mockResolvedValue(1),
      expire: vi.fn().mockResolvedValue(1),
      set: vi.fn().mockResolvedValue('OK'),
      del,
    } as unknown as Redis;
    const service = new OtpService(
      {} as PrismaClient,
      redis,
      new DevSandboxOtpProvider(),
      undefined,
      {
        sendEmailOtp: async () => {
          throw new AppError(502, 'OTP_DISPATCH_FAILED', 'Resend OTP dispatch failed (HTTP 403)');
        },
      },
    );

    await expect(
      service.sendOtp({ channel: 'email', email: 'employer@example.com' }, 'EMPLOYER', '127.0.0.1'),
    ).rejects.toThrow(AppError);

    expect(del).toHaveBeenCalledWith('otp:challenge:employer@example.com');
  });
});
