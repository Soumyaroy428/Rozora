import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { apiEnvelopeSchema, paiseSchema } from './index.js';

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
});
