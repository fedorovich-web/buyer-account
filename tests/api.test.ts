import { resolve } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../server/app.js';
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

  it('serves GET /api/v1/health with active SQLite status', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/health' });
    expect(res.statusCode).toBe(200);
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

    // Every matched item must satisfy integer math: quantity * unitPrice === lineTotal
    for (const item of order.items) {
      if (item.status === 'matched') {
        expect(item.unitPriceKopecks).not.toBeNull();
        expect(item.lineTotalKopecks).not.toBeNull();
        expect(item.quantity * item.unitPriceKopecks!).toBe(item.lineTotalKopecks);
      } else {
        expect(item.id).toBe(10);
        expect(item.unitPriceKopecks).toBeNull();
        expect(item.lineTotalKopecks).toBeNull();
      }
    }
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

  it('streams invoice PDF and persists download audit event in SQLite', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/orders/853933/invoices/DEMO-853933/download',
    });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['content-disposition']).toContain('attachment');
    expect(res.headers['content-disposition']).toContain('invoice-demo.pdf');
    expect(res.rawPayload.subarray(0, 5).toString('utf-8')).toBe('%PDF-');

    // Immediate second download within 2s is deduplicated in audit log
    await app.inject({
      method: 'GET',
      url: '/api/v1/orders/853933/invoices/DEMO-853933/download',
    });

    // Verify SQLite persisted download count === 1 + timeline audit entry
    const after = await app.inject({ method: 'GET', url: '/api/v1/orders/853933' });
    const order = after.json<OrderViewModel>();
    expect(order.meta.invoiceDownloadCount).toBe(1);
    expect(order.timeline[0]?.title).toContain('DEMO-853933');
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
    const createdBody = created.json<{ event: { kind: string; detail: string } }>();
    expect(createdBody.event.kind).toBe('buyer_message');
    expect(createdBody.event.detail).toBe('Можно аналог Sinikon для позиции №10?');

    const after = await app.inject({ method: 'GET', url: '/api/v1/orders/853933' });
    const order = after.json<OrderViewModel>();
    expect(order.timeline[0]?.detail).toBe('Можно аналог Sinikon для позиции №10?');
    expect(order.timeline[0]?.kind).toBe('buyer_message');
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
