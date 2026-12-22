import { resolve } from 'node:path';
import { buildApp } from './app.js';

const PORT = Number(process.env.PORT ?? 3001);
const HOST = process.env.HOST ?? '0.0.0.0';
const ROOT_DIR = process.cwd();

const DB_PATH = process.env.DB_PATH ?? resolve(ROOT_DIR, 'data', 'buyer-account.sqlite');
const ORDER_JSON_PATH = resolve(ROOT_DIR, 'order.json');
const INVOICE_PDF_PATH = resolve(ROOT_DIR, 'public', 'materials', 'invoice-demo.pdf');
const STATIC_DIST_DIR =
  process.env.SERVE_STATIC === 'false' ? undefined : resolve(ROOT_DIR, 'dist');

async function start(): Promise<void> {
  const app = await buildApp({
    dbPath: DB_PATH,
    orderJsonPath: ORDER_JSON_PATH,
    invoicePdfPath: INVOICE_PDF_PATH,
    staticDistDir: STATIC_DIST_DIR,
    logger: true,
  });

  const shutdown = async (signal: string) => {
    app.log.info(`Received ${signal}, shutting down gracefully...`);
    await app.close();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await app.listen({ port: PORT, host: HOST });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
