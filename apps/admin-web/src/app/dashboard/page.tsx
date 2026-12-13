import type { Metadata } from 'next';
import { OperationsDashboard } from './operations-dashboard';

export const metadata: Metadata = {
  title: 'Operations dashboard · Rozora Admin Console',
};

export default function AdminDashboardPage() {
  return <OperationsDashboard />;
}
