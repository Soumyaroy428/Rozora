/**
 * Navigation metadata for the admin shell (CP-85).
 *
 * A single source drives the sidebar, the mobile drawer and breadcrumbs so
 * labels can never drift between surfaces.
 */

export interface AdminNavItem {
  href: string;
  label: string;
  shortLabel: string;
  description: string;
}

export const ADMIN_BRAND = 'ROZORA ADMIN';

export const ADMIN_NAV_ITEMS: readonly AdminNavItem[] = [
  {
    href: '/dashboard',
    label: 'Dashboard',
    shortLabel: 'Home',
    description: 'Operational metrics connected to verified endpoints',
  },
  {
    href: '/live',
    label: 'Live Overview',
    shortLabel: 'Live',
    description: 'Polling freshness for verified operational signals',
  },
  {
    href: '/map',
    label: 'Operations Map',
    shortLabel: 'Map',
    description: 'City/area map readiness and location privacy gates',
  },
  {
    href: '/',
    label: 'KYC Queue',
    shortLabel: 'KYC',
    description: 'Review pending worker and employer KYC submissions',
  },
  {
    href: '/employers',
    label: 'Employers',
    shortLabel: 'Employers',
    description: 'Employer directory readiness and access controls',
  },
  {
    href: '/workers',
    label: 'Workers',
    shortLabel: 'Workers',
    description: 'Worker directory readiness, field masking and access controls',
  },
  {
    href: '/shifts',
    label: 'Shifts',
    shortLabel: 'Shifts',
    description: 'Shift directory readiness, lifecycle status and filter contracts',
  },
  {
    href: '/attendance',
    label: 'Attendance',
    shortLabel: 'Attendance',
    description: 'Attendance monitoring readiness, verification verdicts and freshness contracts',
  },
  {
    href: '/payments',
    label: 'Payments',
    shortLabel: 'Payments',
    description: 'Payment operations readiness, provider references and exposure policy',
  },
  {
    href: '/ledger',
    label: 'Ledger',
    shortLabel: 'Ledger',
    description: 'Wallet and ledger explorer readiness, precision and pagination contracts',
  },
  {
    href: '/reconciliation',
    label: 'Reconciliation',
    shortLabel: 'Reconciliation',
    description: 'Reconciliation readiness, drift audit model and matching-key contracts',
  },
  {
    href: '/refunds',
    label: 'Refunds',
    shortLabel: 'Refunds',
    description: 'Refund and adjustment readiness, confirmation, audit and failure contracts',
  },
  {
    href: '/risk',
    label: 'Risk Review',
    shortLabel: 'Risk',
    description: 'Fraud/risk queue readiness, signal inventory and no-invention rules',
  },
  {
    href: '/audit',
    label: 'Audit Log',
    shortLabel: 'Audit',
    description: 'Admin audit log readiness, schema, writer coverage and pagination contracts',
  },
  {
    href: '/notifications',
    label: 'Notifications',
    shortLabel: 'Alerts',
    description:
      'Admin notifications readiness, pipeline wiring, read state and deep-link contracts',
  },
  {
    href: '/settings',
    label: 'Settings',
    shortLabel: 'Settings',
    description:
      'Admin settings readiness, env inventory, validation and no-secret-editing guardrails',
  },
  {
    href: '/admin-users',
    label: 'Admin Users',
    shortLabel: 'Admins',
    description: 'Admin user/role readiness, assignment model, escalation guards and matrix tests',
  },
  {
    href: '/disputes',
    label: 'Disputes',
    shortLabel: 'Disputes',
    description: 'Resolve attendance disputes and reliability penalties',
  },
  {
    href: '/permissions',
    label: 'Access Matrix',
    shortLabel: 'Access',
    description: 'Permission registry and role matrix',
  },
  {
    href: '/status',
    label: 'System Status',
    shortLabel: 'Status',
    description: 'Bootstrap and environment diagnostics',
  },
];

export function findNavItem(pathname: string): AdminNavItem | undefined {
  if (pathname === '/') return ADMIN_NAV_ITEMS.find((item) => item.href === '/');
  return ADMIN_NAV_ITEMS.find(
    (item) => item.href !== '/' && (pathname === item.href || pathname.startsWith(`${item.href}/`)),
  );
}

export function isNavItemActive(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export interface AdminBreadcrumb {
  label: string;
  href?: string;
}

function humanizeSegment(segment: string): string {
  return segment
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

/** Builds `Admin / <section>` for known routes and a humanized fallback otherwise. */
export function buildBreadcrumbs(pathname: string): AdminBreadcrumb[] {
  const items: AdminBreadcrumb[] = [{ href: '/', label: 'Admin' }];
  const match = findNavItem(pathname);

  if (match) {
    const remainder = pathname
      .slice(match.href === '/' ? 1 : match.href.length)
      .split('/')
      .filter(Boolean);
    items.push({ label: match.label, href: remainder.length > 0 ? match.href : undefined });
    if (match.href === '/employers' && remainder.length > 0) {
      items.push({ label: 'Employer Detail' });
      for (const segment of remainder.slice(1)) {
        items.push({ label: humanizeSegment(segment) });
      }
      return items;
    }
    if (match.href === '/workers' && remainder.length > 0) {
      items.push({ label: 'Worker Detail' });
      for (const segment of remainder.slice(1)) {
        items.push({ label: humanizeSegment(segment) });
      }
      return items;
    }
    if (match.href === '/shifts' && remainder.length > 0) {
      items.push({ label: 'Shift Detail' });
      for (const segment of remainder.slice(1)) {
        items.push({ label: humanizeSegment(segment) });
      }
      return items;
    }
    if (match.href === '/disputes' && remainder.length > 0) {
      items.push({ label: 'Dispute Review' });
      for (const segment of remainder.slice(1)) {
        items.push({ label: humanizeSegment(segment) });
      }
      return items;
    }
    for (const segment of remainder) {
      items.push({ label: humanizeSegment(segment) });
    }
    return items;
  }

  const segments = pathname.split('/').filter(Boolean);
  for (const segment of segments) {
    items.push({ label: humanizeSegment(segment) });
  }
  return items;
}

/** Initials for the header avatar; never exposes more than two characters. */
export function initialsFor(name: string | undefined, phone: string | undefined): string {
  const trimmed = name?.trim();
  if (trimmed) {
    const parts = trimmed.split(/\s+/).slice(0, 2);
    return parts.map((part) => part.charAt(0).toUpperCase()).join('');
  }
  const digits = phone?.replace(/\D/g, '') ?? '';
  return digits.slice(-2) || 'AD';
}
