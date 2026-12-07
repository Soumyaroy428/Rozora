import Link from 'next/link';
import { Card } from '../components/ui/primitives';

const QUICK_ACTIONS = [
  {
    href: '/dashboard',
    title: 'Dashboard',
    description: 'Create and manage shifts, monitor escrow holds, and review claims.',
    accent: 'border-teal-200 bg-teal-50/50 text-teal-800',
  },
  {
    href: '/stores',
    title: 'Stores & QR',
    description: 'Register outlets, update geofences, and display live 30s check-in QR.',
    accent: 'border-amber-200 bg-amber-50/50 text-amber-800',
  },
  {
    href: '/wallet',
    title: 'Wallet & Escrow',
    description: 'Check available INR balance, locked escrow, and initiate top-ups.',
    accent: 'border-sky-200 bg-sky-50/50 text-sky-800',
  },
];

export default function EmployerHomePage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
          Employer Workspace
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Select an operations area to manage shifts, stores, or wallet balance.
        </p>
      </header>

      <div className="grid gap-5 md:grid-cols-3">
        {QUICK_ACTIONS.map((item) => (
          <Link key={item.href} href={item.href} className="group block">
            <Card className="h-full transition-colors group-hover:border-teal-600">
              <span
                className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-bold ${item.accent}`}
              >
                {item.title}
              </span>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">{item.description}</p>
            </Card>
          </Link>
        ))}
      </div>
    </main>
  );
}
