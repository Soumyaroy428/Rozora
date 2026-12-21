import { z } from 'zod';

export const phoneSchema = z.string().regex(/^\+91\d{10}$/, 'Must be a valid +91 phone number');

/** Email address for OTP login (mirrors `@rozora/validators` `emailSchema`). */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Enter a valid email address')
  .max(254);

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

export const genderSchema = z.enum(['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY']);

export const personalDetailsFormSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name').max(120),
  dobYear: z
    .string()
    .regex(/^\d{4}$/, 'Enter a 4-digit birth year')
    .refine((value) => {
      const year = Number.parseInt(value, 10);
      return year >= 1940 && year <= 2020;
    }, 'Birth year must be between 1940 and 2020'),
  gender: genderSchema,
  addressLine: z.string().trim().min(5, 'Enter your street address').max(300),
  city: z.string().trim().min(2, 'Enter your city').max(80),
  state: z.string().trim().min(2, 'Enter your state').max(80),
  pincode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter a valid 6-digit pincode'),
});

export const workerTypeSchema = z.enum(['STUDENT', 'GENERAL']);

export const educationDetailsFormSchema = z
  .object({
    workerType: workerTypeSchema,
    highestQualification: z.string().trim().min(2, 'Enter your education qualification').max(120),
    collegeName: z.string().trim().max(160).optional(),
    courseName: z.string().trim().max(120).optional(),
    department: z.string().trim().max(120).optional(),
    academicYear: z.string().trim().optional(),
    studentIdNumber: z.string().trim().max(60).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.workerType === 'STUDENT') {
      if (!data.collegeName || data.collegeName.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['collegeName'],
          message: 'Enter your college or institution name',
        });
      }
      if (!data.courseName || data.courseName.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['courseName'],
          message: 'Enter your course name',
        });
      }
      if (!data.department || data.department.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['department'],
          message: 'Enter your department',
        });
      }
      const year = data.academicYear ? Number.parseInt(data.academicYear, 10) : NaN;
      if (!Number.isInteger(year) || year < 1 || year > 6) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['academicYear'],
          message: 'Enter current academic year (1 to 6)',
        });
      }
    }
  });

export const createShiftFormSchema = z.object({
  storeId: z.string().uuid(),
  title: z.string().min(3).max(120),
  hourlyWageInr: z.number().min(50),
  durationHours: z.number().min(1).max(12),
  slotsTotal: z.number().int().min(1).max(50),
});
