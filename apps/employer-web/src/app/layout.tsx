import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: 'Rozora Employer Portal',
  description: 'Employer & Shopkeeper Web Application',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <nav className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-3">
            <Link href="/" className="text-base font-extrabold tracking-tight text-slate-900">
              ROZORA EMPLOYER
            </Link>
            <div className="flex gap-5 text-sm font-semibold text-slate-600">
              <Link href="/dashboard" className="hover:text-indigo-600">
                Dashboard
              </Link>
              <Link href="/stores" className="hover:text-indigo-600">
                Stores &amp; QR
              </Link>
              <Link href="/wallet" className="hover:text-indigo-600">
                Wallet
              </Link>
            </div>
          </div>
        </nav>
        {children}
      </body>
    </html>
  );
}
