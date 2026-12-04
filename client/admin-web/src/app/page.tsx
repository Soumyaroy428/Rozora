'use client';

import { useState } from 'react';

export default function AdminConsolePage() {
  const [disputeStatus, setDisputeStatus] = useState<'OPEN' | 'RESOLVED'>('OPEN');

  return (
    <main style={{ maxWidth: 1120, margin: '0 auto', padding: '32px 24px' }}>
      <header
        style={{
          borderBottom: '1px solid oklch(89% 0.008 240)',
          paddingBottom: 16,
          marginBottom: 32,
        }}
      >
        <h1 style={{ margin: 0, fontSize: 28, fontWeight: 700, letterSpacing: '-0.02em' }}>
          Rozora Admin Console
        </h1>
        <p style={{ margin: '6px 0 0', color: 'oklch(48% 0.01 240)', fontSize: 15 }}>
          KYC Queue • Dispute Resolution • Audit Trail
        </p>
      </header>

      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 24,
        }}
      >
        <div
          style={{
            background: 'oklch(100% 0 0)',
            border: '1px solid oklch(89% 0.008 240)',
            borderRadius: 12,
            padding: 24,
          }}
        >
          <h2 style={{ margin: '0 0 8px', fontSize: 18 }}>Open Disputes</h2>
          <p style={{ margin: '0 0 16px', color: 'oklch(48% 0.01 240)', fontSize: 14 }}>
            Booking #B-1042 • &ldquo;Worker left shift 2 hours early&rdquo;
          </p>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 600, fontFamily: 'monospace' }}>{disputeStatus}</span>
            {disputeStatus === 'OPEN' && (
              <button
                type="button"
                onClick={() => setDisputeStatus('RESOLVED')}
                style={{
                  padding: '8px 14px',
                  borderRadius: 8,
                  border: 'none',
                  background: 'oklch(54% 0.18 155)',
                  color: 'oklch(99% 0.002 155)',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Resolve Dispute
              </button>
            )}
          </div>
        </div>

        <div
          style={{
            background: 'oklch(100% 0 0)',
            border: '1px solid oklch(89% 0.008 240)',
            borderRadius: 12,
            padding: 24,
          }}
        >
          <h2 style={{ margin: '0 0 8px', fontSize: 18 }}>Recent Audit Logs</h2>
          <div style={{ fontSize: 13, fontFamily: 'monospace', color: 'oklch(48% 0.01 240)' }}>
            <div>[ADMIN_USER] DISPUTE_RESOLVED • target: d1</div>
            <div style={{ marginTop: 6 }}>[MCP_AGENT] MCP_TRIAGE_OPEN_DISPUTES</div>
            <div style={{ marginTop: 6 }}>[SYSTEM_CRON] BOOKING_COMPLETED • target: b1</div>
          </div>
        </div>
      </section>
    </main>
  );
}
