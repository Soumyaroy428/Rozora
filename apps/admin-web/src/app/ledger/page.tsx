import type { Metadata } from 'next';
import { Badge, Card, EmptyState } from '../../components/ui/primitives';
import {
  AMOUNT_PRECISION_CHECKS,
  LEDGER_ACCOUNT_MODEL,
  LEDGER_API_FACTS,
  LEDGER_CAPABILITIES,
  LEDGER_DOC_MISMATCHES,
  LEDGER_REFERENCE_MODEL,
  LEDGER_TEST_STATUS,
  LEDGER_UNBLOCK_STEPS,
  PAGINATION_FACTS,
} from '../../lib/ledger';
import { getPermissionDefinition, isPermissionAvailable } from '../../lib/permissions';

export const metadata: Metadata = {
  title: 'Wallet and ledger · Rozora Admin Console',
};

function stateBadge(state: 'pass' | 'verified' | 'mismatch' | 'correct' | 'gap' | 'blocked') {
  if (state === 'pass' || state === 'verified' || state === 'correct') {
    return (
      <Badge tone="success">
        {state === 'pass' ? 'Passed' : state === 'verified' ? 'Verified' : 'Correct'}
      </Badge>
    );
  }
  if (state === 'mismatch' || state === 'gap') {
    return <Badge tone="danger">{state === 'mismatch' ? 'Doc mismatch' : 'Gap'}</Badge>;
  }
  return <Badge tone="danger">Blocked</Badge>;
}

function paginationBadge(state: 'supported' | 'index.only' | 'absent') {
  if (state === 'supported') return <Badge tone="success">Supported</Badge>;
  if (state === 'index.only') return <Badge tone="warning">Index only</Badge>;
  return <Badge tone="danger">Absent</Badge>;
}

export default function WalletLedgerExplorerPage() {
  const ledgerPermission = getPermissionDefinition('ledger.read');
  const ledgerAvailable = isPermissionAvailable('ledger.read');

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-center gap-3 border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-extrabold text-slate-900">Wallet and Ledger Explorer</h1>
        <Badge tone="warning">Awaiting API · CP-100</Badge>
      </header>

      <p className="mb-6 max-w-3xl text-sm text-slate-600">
        CP-100 requires ledger entries, references and supported filters displayed without mutating
        ledger entries from the frontend, with pagination and amount-precision tests. No ADMIN
        ledger read route exists and no pagination or filter contract is implemented, so this page
        renders no entries, balances, filter controls or paging controls.
      </p>

      <EmptyState
        title="Ledger dataset unavailable"
        description="LedgerService writes balanced double-entry transactions internally, but no route returns accounts, transactions or entries to any client. The only balance read is EMPLOYER-scoped and narrows BigInt paise to Number, so it cannot serve as an explorer."
      />

      <section aria-labelledby="api-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="api-heading" className="text-sm font-bold text-slate-900">
            Verified API surface
          </h2>
          <Badge tone="warning">Service-only ledger</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Route</th>
                <th className="px-4 py-3 font-semibold">Guard</th>
                <th className="px-4 py-3 font-semibold">Verified in</th>
                <th className="px-4 py-3 font-semibold">Relevance to CP-100</th>
              </tr>
            </thead>
            <tbody>
              {LEDGER_API_FACTS.map((fact) => (
                <tr key={fact.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <code className="break-all text-xs font-semibold text-slate-800">
                      {fact.route}
                    </code>
                  </td>
                  <td className="px-4 py-3">
                    <code className="break-all text-xs text-teal-800">{fact.guard}</code>
                  </td>
                  <td className="px-4 py-3">
                    <code className="break-all text-xs text-slate-600">{fact.verifiedIn}</code>
                  </td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">{fact.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Source of truth: <code>server/api/src/routes/wallet.ts</code> and{' '}
          <code>packages/db/src/ledger-service.ts</code>. <code>commitBalancedTransaction</code>{' '}
          requires at least two entries summing to <code>0n</code>, rejects zero entries and replays
          safely on duplicate idempotency keys.
        </p>
      </section>

      <section aria-labelledby="doc-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="doc-heading" className="text-sm font-bold text-slate-900">
            Documentation vs code
          </h2>
          <Badge tone="danger">
            {LEDGER_DOC_MISMATCHES.filter((row) => row.state === 'mismatch').length} mismatch
          </Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[50rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Doc claim</th>
                <th className="px-4 py-3 font-semibold">Code reality</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {LEDGER_DOC_MISMATCHES.map((row) => (
                <tr key={row.id} className="border-b border-slate-100 last:border-0">
                  <td className="max-w-sm px-4 py-3 text-xs text-slate-600">{row.claim}</td>
                  <td className="max-w-sm px-4 py-3 text-xs text-slate-600">{row.codeReality}</td>
                  <td className="px-4 py-3">{stateBadge(row.state)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          The mapping&apos;s wallet rows describe the EMPLOYER surface correctly except the top-up
          URL; there is no ledger row because no ledger route exists. Code is authoritative.
        </p>
      </section>

      <section aria-labelledby="capabilities-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="capabilities-heading" className="text-sm font-bold text-slate-900">
            CP-100 capabilities
          </h2>
          <Badge tone="danger">{LEDGER_CAPABILITIES.length} blocked</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[50rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Capability</th>
                <th className="px-4 py-3 font-semibold">Requested behaviour</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Reason</th>
              </tr>
            </thead>
            <tbody>
              {LEDGER_CAPABILITIES.map((capability) => (
                <tr key={capability.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{capability.label}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {capability.requestedBehaviour}
                  </td>
                  <td className="px-4 py-3">{stateBadge(capability.state)}</td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">{capability.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          No explorer table, filter bar or pager is rendered: there is no contract behind them, and
          the explorer must stay read-only once one exists.
        </p>
      </section>

      <section aria-labelledby="accounts-heading" className="mt-10">
        <h2 id="accounts-heading" className="mb-3 text-sm font-bold text-slate-900">
          Account and reference model
        </h2>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="overflow-x-auto p-0">
            <table className="w-full min-w-[30rem] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3 font-semibold">Account type</th>
                  <th className="px-4 py-3 font-semibold">Owner / purpose</th>
                </tr>
              </thead>
              <tbody>
                {LEDGER_ACCOUNT_MODEL.map((entry) => (
                  <tr key={entry.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-3">
                      <code className="text-xs font-semibold text-slate-800">
                        {entry.accountType}
                      </code>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {entry.owner} — {entry.purpose}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <Card className="overflow-x-auto p-0">
            <table className="w-full min-w-[30rem] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3 font-semibold">Reference type</th>
                  <th className="px-4 py-3 font-semibold">Written by</th>
                </tr>
              </thead>
              <tbody>
                {LEDGER_REFERENCE_MODEL.map((entry) => (
                  <tr key={entry.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-3">
                      <code className="text-xs font-semibold text-slate-800">
                        {entry.referenceType}
                      </code>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{entry.writtenBy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Schema: <code>packages/db/prisma/schema.prisma</code> (<code>LedgerAccount</code>,{' '}
          <code>LedgerTransaction</code>, <code>LedgerEntry</code>). These enums define future
          filter candidates — they are not shipped filters today.
        </p>
      </section>

      <section aria-labelledby="precision-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="precision-heading" className="text-sm font-bold text-slate-900">
            Amount precision
          </h2>
          <Badge tone="warning">BigInt storage, lossy read</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[50rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Check</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Evidence</th>
              </tr>
            </thead>
            <tbody>
              {AMOUNT_PRECISION_CHECKS.map((check) => (
                <tr key={check.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{check.check}</td>
                  <td className="px-4 py-3">{stateBadge(check.state)}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{check.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Key gap: <code>EscrowService.getEmployerBalances</code> returns{' '}
          <code>Number(balancePaise)</code> — lossy above <code>2^53-1</code>. A future ledger DTO
          must serialize paise as strings.
        </p>
      </section>

      <section aria-labelledby="pagination-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="pagination-heading" className="text-sm font-bold text-slate-900">
            Pagination and filters
          </h2>
          <Badge tone="danger">No contract implemented</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[50rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Axis</th>
                <th className="px-4 py-3 font-semibold">State</th>
                <th className="px-4 py-3 font-semibold">Evidence</th>
              </tr>
            </thead>
            <tbody>
              {PAGINATION_FACTS.map((fact) => (
                <tr key={fact.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{fact.axis}</td>
                  <td className="px-4 py-3">{paginationBadge(fact.state)}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{fact.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          The <code>(accountId, createdAt)</code> index supports ordered queries server-side, but
          with no read route it is not a pagination or filter contract the UI can honor.
        </p>
      </section>

      <section aria-labelledby="tests-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="tests-heading" className="text-sm font-bold text-slate-900">
            CP-100 test status
          </h2>
          <Badge tone="warning">
            {LEDGER_TEST_STATUS.filter((test) => test.state === 'blocked').length} blocked
          </Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[46rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Test</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Evidence</th>
              </tr>
            </thead>
            <tbody>
              {LEDGER_TEST_STATUS.map((test) => (
                <tr key={test.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{test.label}</td>
                  <td className="px-4 py-3">{stateBadge(test.state)}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{test.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Registry entry <code>{ledgerPermission.id}</code> is currently{' '}
          <strong>{ledgerAvailable ? 'available' : 'unregistered'}</strong>.{' '}
          {ledgerPermission.verifiedIn}.
        </p>
      </section>

      <section aria-labelledby="unblock-heading" className="mt-10">
        <h2 id="unblock-heading" className="mb-3 text-sm font-bold text-slate-900">
          Unblock checklist
        </h2>
        <Card>
          <ol className="grid list-decimal gap-2 pl-5 text-sm text-slate-700">
            {LEDGER_UNBLOCK_STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </Card>
      </section>
    </main>
  );
}
