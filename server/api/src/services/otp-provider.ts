export interface OtpProvider {
  sendOtp(phone: string, otp: string): Promise<void>;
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
