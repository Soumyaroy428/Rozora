export interface OtpProvider {
  sendOtp(phone: string, otp: string): Promise<void>;
}

export interface EmailOtpProvider {
  sendEmailOtp(email: string, otp: string): Promise<void>;
}

/**
 * MSG91 DLT-compliant SMS OTP provider.
 * Uses Node's built-in fetch; never invoked in unit/integration tests unless explicitly configured.
 */
export class Msg91OtpProvider implements OtpProvider {
  constructor(
    private readonly authKey: string,
    private readonly templateId: string,
  ) {}

  async sendOtp(phone: string, otp: string): Promise<void> {
    const mobile = phone.replace(/^\+/, '');
    const res = await fetch('https://control.msg91.com/api/v5/otp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        authkey: this.authKey,
      },
      body: JSON.stringify({
        template_id: this.templateId,
        mobile,
        otp,
      }),
    });

    if (!res.ok) {
      throw new Error(`MSG91 OTP dispatch failed with HTTP ${res.status}`);
    }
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
  constructor(
    private readonly apiKey: string,
    private readonly from: string,
  ) {}

  async sendEmailOtp(email: string, otp: string): Promise<void> {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        from: this.from,
        to: [email],
        subject: 'Your Rozora sign-in code',
        html: `<p>Your Rozora one-time sign-in code is:</p><p style="font-size:28px;font-weight:700;letter-spacing:4px">${escapeHtml(otp)}</p><p>It expires in 5 minutes. Never share this code.</p>`,
        text: `Your Rozora one-time sign-in code is: ${otp}\nIt expires in 5 minutes. Never share this code.`,
      }),
    });

    if (!res.ok) {
      throw new Error(`Resend email OTP dispatch failed with HTTP ${res.status}`);
    }
  }
}

/**
 * SendGrid email OTP provider (https://sendgrid.com). Used when Resend is
 * not configured but SENDGRID_API_KEY is. Sender from EMAIL_FROM.
 */
export class SendGridEmailOtpProvider implements EmailOtpProvider {
  constructor(
    private readonly apiKey: string,
    private readonly from: string,
  ) {}

  async sendEmailOtp(email: string, otp: string): Promise<void> {
    const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        personalizations: [{ to: [{ email }] }],
        from: { email: this.from },
        subject: 'Your Rozora sign-in code',
        content: [
          {
            type: 'text/plain',
            value: `Your Rozora one-time sign-in code is: ${otp}\nIt expires in 5 minutes. Never share this code.`,
          },
        ],
      }),
    });

    if (!res.ok) {
      throw new Error(`SendGrid email OTP dispatch failed with HTTP ${res.status}`);
    }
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
