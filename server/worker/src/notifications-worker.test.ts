import assert from 'node:assert/strict';
import { NotificationDispatcher } from './notifications-worker.js';

async function run(): Promise<void> {
  let failPush = true;
  const dispatcher = new NotificationDispatcher({
    PUSH: {
      send: async () => {
        if (failPush) throw new Error('FCM timeout');
      },
    },
    WHATSAPP: { send: async () => undefined },
    SOCKET: { send: async () => undefined },
  });

  const retryRes = await dispatcher.dispatch({
    id: 'n1',
    userId: 'u1',
    channel: 'PUSH',
    title: 'Test',
    body: 'Body',
    attempts: 0,
    maxAttempts: 3,
  });
  assert.equal(retryRes.status, 'RETRY_SCHEDULED');
  assert.equal(retryRes.nextDelayMs, 2000);

  const dlqRes = await dispatcher.dispatch({
    id: 'n1',
    userId: 'u1',
    channel: 'PUSH',
    title: 'Test',
    body: 'Body',
    attempts: 2,
    maxAttempts: 3,
  });
  assert.equal(dlqRes.status, 'DEAD_LETTER');

  failPush = false;
  const okRes = await dispatcher.dispatch({
    id: 'n1',
    userId: 'u1',
    channel: 'PUSH',
    title: 'Test',
    body: 'Body',
    attempts: 0,
    maxAttempts: 3,
  });
  assert.equal(okRes.status, 'DELIVERED');
}

void run();
