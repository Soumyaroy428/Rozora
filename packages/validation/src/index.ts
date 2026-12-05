import { z } from 'zod';

export const phoneSchema = z.string().regex(/^\+91\d{10}$/, 'Must be a valid +91 phone number');

export const createShiftFormSchema = z.object({
  storeId: z.string().uuid(),
  title: z.string().min(3).max(120),
  hourlyWageInr: z.number().min(50),
  durationHours: z.number().min(1).max(12),
  slotsTotal: z.number().int().min(1).max(50),
});
