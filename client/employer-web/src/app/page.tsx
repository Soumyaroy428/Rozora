'use client';

import { useState } from 'react';

export default function EmployerDashboardPage() {
  const [qrCode, setQrCode] = useState('482910');
  const [walletPaise] = useState(500_000);
  const [escrowPaise] = useState(47_080);

  return (
    <main style={{ maxWidth: 1120, margin: '0 auto', padding: '32px 24px' }}>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          borderBottom: '1px solid oklch(89% 0.008 240)',
          paddingBottom: 16,
          marginBottom: 32,
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: 28, fontWeight: 700, letterSpacing: '-0.02em' }}>
            Rozora Employer Portal
          </h1>
          <p style={{ margin: '6px 0 0', color: 'oklch(48% 0.01 240)', fontSize: 15 }}>
            Salt Lake Sector V Dark Store • Live Operations
          </p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 12, color: 'oklch(48% 0.01 240)', textTransform: 'uppercase' }}>
            Available / Escrow
          </div>
          <div style={{ fontSize: 20, fontWeight: 700, fontFamily: 'monospace' }}>
            ₹{(walletPaise / 100).toFixed(2)} / ₹{(escrowPaise / 100).toFixed(2)}
          </div>
        </div>
      </header>

      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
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
          <h2 style={{ margin: '0 0 8px', fontSize: 18 }}>Live Store Check-In QR</h2>
          <p style={{ margin: '0 0 16px', color: 'oklch(48% 0.01 240)', fontSize: 14 }}>
            30-second rotating TOTP seed for worker attendance verification.
          </p>
          <div
            style={{
              fontFamily: 'monospace',
              fontSize: 36,
              fontWeight: 700,
              letterSpacing: '0.18em',
              padding: '16px 20px',
              background: 'oklch(95.5% 0.006 240)',
              borderRadius: 8,
              textAlign: 'center',
              marginBottom: 16,
            }}
          >
            {qrCode}
          </div>
          <button
            type="button"
            onClick={() => setQrCode(String(Math.floor(100000 + Math.random() * 900000)))}
            style={{
              width: '100%',
              padding: '10px 16px',
              borderRadius: 8,
              border: 'none',
              background: 'oklch(54% 0.18 155)',
              color: 'oklch(99% 0.002 155)',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Refresh QR Seed
          </button>
        </div>

        <div
          style={{
            background: 'oklch(100% 0 0)',
            border: '1px solid oklch(89% 0.008 240)',
            borderRadius: 12,
            padding: 24,
          }}
        >
          <h2 style={{ margin: '0 0 8px', fontSize: 18 }}>Active Shift Roster</h2>
          <p style={{ margin: '0 0 16px', color: 'oklch(48% 0.01 240)', fontSize: 14 }}>
            Evening Picker Shift • 4 hrs • ₹400.00
          </p>
          <div
            style={{ borderTop: '1px solid oklch(89% 0.008 240)', paddingTop: 12, fontSize: 14 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0' }}>
              <span>Aarav Sen (KYC Verified)</span>
              <span style={{ color: 'oklch(54% 0.18 155)', fontWeight: 600 }}>CHECKED_IN</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0' }}>
              <span>Priya Das (KYC Verified)</span>
              <span style={{ color: 'oklch(48% 0.01 240)', fontWeight: 600 }}>CONFIRMED</span>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
