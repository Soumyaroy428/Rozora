'use client';

import { useEffect, useState } from 'react';
import { EmployerApiClient, type EmployerShift, type EmployerStore } from '../api/client';

type NavSection = 'dashboard' | 'post-job' | 'stores-qr' | 'roster';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
const client = new EmployerApiClient(API_BASE);

export default function EmployerPortalPage() {
  const [section, setSection] = useState<NavSection>('post-job');
  const [token, setToken] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const [stores, setStores] = useState<EmployerStore[]>([
    {
      id: '00000000-0000-4000-8000-000000000101',
      name: 'Salt Lake Sector V Dark Store',
      hubSlug: 'kolkata-sector-v',
      addressLine: 'EP Block, Sector V, Bidhannagar, Kolkata 700091',
      geofenceRadiusM: 100,
    },
  ]);

  const [shifts, setShifts] = useState<EmployerShift[]>([
    {
      id: '00000000-0000-4000-8000-000000000201',
      storeId: '00000000-0000-4000-8000-000000000101',
      title: 'Evening Picker & Packer',
      status: 'OPEN',
      slotsTotal: 3,
      slotsFilled: 1,
    },
  ]);

  const [walletPaise, setWalletPaise] = useState(500_000);
  const [escrowPaise, setEscrowPaise] = useState(47_080);

  // Job Post Form State
  const [selectedStoreId, setSelectedStoreId] = useState(stores[0]?.id ?? '');
  const [jobTitle, setJobTitle] = useState('');
  const [hourlyWageInr, setHourlyWageInr] = useState(120);
  const [durationHours, setDurationHours] = useState(4);
  const [slotsTotal, setSlotsTotal] = useState(2);

  // Live QR State
  const [qrCode, setQrCode] = useState('482910');
  const [qrSecondsLeft, setQrSecondsLeft] = useState(30);

  // New Store Form State
  const [storeName, setStoreName] = useState('');
  const [storeAddress, setStoreAddress] = useState('');

  useEffect(() => {
    const timer = setInterval(() => {
      setQrSecondsLeft((s) => (s <= 1 ? 30 : s - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const baseWagePaise = hourlyWageInr * 100 * durationHours * slotsTotal;
  const platformFeePaise = Math.round(baseWagePaise * 0.177);
  const totalEscrowPaise = baseWagePaise + platformFeePaise;

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  async function handlePublishJob(e: React.FormEvent) {
    e.preventDefault();
    if (!jobTitle.trim() || !selectedStoreId) return;

    if (totalEscrowPaise > walletPaise) {
      notify('Insufficient wallet balance for escrow hold.');
      return;
    }

    const newShift: EmployerShift = {
      id: crypto.randomUUID(),
      storeId: selectedStoreId,
      title: jobTitle.trim(),
      status: 'OPEN',
      slotsTotal,
      slotsFilled: 0,
    };

    setShifts((prev) => [newShift, ...prev]);
    setWalletPaise((w) => w - totalEscrowPaise);
    setEscrowPaise((eVal) => eVal + totalEscrowPaise);
    setJobTitle('');
    notify(
      `Job post "${newShift.title}" published! ₹${(totalEscrowPaise / 100).toFixed(2)} held in escrow.`,
    );
  }

  async function handleRefreshQr() {
    if (token && selectedStoreId) {
      try {
        client.setAccessToken(token);
        const seed = await client.getStoreQrSeed(selectedStoreId);
        setQrCode(seed.totpCode);
        setQrSecondsLeft(30);
        notify('Live 30s TOTP QR refreshed from API');
        return;
      } catch {
        // Fallback to local preview
      }
    }
    setQrCode(String(Math.floor(100000 + Math.random() * 900000)));
    setQrSecondsLeft(30);
  }

  function handleAddStore(e: React.FormEvent) {
    e.preventDefault();
    if (!storeName.trim()) return;
    const created: EmployerStore = {
      id: crypto.randomUUID(),
      name: storeName.trim(),
      hubSlug: 'kolkata-sector-v',
      addressLine: storeAddress.trim() || 'Salt Lake Sector V, Kolkata',
      geofenceRadiusM: 100,
    };
    setStores((prev) => [created, ...prev]);
    setSelectedStoreId(created.id);
    setStoreName('');
    setStoreAddress('');
    notify(`Store "${created.name}" added.`);
  }

  return (
    <div style={shellStyle}>
      {/* Sidebar */}
      <aside style={sidebarStyle}>
        <div style={{ marginBottom: 28 }}>
          <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: '-0.03em' }}>ROZORA</div>
          <div style={{ fontSize: 12, color: 'oklch(50% 0.01 240)', marginTop: 2 }}>
            Shopkeeper &amp; Employer Console
          </div>
        </div>

        <nav style={{ display: 'grid', gap: 6 }}>
          {(
            [
              { id: 'post-job', label: 'Create Job Post' },
              { id: 'dashboard', label: 'Wallet & Overview' },
              { id: 'stores-qr', label: 'Stores & Live QR' },
              { id: 'roster', label: 'Active Shifts & Roster' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              style={{
                textAlign: 'left',
                padding: '10px 12px',
                borderRadius: 8,
                border: 'none',
                background: section === item.id ? 'oklch(54% 0.18 155)' : 'transparent',
                color: section === item.id ? 'oklch(99% 0.002 155)' : 'oklch(24% 0.012 240)',
                fontWeight: section === item.id ? 600 : 500,
                fontSize: 14,
                cursor: 'pointer',
              }}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div
          style={{
            marginTop: 'auto',
            paddingTop: 20,
            borderTop: '1px solid oklch(90% 0.006 240)',
          }}
        >
          <div style={{ fontSize: 11, color: 'oklch(50% 0.01 240)', marginBottom: 6 }}>
            API JWT (Optional)
          </div>
          <input
            type="password"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Bearer token..."
            style={{ ...inputStyle, width: '100%', boxSizing: 'border-box', fontSize: 12 }}
          />
        </div>
      </aside>

      {/* Main Content */}
      <main style={{ flex: 1, padding: '32px 36px', maxWidth: 960 }}>
        {toast && (
          <div
            style={{
              marginBottom: 20,
              padding: '12px 16px',
              borderRadius: 8,
              background: 'oklch(20% 0.02 155)',
              color: 'oklch(98% 0.005 155)',
              fontSize: 14,
              fontWeight: 500,
            }}
          >
            {toast}
          </div>
        )}

        {/* Top Wallet Strip */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 28,
            paddingBottom: 18,
            borderBottom: '1px solid oklch(90% 0.006 240)',
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em' }}>
              {section === 'post-job' && 'Create New Job Post'}
              {section === 'dashboard' && 'Wallet & Escrow Overview'}
              {section === 'stores-qr' && 'Stores & Live Check-In QR'}
              {section === 'roster' && 'Active Shifts & Worker Roster'}
            </h1>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 11, color: 'oklch(50% 0.01 240)', textTransform: 'uppercase' }}>
              Available Balance
            </div>
            <div style={{ fontSize: 20, fontWeight: 700, fontFamily: 'monospace' }}>
              ₹{(walletPaise / 100).toFixed(2)}
            </div>
          </div>
        </div>

        {section === 'post-job' && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(300px, 1.3fr) minmax(240px, 0.9fr)',
              gap: 24,
              alignItems: 'start',
            }}
          >
            <form onSubmit={handlePublishJob} style={cardStyle}>
              <div style={{ display: 'grid', gap: 16 }}>
                <div>
                  <label style={fieldLabelStyle}>Select Store / Shop</label>
                  <select
                    value={selectedStoreId}
                    onChange={(e) => setSelectedStoreId(e.target.value)}
                    style={inputStyle}
                  >
                    {stores.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={fieldLabelStyle}>Job Role / Title</label>
                  <input
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="e.g. Dark Store Picker, Delivery Helper, Cashier"
                    style={inputStyle}
                    required
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                  <div>
                    <label style={fieldLabelStyle}>Wage / Hr (₹)</label>
                    <input
                      type="number"
                      min={50}
                      value={hourlyWageInr}
                      onChange={(e) => setHourlyWageInr(Number(e.target.value))}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={fieldLabelStyle}>Hours</label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={durationHours}
                      onChange={(e) => setDurationHours(Number(e.target.value))}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={fieldLabelStyle}>Workers Needed</label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={slotsTotal}
                      onChange={(e) => setSlotsTotal(Number(e.target.value))}
                      style={inputStyle}
                    />
                  </div>
                </div>

                <button type="submit" style={primaryBtnStyle}>
                  Publish Job Post &amp; Lock Escrow
                </button>
              </div>
            </form>

            <div style={cardStyle}>
              <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Escrow Breakdown</h3>
              <div style={{ display: 'grid', gap: 10, fontSize: 14 }}>
                <div style={rowBetweenStyle}>
                  <span style={{ color: 'oklch(48% 0.01 240)' }}>Base Worker Wages</span>
                  <span style={{ fontFamily: 'monospace' }}>
                    ₹{(baseWagePaise / 100).toFixed(2)}
                  </span>
                </div>
                <div style={rowBetweenStyle}>
                  <span style={{ color: 'oklch(48% 0.01 240)' }}>Platform Fee + GST</span>
                  <span style={{ fontFamily: 'monospace' }}>
                    ₹{(platformFeePaise / 100).toFixed(2)}
                  </span>
                </div>
                <div
                  style={{
                    ...rowBetweenStyle,
                    paddingTop: 10,
                    borderTop: '1px solid oklch(90% 0.006 240)',
                    fontWeight: 700,
                    fontSize: 16,
                  }}
                >
                  <span>Total Escrow Hold</span>
                  <span style={{ fontFamily: 'monospace', color: 'oklch(54% 0.18 155)' }}>
                    ₹{(totalEscrowPaise / 100).toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {section === 'dashboard' && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 20,
            }}
          >
            <div style={cardStyle}>
              <div style={fieldLabelStyle}>Available Wallet</div>
              <div style={{ fontSize: 28, fontWeight: 700, fontFamily: 'monospace' }}>
                ₹{(walletPaise / 100).toFixed(2)}
              </div>
            </div>
            <div style={cardStyle}>
              <div style={fieldLabelStyle}>Escrow Locked</div>
              <div style={{ fontSize: 28, fontWeight: 700, fontFamily: 'monospace' }}>
                ₹{(escrowPaise / 100).toFixed(2)}
              </div>
            </div>
            <div style={cardStyle}>
              <div style={fieldLabelStyle}>Active Job Posts</div>
              <div style={{ fontSize: 28, fontWeight: 700, fontFamily: 'monospace' }}>
                {shifts.length}
              </div>
            </div>
          </div>
        )}

        {section === 'stores-qr' && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: 24,
            }}
          >
            <div style={cardStyle}>
              <h3 style={{ margin: '0 0 6px', fontSize: 17 }}>Live 30s Check-In QR</h3>
              <p style={{ margin: '0 0 16px', fontSize: 13, color: 'oklch(48% 0.01 240)' }}>
                Refreshes in {qrSecondsLeft}s • Show to arriving workers
              </p>
              <div
                style={{
                  fontFamily: 'monospace',
                  fontSize: 36,
                  fontWeight: 700,
                  letterSpacing: '0.2em',
                  textAlign: 'center',
                  padding: '18px',
                  background: 'oklch(96% 0.005 240)',
                  borderRadius: 10,
                  marginBottom: 14,
                }}
              >
                {qrCode}
              </div>
              <button type="button" onClick={handleRefreshQr} style={primaryBtnStyle}>
                Refresh QR Seed
              </button>
            </div>

            <form onSubmit={handleAddStore} style={cardStyle}>
              <h3 style={{ margin: '0 0 12px', fontSize: 17 }}>Add New Shop / Store</h3>
              <div style={{ display: 'grid', gap: 12 }}>
                <input
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="Shop name (e.g. New Town Kirana Hub)"
                  style={inputStyle}
                  required
                />
                <input
                  value={storeAddress}
                  onChange={(e) => setStoreAddress(e.target.value)}
                  placeholder="Full street address"
                  style={inputStyle}
                />
                <button type="submit" style={primaryBtnStyle}>
                  Register Store
                </button>
              </div>
            </form>
          </div>
        )}

        {section === 'roster' && (
          <div style={cardStyle}>
            <h3 style={{ margin: '0 0 14px', fontSize: 17 }}>
              Published Job Posts ({shifts.length})
            </h3>
            {shifts.map((sh) => (
              <div
                key={sh.id}
                style={{
                  ...rowBetweenStyle,
                  padding: '12px 0',
                  borderTop: '1px solid oklch(90% 0.006 240)',
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>{sh.title}</div>
                  <div style={{ fontSize: 12, color: 'oklch(48% 0.01 240)' }}>
                    Filled: {sh.slotsFilled} / {sh.slotsTotal} workers
                  </div>
                </div>
                <span
                  style={{
                    padding: '4px 10px',
                    borderRadius: 999,
                    background: 'oklch(94% 0.04 155)',
                    color: 'oklch(38% 0.14 155)',
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  {sh.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

const shellStyle: React.CSSProperties = {
  display: 'flex',
  minHeight: '100vh',
  background: 'oklch(98.5% 0.004 240)',
};

const sidebarStyle: React.CSSProperties = {
  width: 240,
  padding: '28px 20px',
  background: 'oklch(100% 0 0)',
  borderRight: '1px solid oklch(90% 0.006 240)',
  display: 'flex',
  flexDirection: 'column',
};

const cardStyle: React.CSSProperties = {
  background: 'oklch(100% 0 0)',
  border: '1px solid oklch(90% 0.006 240)',
  borderRadius: 12,
  padding: 22,
};

const fieldLabelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 12,
  fontWeight: 600,
  color: 'oklch(42% 0.01 240)',
  marginBottom: 6,
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '9px 12px',
  borderRadius: 8,
  border: '1px solid oklch(86% 0.008 240)',
  fontSize: 14,
  background: 'oklch(100% 0 0)',
};

const primaryBtnStyle: React.CSSProperties = {
  width: '100%',
  padding: '11px 16px',
  borderRadius: 8,
  border: 'none',
  background: 'oklch(54% 0.18 155)',
  color: 'oklch(99% 0.002 155)',
  fontWeight: 600,
  fontSize: 14,
  cursor: 'pointer',
};

const rowBetweenStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
};
