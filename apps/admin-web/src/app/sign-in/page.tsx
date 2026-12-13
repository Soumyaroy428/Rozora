import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminSignInForm } from './sign-in-form';

export const metadata: Metadata = {
  title: 'Admin sign in · Rozora Admin Console',
};

export default function AdminSignInPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-md px-6 py-12">
          <p className="text-sm text-slate-600">Loading admin sign-in…</p>
        </main>
      }
    >
      <AdminSignInForm />
    </Suspense>
  );
}
