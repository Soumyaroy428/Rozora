import { describe, expect, it } from 'vitest';
import {
  LIVE_CONNECTION_LABELS,
  LIVE_POLL_INTERVAL_MS,
  LIVE_REQUEST_TIMEOUT_MS,
  LIVE_STALE_AFTER_MS,
  resolveConnectionState,
} from './live';

const NOW = 1_000_000;

function input(overrides: Partial<Parameters<typeof resolveConnectionState>[0]> = {}) {
  return {
    online: true,
    hasCompletedCycle: true,
    startedAt: NOW - 120_000,
    lastSuccessAt: NOW - 5_000,
    lastCycleHadError: false,
    now: NOW,
    ...overrides,
  };
}

describe('resolveConnectionState (CP-87/CP-113 freshness policy)', () => {
  it('reports offline above every other state', () => {
    expect(resolveConnectionState(input({ online: false }))).toBe('offline');
  });

  it('reports connecting before the first completed cycle', () => {
    expect(resolveConnectionState(input({ hasCompletedCycle: false, lastSuccessAt: null }))).toBe(
      'connecting',
    );
  });

  it('reports live inside the stale window without errors', () => {
    expect(resolveConnectionState(input())).toBe('live');
  });

  it('reports reconnecting (not stale) on partial failure inside the window', () => {
    expect(resolveConnectionState(input({ lastCycleHadError: true }))).toBe('reconnecting');
  });

  it('reports stale once the last success is older than the window, even with retries', () => {
    expect(resolveConnectionState(input({ lastSuccessAt: NOW - LIVE_STALE_AFTER_MS - 1 }))).toBe(
      'stale',
    );
    expect(resolveConnectionState(input({ lastSuccessAt: NOW - LIVE_STALE_AFTER_MS }))).toBe(
      'stale',
    );
    expect(resolveConnectionState(input({ lastSuccessAt: NOW - LIVE_STALE_AFTER_MS + 1 }))).toBe(
      'live',
    );
  });

  it('falls back to startedAt when nothing has ever succeeded', () => {
    expect(
      resolveConnectionState(
        input({ lastSuccessAt: null, lastCycleHadError: true, startedAt: NOW - 120_000 }),
      ),
    ).toBe('stale');
    expect(
      resolveConnectionState(
        input({ lastSuccessAt: null, lastCycleHadError: true, startedAt: NOW - 10_000 }),
      ),
    ).toBe('reconnecting');
  });

  it('keeps the documented cadence constants honest', () => {
    expect(LIVE_POLL_INTERVAL_MS).toBe(15_000);
    expect(LIVE_STALE_AFTER_MS).toBe(45_000);
    expect(LIVE_REQUEST_TIMEOUT_MS).toBe(10_000);
    expect(Object.keys(LIVE_CONNECTION_LABELS).sort()).toEqual([
      'connecting',
      'live',
      'offline',
      'reconnecting',
      'stale',
    ]);
  });
});
