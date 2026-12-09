'use client';

import { useState } from 'react';

type AdminTab = 'kyc' | 'disputes' | 'audit';

export default function AdminConsolePage() {
  const [tab, setTab] = useState<AdminTab>('kyc');
  const [kycQueue, setKycQueue] = useState([
    { userId: 'u-101', phone: '+91 98300 11223', status: 'PENDING' },
    { userId: 'u-102', phone: '+91 98300 44556', status: 'PENDING' },
  ]);
  const [disputes, setDisputes] = useState([
    { id: 'd-1', bookingId: 'B-1042', reason: 'Worker left shift 2h early', status: 'OPEN' },
  ]);
  const [auditLogs, setAuditLogs] = useState([
    '[ADMIN_USER] DISPUTE_RESOLVED • target: d-0',
    '[MCP_AGENT] MCP_TRIAGE_OPEN_DISPUTES',
    '[SYSTEM_CRON] BOOKING_COMPLETED • target: b-1',
  ]);

  function handleKyc(userId: string, decision: 'VERIFIED' | 'REJECTED') {
    setKycQueue((q) => q.filter((item) => item.userId !== userId));
    setAuditLogs((logs) => [`[ADMIN_USER] KYC_${decision} • target: ${userId}`, ...logs]);
  }

  function handleResolveDispute(id: string) {
    setDisputes((ds) => ds.map((d) => (d.id === id ? { ...d, status: 'RESOLVED' } : d)));
    setAuditLogs((logs) => [`[ADMIN_USER] DISPUTE_RESOLVED • target: ${id}`, ...logs]);
  }

  return (
    <main style={{ maxWidth: 1120, margin: '0 auto', padding: '28px 24px' }}>
      <header
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 16,
          borderBottom: '1px solid oklch(89% 0.008 240)',
          paddingBottom: 16,
          marginBottom: 24,
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 700, letterSpacing: '-0.02em' }}>
            Rozora Admin Console
          </h1>
          <p style={{ margin: '4px 0 0', color: 'oklch(48% 0.01 240)', fontSize: 13 }}>
            KYC Moderation • Dispute Resolution • Immutable Audit Trail
          </p>
        </div>

        <nav style={{ display: 'flex', gap: 8 }}>
          {(['kyc', 'disputes', 'audit'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              style={{
                padding: '8px 14px',
                borderRadius: 8,
                border: '1px solid oklch(89% 0.008 240)',
                background: tab === t ? 'oklch(18% 0.012 240)' : 'oklch(100% 0 0)',
                color: tab === t ? 'oklch(99% 0 0)' : 'oklch(18% 0.012 240)',
                fontWeight: 600,
                fontSize: 13,
                cursor: 'pointer',
                textTransform: 'uppercase',
              }}
            >
              {t}
            </button>
          ))}
        </nav>
      </header>

      {tab === 'kyc' && (
        <section style={cardStyle}>
          <h2 style={{ margin: '0 0 12px', fontSize: 18 }}>
            Pending KYC Queue ({kycQueue.length})
          </h2>
          {kycQueue.length === 0 ? (
            <p style={{ color: 'oklch(48% 0.01 240)', fontSize: 14 }}>
              All KYC submissions reviewed.
            </p>
          ) : (
            kycQueue.map((item) => (
              <div
                key={item.userId}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '12px 0',
                  borderTop: '1px solid oklch(89% 0.008 240)',
                }}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>{item.phone}</div>
                  <div style={{ fontSize: 12, color: 'oklch(48% 0.01 240)' }}>
                    ID: {item.userId}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => handleKyc(item.userId, 'VERIFIED')}
                    style={approveBtnStyle}
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => handleKyc(item.userId, 'REJECTED')}
                    style={rejectBtnStyle}
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {tab === 'disputes' && (
        <section style={cardStyle}>
          <h2 style={{ margin: '0 0 12px', fontSize: 18 }}>Disputes ({disputes.length})</h2>
          {disputes.map((d) => (
            <div
              key={d.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '12px 0',
                borderTop: '1px solid oklch(89% 0.008 240)',
              }}
            >
              <div>
                <div style={{ fontWeight: 600 }}>
                  {d.bookingId} • {d.status}
                </div>
                <div style={{ fontSize: 13, color: 'oklch(48% 0.01 240)' }}>{d.reason}</div>
              </div>
              {d.status === 'OPEN' && (
                <button
                  type="button"
                  onClick={() => handleResolveDispute(d.id)}
                  style={approveBtnStyle}
                >
                  Resolve Dispute
                </button>
              )}
            </div>
          ))}
        </section>
      )}

      {tab === 'audit' && (
        <section style={cardStyle}>
          <h2 style={{ margin: '0 0 12px', fontSize: 18 }}>Audit Logs ({auditLogs.length})</h2>
          <div style={{ fontFamily: 'monospace', fontSize: 13, display: 'grid', gap: 8 }}>
            {auditLogs.map((log, idx) => (
              <div
                key={idx}
                style={{
                  padding: '6px 10px',
                  background: 'oklch(95.5% 0.006 240)',
                  borderRadius: 6,
                }}
              >
                {log}
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

const cardStyle: React.CSSProperties = {
  background: 'oklch(100% 0 0)',
  border: '1px solid oklch(89% 0.008 240)',
  borderRadius: 12,
  padding: 20,
};

const approveBtnStyle: React.CSSProperties = {
  padding: '8px 14px',
  borderRadius: 8,
  border: 'none',
  background: 'oklch(54% 0.18 155)',
  color: 'oklch(99% 0.002 155)',
  fontWeight: 600,
  cursor: 'pointer',
};

const rejectBtnStyle: React.CSSProperties = {
  padding: '8px 14px',
  borderRadius: 8,
  border: '1px solid oklch(55% 0.2 25)',
  background: 'transparent',
  color: 'oklch(55% 0.2 25)',
  fontWeight: 600,
  cursor: 'pointer',
};
