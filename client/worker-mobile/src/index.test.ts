import assert from 'node:assert/strict';
import {
  ApiClientError,
  RozoraApiClient,
  SessionStore,
  WORKER_ROUTES,
  workerMobileTheme,
} from './index.js';

async function run(): Promise<void> {
  assert.deepEqual(WORKER_ROUTES.auth, ['PhoneInput', 'OtpVerify']);
  assert.deepEqual(WORKER_ROUTES.main, ['Discover', 'Bookings', 'Attendance', 'Earnings']);
  assert.ok(workerMobileTheme.colors.light.accent.startsWith('oklch('));

  let capturedAuthHeader: string | null = null;
  const mockFetch: typeof fetch = async (_input, init) => {
    const headers = new Headers(init?.headers);
    capturedAuthHeader = headers.get('authorization');
    return new Response(
      JSON.stringify({
        success: true,
        data: { user: { id: 'u1', phone: '+919900000001', role: 'WORKER', kycStatus: 'VERIFIED' } },
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  };

  const client = new RozoraApiClient('https://api.rozora.local', mockFetch);
  const store = new SessionStore(client);

  assert.equal(store.getState().isAuthenticated, false);

  store.signIn({
    accessToken: 'tok-123',
    refreshToken: 'ref-456',
    user: { id: 'u1', phone: '+919900000001', role: 'WORKER', kycStatus: 'VERIFIED' },
  });
  assert.equal(store.getState().isAuthenticated, true);

  const me = await client.getMe();
  assert.equal(me.user.id, 'u1');
  assert.equal(capturedAuthHeader, 'Bearer tok-123');

  store.signOut();
  assert.equal(store.getState().isAuthenticated, false);

  const errorFetch: typeof fetch = async () =>
    new Response(
      JSON.stringify({ success: false, error: { code: 'UNAUTHORIZED', message: 'Expired' } }),
      { status: 401 },
    );
  const errClient = new RozoraApiClient('https://api.rozora.local', errorFetch);
  await assert.rejects(
    () => errClient.getMe(),
    (err: unknown) =>
      err instanceof ApiClientError && err.statusCode === 401 && err.code === 'UNAUTHORIZED',
  );
}

void run();
