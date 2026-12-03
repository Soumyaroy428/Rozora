import { z } from 'zod';

/** Integer paise currency validator (no floating-point amounts allowed). */
export const paiseSchema = z.number().int().nonnegative();

/** Indian E.164 mobile number validator (+91 followed by 10 digits starting 6-9). */
export const indianPhoneSchema = z
  .string()
  .regex(/^\+91[6-9]\d{9}$/, 'Phone must be a valid Indian E.164 number (+91XXXXXXXXXX)');

/** Public OTP signup/login roles (ADMIN cannot self-register via OTP). */
export const publicAuthRoleSchema = z.enum(['WORKER', 'EMPLOYER']);

export const otpSendSchema = z.object({
  phone: indianPhoneSchema,
  role: publicAuthRoleSchema.default('WORKER'),
});

export const otpVerifySchema = z.object({
  phone: indianPhoneSchema,
  otp: z.string().regex(/^\d{6}$/, 'OTP must be a 6-digit numeric code'),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(20, 'Invalid refresh token format'),
});

export const logoutSchema = refreshTokenSchema;

export const aadhaarOkycVerifySchema = z.object({
  referenceId: z.string().min(6).max(128),
  fullName: z.string().min(2).max(120),
  dobYear: z.number().int().min(1940).max(2020),
});

export const panVerifySchema = z.object({
  pan: z.string().regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'Invalid PAN format'),
});

export const upiPennyDropSchema = z.object({
  upiVpa: z
    .string()
    .regex(/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/, 'Invalid UPI VPA format')
    .max(100),
});

export const walletTopupSchema = z.object({
  amountPaise: paiseSchema.min(10_000, 'Minimum top-up is ₹100.00 (10000 paise)'),
});

export type OtpSendInput = z.infer<typeof otpSendSchema>;
export type OtpVerifyInput = z.infer<typeof otpVerifySchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;

/** Standard Rozora API response envelope schema. */
export const apiEnvelopeSchema = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z.object({
    success: z.boolean(),
    data: dataSchema.nullable(),
    error: z
      .object({
        code: z.string(),
        message: z.string(),
      })
      .nullable(),
    requestId: z.string().min(1),
  });
