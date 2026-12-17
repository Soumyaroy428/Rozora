import { AppError } from '../lib/errors.js';

export interface OtpProvider {
  sendOtp(phone: string, otp: string): Promise<void>;
}

export interface EmailOtpProvider {
  sendEmailOtp(email: string, otp: string): Promise<void>;
}

function cleanCredential(value: string): string {
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

async function readProviderErrorDetail(res: Response): Promise<string> {
  const raw = (await res.text().catch(() => '')).trim();
  if (!raw) return '';
  let detail = raw;
  try {
    const parsed = JSON.parse(raw) as {
      message?: unknown;
      error?: unknown;
      errors?: Array<{ message?: unknown }>;
    };
    if (typeof parsed.message === 'string') {
      detail = parsed.message;
    } else if (typeof parsed.error === 'string') {
      detail = parsed.error;
    } else if (Array.isArray(parsed.errors) && typeof parsed.errors[0]?.message === 'string') {
      detail = parsed.errors[0].message;
    }
  } catch {
    // Plain-text error body; keep raw string.
  }
  return detail
    .replace(/\b(re|SG)\.[A-Za-z0-9._-]{8,}\b|\bre_[A-Za-z0-9_]{8,}\b/g, '[redacted]')
    .slice(0, 200);
}

async function dispatchProviderPost(
  provider: string,
  url: string,
  headers: Record<string, string>,
  payload: unknown,
): Promise<void> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Network error';
    throw new AppError(502, 'OTP_DISPATCH_FAILED', `${provider} request failed: ${reason}`);
  }

  if (!res.ok) {
    const detail = await readProviderErrorDetail(res);
    throw new AppError(
      502,
      'OTP_DISPATCH_FAILED',
      `${provider} OTP dispatch failed (HTTP ${res.status})${detail ? `: ${detail}` : ''}`,
    );
  }
}

/**
 * MSG91 DLT-compliant SMS OTP provider.
 * Uses Node's built-in fetch; never invoked in unit/integration tests unless explicitly configured.
 */
export class Msg91OtpProvider implements OtpProvider {
  private readonly authKey: string;
  private readonly templateId: string;

  constructor(authKey: string, templateId: string) {
    this.authKey = cleanCredential(authKey);
    this.templateId = cleanCredential(templateId);
  }

  async sendOtp(phone: string, otp: string): Promise<void> {
    const mobile = phone.replace(/^\+/, '');
    await dispatchProviderPost(
      'MSG91',
      'https://control.msg91.com/api/v5/otp',
      { authkey: this.authKey },
      {
        template_id: this.templateId,
        mobile,
        otp,
      },
    );
  }
}

/**
 * Sandbox/dev OTP provider that stores the last dispatched OTP in memory for test assertions.
 * Never logs raw OTP values.
 */
export class DevSandboxOtpProvider implements OtpProvider {
  public readonly sentOtps = new Map<string, string>();

  async sendOtp(phone: string, otp: string): Promise<void> {
    this.sentOtps.set(phone, otp);
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/**
 * Resend email OTP provider (https://resend.com). Uses Node's built-in fetch;
 * the API key and sender identity come from env (RESEND_API_KEY / EMAIL_FROM).
 */
export class ResendEmailOtpProvider implements EmailOtpProvider {
  private readonly apiKey: string;
  private readonly from: string;

  constructor(apiKey: string, from: string) {
    this.apiKey = cleanCredential(apiKey);
    this.from = cleanCredential(from);
  }

  async sendEmailOtp(email: string, otp: string): Promise<void> {
    await dispatchProviderPost(
      'Resend',
      'https://api.resend.com/emails',
      { Authorization: `Bearer ${this.apiKey}` },
      {
        from: this.from,
        to: [email],
        subject: 'Your Rozora sign-in code',
        html: `<p>Your Rozora one-time sign-in code is:</p><p style="font-size:28px;font-weight:700;letter-spacing:4px">${escapeHtml(otp)}</p><p>It expires in 5 minutes. Never share this code.</p>`,
        text: `Your Rozora one-time sign-in code is: ${otp}\nIt expires in 5 minutes. Never share this code.`,
      },
    );
  }
}

/**
 * SendGrid email OTP provider (https://sendgrid.com). Used when Resend is
 * not configured but SENDGRID_API_KEY is. Sender from EMAIL_FROM.
 */
export class SendGridEmailOtpProvider implements EmailOtpProvider {
  private readonly apiKey: string;
  private readonly from: string;

  constructor(apiKey: string, from: string) {
    this.apiKey = cleanCredential(apiKey);
    this.from = cleanCredential(from);
  }

  async sendEmailOtp(email: string, otp: string): Promise<void> {
    await dispatchProviderPost(
      'SendGrid',
      'https://api.sendgrid.com/v3/mail/send',
      { Authorization: `Bearer ${this.apiKey}` },
      {
        personalizations: [{ to: [{ email }] }],
        from: { email: this.from },
        subject: 'Your Rozora sign-in code',
        content: [
          {
            type: 'text/plain',
            value: `Your Rozora one-time sign-in code is: ${otp}\nIt expires in 5 minutes. Never share this code.`,
          },
        ],
      },
    );
  }
}

/**
 * Dev email OTP provider mirroring the SMS sandbox: stores the last code per
 * address for test assertions. Never logs raw OTP values.
 */
export class DevSandboxEmailOtpProvider implements EmailOtpProvider {
  public readonly sentOtps = new Map<string, string>();

  async sendEmailOtp(email: string, otp: string): Promise<void> {
    this.sentOtps.set(email, otp);
  }
}
