import { resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../server/app.js';
import { initializeSchema } from '../server/db/schema.js';
import { SCENARIOS } from '../shared/statuses.js';
import type { HealthResponse, OrderViewModel } from '../shared/types.js';

const ROOT = process.cwd();

describe('Fastify + SQLite Buyer Account API', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp({
      dbPath: ':memory:',
      orderJsonPath: resolve(ROOT, 'order.json'),
      invoicePdfPath: resolve(ROOT, 'public', 'materials', 'invoice-demo.pdf'),
      logger: false,
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves GET /api/v1/health with active SQLite status and strict CSP headers', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/health' });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['x-content-type-options']).toBe('nosniff');

    const body = res.json<HealthResponse>();
    expect(body.status).toBe('ok');
    expect(body.database).toBe('sqlite');
    expect(body.ordersCount).toBe(1);
  });

  it('returns exact textbook order 853933 from SQLite by default (9 matched, 131 786 ₽, 1 pending)', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/orders/853933' });
    expect(res.statusCode).toBe(200);

    const order = res.json<OrderViewModel>();
    expect(order.number).toBe('853933');
    expect(order.meta.dataSource).toBe('sqlite');
    expect(order.totalCount).toBe(10);
    expect(order.matchedCount).toBe(9);
    expect(order.pendingCount).toBe(1);
    expect(order.matchedTotalKopecks).toBe(13178600);
    expect(order.isTotalPreliminary).toBe(true);
    expect(order.processingStatus).toBe('partially_quoted');
    expect(order.paymentStatus).toBe('unpaid');
    expect(order.invoice.isAvailable).toBe(true);
    expect(order.shippingGroups).toHaveLength(2);
    expect(order.shippingGroups[0]?.itemCount).toBe(7);
    expect(order.shippingGroups[1]?.itemCount).toBe(2);

    for (const item of order.items) {
      if (item.status === 'matched') {
        expect(item.unitPriceKopecks).not.toBeNull();
        expect(item.lineTotalKopecks).not.toBeNull();
        expect(item.quantity * (item.unitPriceKopecks ?? 0)).toBe(item.lineTotalKopecks);
      } else {
        expect(item.id).toBe(10);
        expect(item.unitPriceKopecks).toBeNull();
        expect(item.lineTotalKopecks).toBeNull();
      }
    }
  });

  it('compresses large JSON responses when Accept-Encoding: gzip is sent', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/orders/853933',
      headers: { 'accept-encoding': 'gzip' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-encoding']).toBe('gzip');
  });

  it('supports all 6 lifecycle scenarios with consistent counts and shipping waves', async () => {
    for (const scenario of SCENARIOS) {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/orders/853933?state=${scenario.id}`,
      });
      expect(res.statusCode).toBe(200);
      const order = res.json<OrderViewModel>();
      expect(order.matchedCount + order.pendingCount).toBe(order.totalCount);

      if (scenario.id === 'paid_fulfillment') {
        expect(order.shippingGroups).toHaveLength(2);
        expect(order.shippingGroups[0]?.itemCount).toBe(7);
        expect(order.shippingGroups[1]?.itemCount).toBe(3);
      }
    }
  });

  it('rejects invalid scenario with 400 and unknown order with 404', async () => {
    const badState = await app.inject({
      method: 'GET',
      url: '/api/v1/orders/853933?state=nonexistent',
    });
    expect(badState.statusCode).toBe(400);

    const missingOrder = await app.inject({
      method: 'GET',
      url: '/api/v1/orders/999999',
    });
    expect(missingOrder.statusCode).toBe(404);
  });

  it('streams invoice PDF and persists deduplicated audit event with ISO timestamp in SQLite', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/orders/853933/invoices/DEMO-853933/download',
    });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['content-disposition']).toContain('attachment');
    expect(res.headers['content-disposition']).toContain('invoice-demo.pdf');
    expect(res.rawPayload.subarray(0, 5).toString('utf-8')).toBe('%PDF-');

    // Immediate duplicate download within 2s is deduplicated
    await app.inject({
      method: 'GET',
      url: '/api/v1/orders/853933/invoices/DEMO-853933/download',
    });

    const after = await app.inject({ method: 'GET', url: '/api/v1/orders/853933' });
    const order = after.json<OrderViewModel>();
    expect(order.meta.invoiceDownloadCount).toBe(1);
    expect(order.timeline[0]?.title).toContain('DEMO-853933');
    expect(order.timeline[0]?.kind).toBe('audit');
    expect(order.timeline[0]?.occurredAtIso).toBeTruthy();
  });

  it('persists buyer comments via POST /api/v1/orders/853933/comments and validates input', async () => {
    const invalid = await app.inject({
      method: 'POST',
      url: '/api/v1/orders/853933/comments',
      payload: { message: '   ' },
    });
    expect(invalid.statusCode).toBe(400);

    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/orders/853933/comments',
      payload: { message: 'Можно аналог Sinikon для позиции №10?' },
    });
    expect(created.statusCode).toBe(201);
    const createdBody = created.json<{ event: { kind: string; detail: string; occurredAtIso: string } }>();
    expect(createdBody.event.kind).toBe('buyer_message');
    expect(createdBody.event.detail).toBe('Можно аналог Sinikon для позиции №10?');
    expect(createdBody.event.occurredAtIso).toMatch(/^\d{4}-\d{2}-\d{2}T/);

    const after = await app.inject({ method: 'GET', url: '/api/v1/orders/853933' });
    const order = after.json<OrderViewModel>();
    expect(order.timeline[0]?.detail).toBe('Можно аналог Sinikon для позиции №10?');
    expect(order.timeline[0]?.kind).toBe('buyer_message');
  });

  it('enforces rate limiting on POST /api/v1/orders/:number/comments', async () => {
    const limitedApp = await buildApp({
      dbPath: ':memory:',
      orderJsonPath: resolve(ROOT, 'order.json'),
      invoicePdfPath: resolve(ROOT, 'public', 'materials', 'invoice-demo.pdf'),
      logger: false,
      commentRateLimitMax: 2,
    });
    try {
      const r1 = await limitedApp.inject({
        method: 'POST',
        url: '/api/v1/orders/853933/comments',
        payload: { message: 'Первое сообщение' },
      });
      const r2 = await limitedApp.inject({
        method: 'POST',
        url: '/api/v1/orders/853933/comments',
        payload: { message: 'Второе сообщение' },
      });
      const r3 = await limitedApp.inject({
        method: 'POST',
        url: '/api/v1/orders/853933/comments',
        payload: { message: 'Третье сообщение сверх лимита' },
      });
      expect(r1.statusCode).toBe(201);
      expect(r2.statusCode).toBe(201);
      expect(r3.statusCode).toBe(429);
    } finally {
      await limitedApp.close();
    }
  });

  it('migrates legacy v1 order_events SQLite table non-destructively to v2', () => {
    const db = new DatabaseSync(':memory:');
    try {
      db.exec(`
        CREATE TABLE orders (id INTEGER PRIMARY KEY AUTOINCREMENT, number TEXT NOT NULL UNIQUE);
        INSERT INTO orders (number) VALUES ('853933');
        CREATE TABLE order_events (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          order_id INTEGER NOT NULL,
          occurred_at_label TEXT NOT NULL,
          actor TEXT NOT NULL,
          title TEXT NOT NULL,
          detail TEXT,
          tone TEXT NOT NULL
        );
        INSERT INTO order_events (order_id, occurred_at_label, actor, title, detail, tone)
        VALUES
          (1, '19 дек, 09:40', 'Учётная система', 'Принята', null, 'neutral'),
          (1, 'Сегодня, 10:00', 'Покупатель', 'Вопрос', 'Текст', 'info'),
          (1, 'Сегодня, 10:05', 'Кабинет покупателя', 'Скачан счёт', null, 'neutral');
      `);

      initializeSchema(db);

      const rows = db
        .prepare('SELECT actor, event_kind FROM order_events ORDER BY id ASC')
        .all();
      expect(rows.map((r) => r.event_kind)).toEqual(['system', 'buyer_message', 'audit']);
    } finally {
      db.close();
    }
  });

  it('exports specification CSV with UTF-8 BOM and all 10 positions', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/orders/853933/specification.csv',
    });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.body.startsWith('\uFEFF')).toBe(true);
    expect(res.body.trim().split('\r\n')).toHaveLength(11);
  });

  it('boots cleanly with staticDistDir enabled and serves SPA without route collisions', async () => {
    const staticApp = await buildApp({
      dbPath: ':memory:',
      orderJsonPath: resolve(ROOT, 'order.json'),
      invoicePdfPath: resolve(ROOT, 'public', 'materials', 'invoice-demo.pdf'),
      staticDistDir: resolve(ROOT, 'dist'),
      logger: false,
    });
    try {
      const indexRes = await staticApp.inject({ method: 'GET', url: '/' });
      expect(indexRes.statusCode).toBe(200);
      expect(indexRes.headers['content-type']).toContain('text/html');

      const pdfRes = await staticApp.inject({
        method: 'GET',
        url: '/materials/invoice-demo.pdf',
      });
      expect(pdfRes.statusCode).toBe(200);
      expect(pdfRes.headers['content-type']).toContain('application/pdf');
    } finally {
      await staticApp.close();
    }
  });
});
