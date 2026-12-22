import { createReadStream, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import fastifyCompress from '@fastify/compress';
import fastifyRateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyInstance } from 'fastify';
import { OrderRepository } from './db/repository.js';
import { initializeSchema } from './db/schema.js';
import { seedInitialOrder } from './db/seed.js';
import { registerOrderRoutes } from './routes/orders.js';

export interface BuildAppOptions {
  dbPath: string;
  orderJsonPath: string;
  invoicePdfPath: string;
  staticDistDir?: string;
  logger?: boolean;
  commentRateLimitMax?: number;
}

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  "frame-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'self'",
].join('; ');

export async function buildApp(options: BuildAppOptions): Promise<FastifyInstance> {
  const startedAtMs = Date.now();

  if (options.dbPath !== ':memory:') {
    mkdirSync(dirname(resolve(options.dbPath)), { recursive: true });
  }

  const db = new DatabaseSync(options.dbPath);
  initializeSchema(db);
  seedInitialOrder(db, {
    orderJsonPath: options.orderJsonPath,
    invoicePdfPath: options.invoicePdfPath,
  });

  const repo = new OrderRepository(db);

  const app = Fastify({
    logger: options.logger ?? true,
    trustProxy: true,
  });

  await app.register(fastifyCompress, {
    global: true,
    threshold: 1024,
    encodings: ['br', 'gzip', 'deflate'],
  });

  await app.register(fastifyRateLimit, {
    global: false,
    errorResponseBuilder: (_request, context) => ({
      statusCode: 429,
      error: 'RATE_LIMITED',
      message: `Слишком много запросов. Повторите через ${Math.ceil(context.ttl / 1000)} сек.`,
    }),
  });

  app.addHook('onSend', async (_request, reply, payload) => {
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('X-Frame-Options', 'SAMEORIGIN');
    reply.header('Referrer-Policy', 'strict-origin-when-cross-origin');
    reply.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    reply.header('Content-Security-Policy', CONTENT_SECURITY_POLICY);
    return payload;
  });

  app.addHook('onClose', async () => {
    db.close();
  });

  await registerOrderRoutes(app, {
    repo,
    invoicePdfPath: resolve(options.invoicePdfPath),
    startedAtMs,
    commentRateLimitMax: options.commentRateLimitMax ?? 12,
  });

  if (options.staticDistDir && existsSync(resolve(options.staticDistDir))) {
    const distRoot = resolve(options.staticDistDir);
    await app.register(fastifyStatic, {
      root: distRoot,
      prefix: '/',
      wildcard: false,
      setHeaders: (res, filePath) => {
        if (filePath.includes('assets')) {
          res.header('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    });

    app.setNotFoundHandler(async (request, reply) => {
      if (request.url.startsWith('/api/')) {
        return reply.code(404).send({
          error: 'ROUTE_NOT_FOUND',
          message: `Маршрут ${request.url} не найден`,
        });
      }
      reply.header('Cache-Control', 'no-cache');
      return reply.sendFile('index.html');
    });
  } else {
    const resolvedPdf = resolve(options.invoicePdfPath);
    app.get('/materials/invoice-demo.pdf', async (_request, reply) => {
      if (!existsSync(resolvedPdf)) {
        return reply.code(404).send({ error: 'NOT_FOUND' });
      }
      reply
        .header('Content-Type', 'application/pdf')
        .header('Content-Disposition', 'inline; filename="invoice-demo.pdf"');
      return reply.send(createReadStream(resolvedPdf));
    });
  }

  return app;
}
