import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Rozora Admin Console',
  description: 'KYC moderation, dispute resolution, and immutable audit logs.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          fontFamily: "'DM Sans', system-ui, -apple-system, sans-serif",
          backgroundColor: 'oklch(98.5% 0.004 240)',
          color: 'oklch(18% 0.012 240)',
        }}
      >
        {children}
      </body>
    </html>
  );
}
