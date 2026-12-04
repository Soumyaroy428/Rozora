import assert from 'node:assert/strict';
import { AdminApiClient, AdminConsoleStore } from './index.js';

async function run(): Promise<void> {
  const mockFetch: typeof fetch = async (input) => {
    const url = String(input);
    if (url.endsWith('/admin/kyc/pending')) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            items: [
              {
                userId: 'u1',
                phone: '+919900000003',
                kycStatus: 'PENDING',
                submittedAt: '2026-12-05T09:00:00Z',
              },
            ],
          },
        }),
        { status: 200 },
      );
    }
    if (url.includes('/kyc/u1/review')) {
      return new Response(
        JSON.stringify({ success: true, data: { user: { id: 'u1', kycStatus: 'VERIFIED' } } }),
        { status: 200 },
      );
    }
    if (url.endsWith('/admin/disputes')) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            disputes: [
              {
                id: 'd1',
                bookingId: 'b1',
                reason: 'Late',
                status: 'OPEN',
                createdAt: '2026-12-05T10:00:00Z',
              },
            ],
          },
        }),
        { status: 200 },
      );
    }
    if (url.includes('/admin/disputes/d1/resolve')) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            dispute: {
              id: 'd1',
              bookingId: 'b1',
              reason: 'Late',
              status: 'RESOLVED',
              createdAt: '2026-12-05T10:00:00Z',
            },
          },
        }),
        { status: 200 },
      );
    }
    return new Response(
      JSON.stringify({
        success: true,
        data: {
          logs: [
            {
              id: 'l1',
              actorId: 'a1',
              actorType: 'ADMIN_USER',
              action: 'DISPUTE_RESOLVED',
              targetId: 'd1',
              createdAt: '2026-12-05T10:05:00Z',
            },
          ],
        },
      }),
      { status: 200 },
    );
  };

  const client = new AdminApiClient('https://api.rozora.local', mockFetch);
  client.setAccessToken('admin-token');
  const consoleStore = new AdminConsoleStore(client);

  await consoleStore.loadQueues();
  assert.equal(consoleStore.getState().pendingKyc.length, 1);
  assert.equal(consoleStore.getState().disputes.length, 1);
  assert.equal(consoleStore.getState().auditLogs.length, 1);

  await consoleStore.approveKyc('u1');
  assert.equal(consoleStore.getState().pendingKyc.length, 0);

  const resolved = await consoleStore.resolveDispute('d1', 'RESOLVED', 0.2);
  assert.equal(resolved.status, 'RESOLVED');
}

void run();
