import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Rozora Admin Console',
  description: 'Platform Administration Web Application',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
