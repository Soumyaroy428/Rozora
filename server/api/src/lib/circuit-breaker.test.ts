import { describe, expect, it, vi } from 'vitest';
import { CircuitBreaker } from './circuit-breaker.js';

describe('CircuitBreaker', () => {
  it('opens after threshold failures, allows probe after cooldown, and closes on success', () => {
    vi.useFakeTimers();
    try {
      const cb = new CircuitBreaker('MSG91', 2, 10_000);
      expect(cb.getState()).toBe('CLOSED');

      cb.recordFailure();
      expect(cb.getState()).toBe('CLOSED');

      cb.recordFailure();
      expect(cb.getState()).toBe('OPEN');
      expect(() => cb.assertCanRequest()).toThrow(/temporarily unavailable/);

      vi.advanceTimersByTime(10_000);
      expect(cb.getState()).toBe('HALF_OPEN');
      expect(() => cb.assertCanRequest()).not.toThrow();

      cb.recordSuccess();
      expect(cb.getState()).toBe('CLOSED');
    } finally {
      vi.useRealTimers();
    }
  });
});
