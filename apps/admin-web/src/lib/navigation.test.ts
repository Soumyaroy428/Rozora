import { describe, expect, it } from 'vitest';
import { buildBreadcrumbs, findNavItem, initialsFor, isNavItemActive } from './navigation';

describe('navigation helpers (CP-85 shell)', () => {
  it('finds nav items by longest prefix and keeps root exact', () => {
    expect(findNavItem('/')?.href).toBe('/');
    expect(findNavItem('/shifts/abc')?.href).toBe('/shifts');
    expect(findNavItem('/nope')).toBeUndefined();
  });

  it('marks active states without leaking across sections', () => {
    expect(isNavItemActive('/shifts/abc', '/shifts')).toBe(true);
    expect(isNavItemActive('/shiftshop', '/shifts')).toBe(false);
    expect(isNavItemActive('/dashboard', '/')).toBe(false);
  });

  it('builds two-level detail breadcrumbs for known sections', () => {
    expect(buildBreadcrumbs('/workers/abc-123').map((c) => c.label)).toEqual([
      'Admin',
      'Workers',
      'Worker Detail',
    ]);
    expect(buildBreadcrumbs('/shifts/abc').map((c) => c.label)).toEqual([
      'Admin',
      'Shifts',
      'Shift Detail',
    ]);
    expect(buildBreadcrumbs('/disputes/abc').map((c) => c.label)).toEqual([
      'Admin',
      'Disputes',
      'Dispute Review',
    ]);
  });

  it('falls back to humanized segments for unknown routes', () => {
    expect(buildBreadcrumbs('/some-unknown-page').map((c) => c.label)).toEqual([
      'Admin',
      'Some Unknown Page',
    ]);
  });

  it('derives avatar initials without leaking more than two characters', () => {
    expect(initialsFor('Soumya Roy', undefined)).toBe('SR');
    expect(initialsFor('  Single  ', undefined)).toBe('S');
    expect(initialsFor(undefined, '+919000000000')).toBe('00');
    expect(initialsFor(undefined, undefined)).toBe('AD');
  });
});
