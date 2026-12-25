import nodemailer, { type Transporter } from 'nodemailer';
import { CircuitBreaker } from '../lib/circuit-breaker.js';
import { AppError } from '../lib/errors.js';

const providerBreakers = new Map<string, CircuitBreaker>();
function getBreaker(provider: string): CircuitBreaker {
  let breaker = providerBreakers.get(provider);
  if (!breaker) {
    breaker = new CircuitBreaker(provider, 5, 30_000);
    providerBreakers.set(provider, breaker);
  }
  return breaker;
}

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
  const breaker = getBreaker(provider);
  breaker.assertCanRequest();

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (err) {
    breaker.recordFailure();
    const reason = err instanceof Error ? err.message : 'Network error';
    throw new AppError(502, 'OTP_DISPATCH_FAILED', `${provider} request failed: ${reason}`);
  }

  if (!res.ok) {
    if (res.status >= 500 || res.status === 429) {
      breaker.recordFailure();
    }
    const detail = await readProviderErrorDetail(res);
    throw new AppError(
      502,
      'OTP_DISPATCH_FAILED',
      `${provider} OTP dispatch failed (HTTP ${res.status})${detail ? `: ${detail}` : ''}`,
    );
  }

  breaker.recordSuccess();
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

function buildEmailOtpContent(otp: string): { subject: string; html: string; text: string } {
  return {
    subject: 'Your Rozora sign-in code',
    html: `<p>Your Rozora one-time sign-in code is:</p><p style="font-size:28px;font-weight:700;letter-spacing:4px">${escapeHtml(otp)}</p><p>It expires in 5 minutes. Never share this code.</p>`,
    text: `Your Rozora one-time sign-in code is: ${otp}\nIt expires in 5 minutes. Never share this code.`,
  };
}

function extractEmailAddress(value: string): string {
  const match = /<([^>]+)>/.exec(value);
  return (match?.[1] ?? value).trim();
}

export interface SmtpOtpConfig {
  host?: string;
  port?: number;
  user: string;
  pass: string;
  from?: string;
  transporter?: Pick<Transporter, 'sendMail'>;
}

/**
 * SMTP email OTP provider (defaults to Gmail `smtp.gmail.com:465` TLS).
 * Allows sending from a Gmail address using a Google App Password.
 */
export class SmtpEmailOtpProvider implements EmailOtpProvider {
  private readonly from: string;
  private readonly transporter: Pick<Transporter, 'sendMail'>;

  constructor(config: SmtpOtpConfig) {
    const host = (config.host ? cleanCredential(config.host) : '') || 'smtp.gmail.com';
    const port = config.port ?? 465;
    const user = cleanCredential(config.user);
    const rawPass = cleanCredential(config.pass);
    // Google displays 16-char App Passwords in space-separated 4-char groups.
    const pass =
      host === 'smtp.gmail.com' && /^[a-z0-9]{4}(?:\s+[a-z0-9]{4}){3}$/i.test(rawPass)
        ? rawPass.replace(/\s+/g, '')
        : rawPass;

    this.from = (config.from ? cleanCredential(config.from) : '') || user;
    this.transporter =
      config.transporter ??
      nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 15_000,
      });
  }

  async sendEmailOtp(email: string, otp: string): Promise<void> {
    const content = buildEmailOtpContent(otp);
    try {
      await this.transporter.sendMail({
        from: this.from,
        to: email,
        ...content,
      });
    } catch (err) {
      const detail = err instanceof Error ? err.message.slice(0, 200) : 'SMTP error';
      throw new AppError(502, 'OTP_DISPATCH_FAILED', `SMTP OTP dispatch failed: ${detail}`);
    }
  }
}

/**
 * HTTPS email webhook provider (e.g. Google Apps Script Web App on port 443).
 * Useful on hosts like Render Free where outbound SMTP ports (25/465/587) are blocked.
 */
export class WebhookEmailOtpProvider implements EmailOtpProvider {
  private readonly url: string;
  private readonly secret: string;

  constructor(url: string, secret: string) {
    this.url = cleanCredential(url);
    this.secret = cleanCredential(secret);
  }

  async sendEmailOtp(email: string, otp: string): Promise<void> {
    if (!/^https?:\/\//i.test(this.url)) {
      throw new AppError(502, 'OTP_DISPATCH_FAILED', 'Email webhook URL must start with https://');
    }

    const content = buildEmailOtpContent(otp);
    let res: Response;
    try {
      res = await fetch(this.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: this.secret,
          to: email,
          fromName: 'Rozora',
          ...content,
        }),
        signal: AbortSignal.timeout(15_000),
      });
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Network error';
      throw new AppError(502, 'OTP_DISPATCH_FAILED', `Email webhook request failed: ${reason}`);
    }

    if (!res.ok) {
      const detail = await readProviderErrorDetail(res);
      throw new AppError(
        502,
        'OTP_DISPATCH_FAILED',
        `Email webhook failed (HTTP ${res.status})${detail ? `: ${detail}` : ''}`,
      );
    }

    const raw = (await res.text().catch(() => '')).trim();
    let parsed: { ok?: unknown; status?: unknown; error?: unknown; message?: unknown };
    try {
      parsed = JSON.parse(raw) as {
        ok?: unknown;
        status?: unknown;
        error?: unknown;
        message?: unknown;
      };
    } catch {
      throw new AppError(
        502,
        'OTP_DISPATCH_FAILED',
        'Email webhook returned non-JSON response (verify Web App /exec URL and "Anyone" access)',
      );
    }

    const succeeded = parsed.ok === true || parsed.status === 'success';
    if (!succeeded) {
      const reason =
        typeof parsed.error === 'string'
          ? parsed.error
          : typeof parsed.message === 'string'
            ? parsed.message
            : 'Webhook rejected request';
      throw new AppError(
        502,
        'OTP_DISPATCH_FAILED',
        `Email webhook failed: ${reason.slice(0, 200)}`,
      );
    }
  }
}

export function createEmailOtpProvider(env: {
  EMAIL_WEBHOOK_URL?: string;
  EMAIL_WEBHOOK_SECRET?: string;
  SMTP_HOST?: string;
  SMTP_PORT?: number;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  RESEND_API_KEY?: string;
  SENDGRID_API_KEY?: string;
  EMAIL_FROM?: string;
}): EmailOtpProvider {
  const resendKey = env.RESEND_API_KEY ? cleanCredential(env.RESEND_API_KEY) : '';
  if (resendKey) {
    const from =
      (env.EMAIL_FROM ? cleanCredential(env.EMAIL_FROM) : '') || 'Rozora <onboarding@resend.dev>';
    return new ResendEmailOtpProvider(resendKey, from);
  }

  const webhookUrl = env.EMAIL_WEBHOOK_URL ? cleanCredential(env.EMAIL_WEBHOOK_URL) : '';
  const webhookSecret = env.EMAIL_WEBHOOK_SECRET ? cleanCredential(env.EMAIL_WEBHOOK_SECRET) : '';
  if (webhookUrl && webhookSecret) {
    return new WebhookEmailOtpProvider(webhookUrl, webhookSecret);
  }

  const sendGridKey = env.SENDGRID_API_KEY ? cleanCredential(env.SENDGRID_API_KEY) : '';
  if (sendGridKey && env.EMAIL_FROM) {
    return new SendGridEmailOtpProvider(sendGridKey, env.EMAIL_FROM);
  }

  const smtpPass = env.SMTP_PASS ? cleanCredential(env.SMTP_PASS) : '';
  const smtpUser = env.SMTP_USER
    ? cleanCredential(env.SMTP_USER)
    : env.EMAIL_FROM
      ? extractEmailAddress(cleanCredential(env.EMAIL_FROM))
      : '';

  if (smtpPass && smtpUser) {
    return new SmtpEmailOtpProvider({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      user: smtpUser,
      pass: smtpPass,
      from: env.EMAIL_FROM,
    });
  }
  return new DevSandboxEmailOtpProvider();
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
    const content = buildEmailOtpContent(otp);
    await dispatchProviderPost(
      'Resend',
      'https://api.resend.com/emails',
      { Authorization: `Bearer ${this.apiKey}` },
      {
        from: this.from,
        to: [email],
        ...content,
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
    const content = buildEmailOtpContent(otp);
    await dispatchProviderPost(
      'SendGrid',
      'https://api.sendgrid.com/v3/mail/send',
      { Authorization: `Bearer ${this.apiKey}` },
      {
        personalizations: [{ to: [{ email }] }],
        from: { email: this.from },
        subject: content.subject,
        content: [
          {
            type: 'text/plain',
            value: content.text,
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
