import { type PrismaClient } from '@rozora/db';
import { type Redis } from 'ioredis';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../lib/errors.js';
import {
  createEmailOtpProvider,
  DevSandboxEmailOtpProvider,
  DevSandboxOtpProvider,
  Msg91OtpProvider,
  ResendEmailOtpProvider,
  SendGridEmailOtpProvider,
  SmtpEmailOtpProvider,
  WebhookEmailOtpProvider,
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

  it('sends OTP via SmtpEmailOtpProvider and normalizes Gmail App Password spaces', async () => {
    const sendMail = vi.fn().mockResolvedValue({ messageId: 'msg_1' });
    const provider = new SmtpEmailOtpProvider({
      user: 'rozora2026@gmail.com',
      pass: 'abcd efgh ijkl mnop',
      from: 'Rozora <rozora2026@gmail.com>',
      transporter: { sendMail },
    });

    await provider.sendEmailOtp('recipient@example.com', '654321');

    expect(sendMail).toHaveBeenCalledOnce();
    expect(sendMail.mock.calls[0]?.[0]).toMatchObject({
      from: 'Rozora <rozora2026@gmail.com>',
      to: 'recipient@example.com',
      subject: 'Your Rozora sign-in code',
    });
    expect(String(sendMail.mock.calls[0]?.[0]?.text)).toContain('654321');
  });

  it('maps SMTP send failures to 502 OTP_DISPATCH_FAILED', async () => {
    const sendMail = vi.fn().mockRejectedValue(new Error('Invalid login: 535-5.7.8'));
    const provider = new SmtpEmailOtpProvider({
      user: 'rozora2026@gmail.com',
      pass: 'badpass',
      transporter: { sendMail },
    });

    await expect(provider.sendEmailOtp('recipient@example.com', '654321')).rejects.toMatchObject({
      statusCode: 502,
      code: 'OTP_DISPATCH_FAILED',
      message: 'SMTP OTP dispatch failed: Invalid login: 535-5.7.8',
    });
  });

  it('prefers Resend over SMTP and webhook when RESEND_API_KEY is configured', () => {
    expect(
      createEmailOtpProvider({
        SMTP_PASS: 'abcdefghijklmnop',
        RESEND_API_KEY: 're_test_1234',
        EMAIL_FROM: 'Rozora <onboarding@resend.dev>',
      }),
    ).toBeInstanceOf(ResendEmailOtpProvider);

    expect(
      createEmailOtpProvider({
        RESEND_API_KEY: 're_test_1234',
      }),
    ).toBeInstanceOf(ResendEmailOtpProvider);

    expect(
      createEmailOtpProvider({
        SMTP_PASS: 'abcdefghijklmnop',
        EMAIL_FROM: 'Rozora <rozora2026@gmail.com>',
      }),
    ).toBeInstanceOf(SmtpEmailOtpProvider);

    expect(createEmailOtpProvider({})).toBeInstanceOf(DevSandboxEmailOtpProvider);
  });

  it('sends OTP via WebhookEmailOtpProvider when Resend is unset', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    const provider = createEmailOtpProvider({
      EMAIL_WEBHOOK_URL: 'https://script.google.com/macros/s/test/exec',
      EMAIL_WEBHOOK_SECRET: 'secret_123',
      SMTP_PASS: 'abcdefghijklmnop',
      EMAIL_FROM: 'Rozora <rozora2026@gmail.com>',
    });
    expect(provider).toBeInstanceOf(WebhookEmailOtpProvider);

    await provider.sendEmailOtp('user@example.com', '112233');
    expect(fetchSpy).toHaveBeenCalledOnce();
    const body = JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body));
    expect(body).toMatchObject({ token: 'secret_123', to: 'user@example.com', fromName: 'Rozora' });
    expect(body.text).toContain('112233');
  });

  it('rejects non-JSON HTML responses and explicit error payloads from email webhook', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('<html><body>Sign in</body></html>', { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), { status: 200 }),
      );

    const provider = new WebhookEmailOtpProvider(
      'https://script.google.com/macros/s/test/exec',
      'bad_secret',
    );
    await expect(provider.sendEmailOtp('user@example.com', '112233')).rejects.toMatchObject({
      statusCode: 502,
      code: 'OTP_DISPATCH_FAILED',
      message: expect.stringContaining('non-JSON response'),
    });
    await expect(provider.sendEmailOtp('user@example.com', '112233')).rejects.toMatchObject({
      statusCode: 502,
      code: 'OTP_DISPATCH_FAILED',
      message: 'Email webhook failed: Unauthorized',
    });
  });
});
