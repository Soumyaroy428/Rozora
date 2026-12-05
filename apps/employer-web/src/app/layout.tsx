import type { Metadata } from 'next';
import { EmployerShell } from '../components/employer-shell';
import './globals.css';

export const metadata: Metadata = {
  title: 'Rozora Employer Portal',
  description: 'Employer & Shopkeeper Web Application',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <EmployerShell>{children}</EmployerShell>
      </body>
    </html>
  );
}
