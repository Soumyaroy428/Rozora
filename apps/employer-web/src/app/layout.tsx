import type { Metadata } from 'next';
import { DM_Sans, Plus_Jakarta_Sans } from 'next/font/google';
import { EmployerShell } from '../components/employer-shell';
import './globals.css';

const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-dm-sans',
  weight: ['400', '500', '600'],
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-plus-jakarta-sans',
  weight: ['500', '600', '700', '800'],
});

export const metadata: Metadata = {
  title: 'Rozora | Trusted Workforce Operations Platform',
  description:
    'Hire KYC-verified staff and fill shifts in minutes. Rozora connects employers with verified workers, rotating QR check-ins, GPS + selfie attendance, and escrow payouts.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${dmSans.variable} ${plusJakartaSans.variable}`}>
      <body className={`${dmSans.className} bg-white text-slate-900`}>
        <EmployerShell>{children}</EmployerShell>
      </body>
    </html>
  );
}
