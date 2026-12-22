import { z } from 'zod';

/** Integer paise currency validator (no floating-point amounts allowed). */
export const paiseSchema = z.number().int().nonnegative();

/** Indian E.164 mobile number validator (+91 followed by 10 digits starting 6-9). */
export const indianPhoneSchema = z
  .string()
  .regex(/^\+91[6-9]\d{9}$/, 'Phone must be a valid Indian E.164 number (+91XXXXXXXXXX)');

/** Public OTP signup/login roles (ADMIN cannot self-register via OTP). */
export const publicAuthRoleSchema = z.enum(['WORKER', 'EMPLOYER']);

/** Email address for OTP login (normalized to lowercase, trimmed). */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Enter a valid email address')
  .max(254);

/**
 * OTP destination: exactly one of phone (SMS) or email. Phone remains the
 * primary identity; email is an alternate login for accounts that link one.
 * (Union kept for type documentation; the object schemas below enforce it.)
 */
export type OtpDestination =
  { phone: string; email?: undefined } | { phone?: undefined; email: string };

export const otpSendSchema = z
  .object({
    phone: indianPhoneSchema.optional(),
    email: emailSchema.optional(),
    role: publicAuthRoleSchema.default('WORKER'),
  })
  .refine((value) => Boolean(value.phone) !== Boolean(value.email), {
    message: 'Provide exactly one of phone or email',
    path: ['phone'],
  });

export const otpVerifySchema = z
  .object({
    phone: indianPhoneSchema.optional(),
    email: emailSchema.optional(),
    otp: z.string().regex(/^\d{6}$/, 'OTP must be a 6-digit numeric code'),
  })
  .refine((value) => Boolean(value.phone) !== Boolean(value.email), {
    message: 'Provide exactly one of phone or email',
    path: ['phone'],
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

export const genderSchema = z.enum(['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY']);

export const personalDetailsSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name').max(120),
  dobYear: z.number().int().min(1940).max(2020),
  gender: genderSchema,
  addressLine: z.string().trim().min(5, 'Enter your street address').max(300),
  city: z.string().trim().min(2, 'Enter your city').max(80),
  state: z.string().trim().min(2, 'Enter your state').max(80),
  pincode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter a valid 6-digit pincode'),
  source: z.enum(['DIGILOCKER', 'MANUAL']).default('MANUAL'),
});

export const digilockerCategorySchema = z.enum(['IDENTITY', 'ADDRESS', 'EDUCATION', 'STUDENT']);

export const digilockerStartSchema = z.object({
  consentGiven: z.boolean().refine((v) => v === true, {
    message: 'Consent is required before connecting DigiLocker',
  }),
  requestedCategories: z.array(digilockerCategorySchema).min(1).max(4).default(['IDENTITY']),
});

export const digilockerExchangeSchema = z.object({
  code: z.string().trim().min(4).max(512),
  state: z.string().trim().min(8).max(256),
});

export const workerTypeSchema = z.enum(['STUDENT', 'GENERAL']);

export const educationDetailsSchema = z
  .object({
    workerType: workerTypeSchema,
    highestQualification: z.string().trim().min(2, 'Enter your education qualification').max(120),
    collegeName: z.string().trim().max(160).optional(),
    courseName: z.string().trim().max(120).optional(),
    department: z.string().trim().max(120).optional(),
    academicYear: z.number().int().min(1).max(6).optional(),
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
      if (data.academicYear === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['academicYear'],
          message: 'Select your current academic year (1–6)',
        });
      }
    }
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

export const createStoreSchema = z.object({
  name: z.string().min(2).max(150),
  hubSlug: z.string().min(2).max(50),
  addressLine: z.string().min(5).max(500),
  gstin: z
    .string()
    .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, 'Invalid GSTIN format')
    .optional(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  geofenceRadiusM: z.number().int().min(30).max(500).default(100),
});

export const updateStoreSchema = createStoreSchema.partial();

export const createShiftSchema = z.object({
  storeId: z.string().uuid(),
  title: z.string().min(3).max(120),
  roleCategory: z.string().min(2).max(40),
  minTrustTier: z.number().int().min(1).max(2).default(1),
  microSop: z.array(z.string().min(1).max(200)).max(10).default([]),
  startTime: z.string().datetime(),
  endTime: z.string().datetime(),
  hourlyWagePaise: z.number().int().positive(),
  slotsTotal: z.number().int().min(1).max(50),
});

export const updateShiftSchema = z.object({
  title: z.string().min(3).max(120).optional(),
  microSop: z.array(z.string().min(1).max(200)).max(10).optional(),
});

export const nearbyShiftsQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radiusKm: z.coerce.number().min(0.5).max(10).default(5),
  excludeClassConflicts: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .transform((v) => v === true || v === 'true')
    .default(true),
  roleCategory: z.string().min(2).max(40).optional(),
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
