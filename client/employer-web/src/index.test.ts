import assert from 'node:assert/strict';
import { EmployerApiClient, EmployerPortalStore } from './index.js';

async function run(): Promise<void> {
  const mockFetch: typeof fetch = async (input) => {
    const url = String(input);
    if (url.endsWith('/employer/stores')) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            stores: [
              {
                id: 'st1',
                name: 'Sector V Store',
                hubSlug: 'kolkata-sector-v',
                addressLine: 'Salt Lake',
                geofenceRadiusM: 100,
              },
            ],
          },
        }),
        { status: 200 },
      );
    }
    if (url.endsWith('/employer/wallet')) {
      return new Response(
        JSON.stringify({ success: true, data: { availablePaise: 500000, escrowPaise: 47080 } }),
        { status: 200 },
      );
    }
    if (url.includes('/qr-seed')) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            storeId: 'st1',
            totpCode: '123456',
            stepSeconds: 30,
            expiresAt: '2026-12-05T10:00:30Z',
          },
        }),
        { status: 200 },
      );
    }
    return new Response(
      JSON.stringify({
        success: true,
        data: {
          shift: {
            id: 'sh1',
            storeId: 'st1',
            title: 'Evening Picker',
            status: 'OPEN',
            slotsTotal: 2,
            slotsFilled: 0,
          },
        },
      }),
      { status: 201 },
    );
  };

  const client = new EmployerApiClient('https://api.rozora.local', mockFetch);
  client.setAccessToken('emp-token');
  const portal = new EmployerPortalStore(client);

  await portal.loadDashboard();
  assert.equal(portal.getState().stores.length, 1);
  assert.equal(portal.getState().wallet?.availablePaise, 500000);

  const qr = await portal.refreshQrSeed('st1');
  assert.equal(qr.totpCode, '123456');

  const shift = await portal.publishShift({
    storeId: 'st1',
    title: 'Evening Picker',
    hourlyWagePaise: 10000,
    slotsTotal: 2,
    startAt: '2026-12-05T14:00:00Z',
    endAt: '2026-12-05T18:00:00Z',
  });
  assert.equal(shift.id, 'sh1');
}

void run();
