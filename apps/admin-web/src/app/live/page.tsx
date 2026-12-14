import type { Metadata } from 'next';
import { LiveOperations } from './live-operations';

export const metadata: Metadata = {
  title: 'Live operations · Rozora Admin Console',
};

export default function LiveOperationsPage() {
  return <LiveOperations />;
}
