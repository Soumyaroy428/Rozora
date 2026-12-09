import { z } from 'zod';

export const phoneSchema = z.string().regex(/^\+91\d{10}$/, 'Must be a valid +91 phone number');

/**
 * Strict Indian E.164 mobile validator mirroring the backend contract in
 * `@rozora/validators` (`indianPhoneSchema`): +91 followed by 10 digits
 * starting with 6-9. Use this for OTP auth flows so client validation matches
 * the server exactly; the server remains the validation authority.
 */
export const indianPhoneSchema = z
  .string()
  .regex(/^\+91[6-9]\d{9}$/, 'Phone must be a valid Indian E.164 number (+91XXXXXXXXXX)');

/** 6-digit numeric OTP code, mirroring `@rozora/validators` `otpVerifySchema`. */
export const otpCodeSchema = z.string().regex(/^\d{6}$/, 'OTP must be a 6-digit numeric code');

export const createShiftFormSchema = z.object({
  storeId: z.string().uuid(),
  title: z.string().min(3).max(120),
  hourlyWageInr: z.number().min(50),
  durationHours: z.number().min(1).max(12),
  slotsTotal: z.number().int().min(1).max(50),
});
