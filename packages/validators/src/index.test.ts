import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { apiEnvelopeSchema, otpSendSchema, otpVerifySchema, paiseSchema } from './index.js';

describe('@rozora/validators', () => {
  it('accepts non-negative integer paise and rejects floats or negatives', () => {
    expect(paiseSchema.parse(40000)).toBe(40000);
    expect(paiseSchema.parse(0)).toBe(0);
    expect(() => paiseSchema.parse(400.5)).toThrow();
    expect(() => paiseSchema.parse(-100)).toThrow();
  });

  it('validates the standard API response envelope', () => {
    const schema = apiEnvelopeSchema(z.object({ ok: z.boolean() }));
    const parsed = schema.parse({
      success: true,
      data: { ok: true },
      error: null,
      requestId: 'req_test_01',
    });
    expect(parsed.success).toBe(true);
    expect(parsed.requestId).toBe('req_test_01');
  });

  it('validates Indian phone numbers and blocks ADMIN in otpSendSchema', () => {
    expect(otpSendSchema.parse({ phone: '+919876543210', role: 'WORKER' }).role).toBe('WORKER');
    expect(() => otpSendSchema.parse({ phone: '9876543210', role: 'WORKER' })).toThrow();
    expect(() => otpSendSchema.parse({ phone: '+919876543210', role: 'ADMIN' })).toThrow();
  });

  it('validates 6-digit OTP format in otpVerifySchema', () => {
    expect(otpVerifySchema.parse({ phone: '+919876543210', otp: '123456' }).otp).toBe('123456');
    expect(() => otpVerifySchema.parse({ phone: '+919876543210', otp: '12345' })).toThrow();
    expect(() => otpVerifySchema.parse({ phone: '+919876543210', otp: 'abcdef' })).toThrow();
  });

  it('accepts exactly one OTP destination (phone xor email) and normalizes email', () => {
    expect(otpSendSchema.parse({ email: 'User@Example.COM ', role: 'EMPLOYER' }).email).toBe(
      'user@example.com',
    );
    expect(otpVerifySchema.parse({ email: 'user@example.com', otp: '123456' }).email).toBe(
      'user@example.com',
    );
    expect(() =>
      otpSendSchema.parse({ phone: '+919876543210', email: 'user@example.com', role: 'WORKER' }),
    ).toThrow();
    expect(() => otpSendSchema.parse({ role: 'WORKER' })).toThrow();
    expect(() => otpSendSchema.parse({ email: 'not-an-email', role: 'WORKER' })).toThrow();
    expect(() => otpSendSchema.parse({ email: 'user@example.com', role: 'ADMIN' })).toThrow();
  });
});
