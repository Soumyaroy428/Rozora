'use client';

import { useEffect } from 'react';
import { Button } from '../components/ui/form-controls';
import { Card } from '../components/ui/primitives';

/**
 * Route error boundary (CP-119): renders a safe recovery screen for any
 * unexpected client/render failure inside admin routes. The error object is
 * never displayed or logged with payloads — only its digest (when the
 * platform provides one) is shown for support correlation.
 */
export default function AdminErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Deliberately no error-detail logging: messages can contain request
    // data. The digest (build-time hash) is the only safe correlation key.
    void error.digest;
  }, [error]);

  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <Card>
        <div role="alert">
          <h1 className="text-lg font-bold text-slate-900">Something went wrong</h1>
          <p className="mt-2 text-sm text-slate-600">
            This screen hit an unexpected error. Nothing was submitted or changed. You can retry the
            page, or go back to the dashboard if it keeps happening.
          </p>
          {error.digest && (
            <p className="mt-3 font-mono text-xs text-slate-500">Reference: {error.digest}</p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={() => reset()}>Try again</Button>
            <a
              href="/dashboard"
              className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-teal-700 focus:ring-offset-2"
            >
              Go to dashboard
            </a>
          </div>
        </div>
      </Card>
    </main>
  );
}
