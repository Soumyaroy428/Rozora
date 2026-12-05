import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: 'Rozora Admin Console',
  description: 'Platform Administration Web Application',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <nav className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-3">
            <Link href="/" className="text-base font-extrabold tracking-tight text-slate-900">
              ROZORA ADMIN
            </Link>
            <div className="flex gap-5 text-sm font-semibold text-slate-600">
              <Link href="/" className="hover:text-indigo-600">
                KYC Queue
              </Link>
              <Link href="/disputes" className="hover:text-indigo-600">
                Disputes
              </Link>
            </div>
          </div>
        </nav>
        {children}
      </body>
    </html>
  );
}
