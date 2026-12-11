import type { Metadata, Viewport } from 'next';
import { DM_Sans, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-dm-sans',
  weight: ['400', '500', '600', '700'],
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-plus-jakarta-sans',
  weight: ['600', '700', '800'],
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: 'Rozora Worker | Find Work That Fits Your Time',
  description:
    'Find verified part-time retail, dark-store, and local shifts on your schedule. Download the Rozora Worker mobile app for Android and iOS to claim shifts, check in, and receive UPI payouts.',
  keywords: [
    'Rozora Worker',
    'flexible shifts',
    'student work opportunities',
    'part-time shifts India',
    'worker mobile app',
    'UPI shift payouts',
  ],
  openGraph: {
    title: 'Rozora Worker | Find Work That Fits Your Time',
    description:
      'Your Skills. Your Opportunity. Download the Rozora Worker mobile app for Android and iOS.',
    type: 'website',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${dmSans.variable} ${plusJakartaSans.variable}`}>
      <body className="min-h-screen bg-rw-bg text-rw-ink">{children}</body>
    </html>
  );
}
