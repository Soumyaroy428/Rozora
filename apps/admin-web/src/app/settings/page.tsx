import type { Metadata } from 'next';
import { Badge, Card, EmptyState } from '../../components/ui/primitives';
import {
  CONFIG_API_FACTS,
  CONFIG_CAPABILITIES,
  CONFIG_GUARDRAILS,
  CONFIG_TEST_CHECKS,
  ENV_INVENTORY,
  EXAMPLE_DRIFT_FACTS,
  SETTINGS_TEST_STATUS,
  SETTINGS_UNBLOCK_STEPS,
  VALIDATION_FACTS,
} from '../../lib/settings';
import { getPermissionDefinition, isPermissionAvailable } from '../../lib/permissions';

export const metadata: Metadata = {
  title: 'Admin settings · Rozora Admin Console',
};

function stateBadge(state: 'pass' | 'verified' | 'covered' | 'untested' | 'blocked') {
  if (state === 'pass' || state === 'verified' || state === 'covered') {
    return (
      <Badge tone="success">
        {state === 'pass' ? 'Passed' : state === 'verified' ? 'Verified' : 'Covered'}
      </Badge>
    );
  }
  if (state === 'untested') {
    return <Badge tone="warning">Untested</Badge>;
  }
  return <Badge tone="danger">Blocked</Badge>;
}

function classBadge(
  classification:
    | 'operational'
    | 'connection secret'
    | 'signing secret'
    | 'public key material'
    | 'provider secret'
    | 'provider identifier'
    | 'undeclared secret',
) {
  if (classification === 'operational' || classification === 'provider identifier') {
    return (
      <Badge tone="neutral">
        {classification === 'operational' ? 'Operational' : 'Provider ID'}
      </Badge>
    );
  }
  return <Badge tone="danger">{classification}</Badge>;
}

export default function AdminSettingsPage() {
  const settingsPermission = getPermissionDefinition('settings.read');
  const settingsAvailable = isPermissionAvailable('settings.read');

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-center gap-3 border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-extrabold text-slate-900">Admin Settings</h1>
        <Badge tone="warning">Awaiting API · CP-106</Badge>
      </header>

      <p className="mb-6 max-w-3xl text-sm text-slate-600">
        CP-106 requires only approved, backend-supported settings exposed, secrets and runtime
        configuration never edited in the browser, and validation/permission-boundary tests. No
        settings endpoint exists — configuration is boot-time env only — so this page renders no
        values, forms or toggles, and inventories every key with its browser rule.
      </p>

      <EmptyState
        title="Settings unavailable"
        description="There is no settings read or write route. Effective configuration is validated once at boot from the environment; the only values a browser may ever see are the allow-listed non-secret ones, and no endpoint returns even those today. Build-time diagnostics live on /status."
      />

      <section aria-labelledby="api-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="api-heading" className="text-sm font-bold text-slate-900">
            Verified API surface
          </h2>
          <Badge tone="warning">Boot-time config only</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Route</th>
                <th className="px-4 py-3 font-semibold">Guard</th>
                <th className="px-4 py-3 font-semibold">Verified in</th>
                <th className="px-4 py-3 font-semibold">Relevance to CP-106</th>
              </tr>
            </thead>
            <tbody>
              {CONFIG_API_FACTS.map((fact) => (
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
          Source of truth: <code>server/api/src/config/env.ts</code> (one Zod schema, boot-only) and{' '}
          <code>apps/admin-web/src/lib/env.ts</code> (build-time public config). Health returns
          dependency state only — never configuration values.
        </p>
      </section>

      <section aria-labelledby="capabilities-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="capabilities-heading" className="text-sm font-bold text-slate-900">
            CP-106 capabilities
          </h2>
          <Badge tone="danger">{CONFIG_CAPABILITIES.length} blocked</Badge>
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
              {CONFIG_CAPABILITIES.map((capability) => (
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
          No settings form is rendered — deliberately. A fake &ldquo;save&rdquo; that only mutates
          browser state while the server keeps boot-time env values would be worse than no control.
        </p>
      </section>

      <section aria-labelledby="inventory-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="inventory-heading" className="text-sm font-bold text-slate-900">
            Environment inventory (keys only — never values)
          </h2>
          <Badge tone="warning">11 schema keys + 1 undeclared</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[56rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Key</th>
                <th className="px-4 py-3 font-semibold">Requirement</th>
                <th className="px-4 py-3 font-semibold">Class</th>
                <th className="px-4 py-3 font-semibold">Browser rule</th>
              </tr>
            </thead>
            <tbody>
              {ENV_INVENTORY.map((entry) => (
                <tr key={entry.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <code className="break-all text-xs font-semibold text-slate-800">
                      {entry.key}
                    </code>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{entry.requirement}</td>
                  <td className="px-4 py-3">{classBadge(entry.classification)}</td>
                  <td className="max-w-sm px-4 py-3 text-xs text-slate-600">{entry.browserRule}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Only key names and classifications appear here — no values. Sharpest gap:{' '}
          <code>STORAGE_SIGNING_SECRET</code> is read ad-hoc outside the schema with a hardcoded dev
          fallback; it must be declared, validated, and the fallback removed.
        </p>
      </section>

      <section aria-labelledby="drift-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="drift-heading" className="text-sm font-bold text-slate-900">
            Documented-but-unwired keys (.env.example drift)
          </h2>
          <Badge tone="danger">15+ keys read by nothing</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Group</th>
                <th className="px-4 py-3 font-semibold">Keys</th>
                <th className="px-4 py-3 font-semibold">Reality</th>
              </tr>
            </thead>
            <tbody>
              {EXAMPLE_DRIFT_FACTS.map((fact) => (
                <tr key={fact.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{fact.group}</td>
                  <td className="px-4 py-3">
                    <code className="break-all text-xs text-slate-600">{fact.keys}</code>
                  </td>
                  <td className="max-w-sm px-4 py-3 text-xs text-slate-600">{fact.reality}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Root <code>.env.example</code> promises provider/storage/observability configuration that
          the schema strips and no service reads — operators setting these expect effects that never
          happen. Schema + code are the inventory of record.
        </p>
      </section>

      <section aria-labelledby="validation-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="validation-heading" className="text-sm font-bold text-slate-900">
            Validation model
          </h2>
          <Badge tone="success">Boot-time, keys-only errors</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[50rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Aspect</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Evidence</th>
              </tr>
            </thead>
            <tbody>
              {VALIDATION_FACTS.map((fact) => (
                <tr key={fact.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{fact.aspect}</td>
                  <td className="px-4 py-3">{stateBadge(fact.state)}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{fact.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>

      <section aria-labelledby="guardrails-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="guardrails-heading" className="text-sm font-bold text-slate-900">
            Guardrails (apply even after an endpoint exists)
          </h2>
          <Badge tone="neutral">No browser secret editing — ever</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[50rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Rule</th>
                <th className="px-4 py-3 font-semibold">Rationale</th>
              </tr>
            </thead>
            <tbody>
              {CONFIG_GUARDRAILS.map((guardrail) => (
                <tr key={guardrail.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{guardrail.rule}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{guardrail.rationale}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>

      <section aria-labelledby="tests-matrix-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="tests-matrix-heading" className="text-sm font-bold text-slate-900">
            Validation and permission-boundary tests
          </h2>
          <Badge tone="warning">
            {CONFIG_TEST_CHECKS.filter((test) => test.state === 'covered').length} covered ·{' '}
            {CONFIG_TEST_CHECKS.filter((test) => test.state === 'untested').length} untested ·{' '}
            {CONFIG_TEST_CHECKS.filter((test) => test.state === 'blocked').length} blocked
          </Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[50rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Scenario</th>
                <th className="px-4 py-3 font-semibold">State</th>
                <th className="px-4 py-3 font-semibold">Evidence</th>
              </tr>
            </thead>
            <tbody>
              {CONFIG_TEST_CHECKS.map((test) => (
                <tr key={test.id} className="border-b border-slate-100 last:border-0">
                  <td className="max-w-xs px-4 py-3 font-semibold text-slate-900">
                    {test.scenario}
                  </td>
                  <td className="px-4 py-3">{stateBadge(test.state)}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{test.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Exactly one env assertion exists in the repo (required DATABASE_URL). Bounds, enum,
          defaults, unknown-key stripping and the storage-secret fallback are all unasserted.
        </p>
      </section>

      <section aria-labelledby="tests-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="tests-heading" className="text-sm font-bold text-slate-900">
            CP-106 test status
          </h2>
          <Badge tone="warning">
            {SETTINGS_TEST_STATUS.filter((test) => test.state === 'blocked').length} blocked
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
              {SETTINGS_TEST_STATUS.map((test) => (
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
          Registry entry <code>{settingsPermission.id}</code> is currently{' '}
          <strong>{settingsAvailable ? 'available' : 'unregistered'}</strong>.{' '}
          {settingsPermission.verifiedIn}.
        </p>
      </section>

      <section aria-labelledby="unblock-heading" className="mt-10">
        <h2 id="unblock-heading" className="mb-3 text-sm font-bold text-slate-900">
          Unblock checklist
        </h2>
        <Card>
          <ol className="grid list-decimal gap-2 pl-5 text-sm text-slate-700">
            {SETTINGS_UNBLOCK_STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </Card>
      </section>
    </main>
  );
}
