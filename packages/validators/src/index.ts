import { z } from 'zod';

/** Integer paise currency validator (no floating-point amounts allowed). */
export const paiseSchema = z.number().int().nonnegative();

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
