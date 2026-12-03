import { buildApp } from './app.js';
import { loadEnv } from './config/env.js';

export * from './app.js';
export * from './config/env.js';
export * from './lib/errors.js';
export * from './lib/response.js';

async function start(): Promise<void> {
  const env = loadEnv();
  const { app } = await buildApp({ env });

  const shutdown = async () => {
    await app.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  await app.listen({ port: env.PORT, host: '0.0.0.0' });
}

if (process.env.NODE_ENV !== 'test' && import.meta.url === `file://${process.argv[1]}`) {
  start().catch((err) => {
    console.error('Failed to start @rozora/api:', err);
    process.exit(1);
  });
}
