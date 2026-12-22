import { createReadStream, existsSync } from 'node:fs';
import type { FastifyInstance } from 'fastify';
import { buildSpecificationCsv } from '../../shared/money.js';
import { DEFAULT_SCENARIO_ID, isValidScenarioId } from '../../shared/statuses.js';
import type { HealthResponse } from '../../shared/types.js';
import type { OrderRepository } from '../db/repository.js';

interface OrderRoutesDeps {
  repo: OrderRepository;
  invoicePdfPath: string;
  startedAtMs: number;
  commentRateLimitMax: number;
}

export async function registerOrderRoutes(
  app: FastifyInstance,
  deps: OrderRoutesDeps,
): Promise<void> {
  const { repo, invoicePdfPath, startedAtMs, commentRateLimitMax } = deps;

  app.get('/api/v1/health', async (): Promise<HealthResponse> => ({
    status: 'ok',
    database: 'sqlite',
    ordersCount: repo.countOrders(),
    uptimeSeconds: Math.floor((Date.now() - startedAtMs) / 1000),
  }));

  app.get<{
    Params: { number: string };
    Querystring: { state?: string };
  }>('/api/v1/orders/:number', async (request, reply) => {
    const rawState = request.query.state;
    if (rawState !== undefined && !isValidScenarioId(rawState)) {
      return reply.code(400).send({
        error: 'INVALID_SCENARIO',
        message: `Неизвестное состояние заявки: "${rawState}"`,
      });
    }

    const scenarioId = rawState ?? DEFAULT_SCENARIO_ID;
    const order = repo.getOrderView(request.params.number, scenarioId);

    if (!order) {
      return reply.code(404).send({
        error: 'ORDER_NOT_FOUND',
        message: `Заявка №${request.params.number} не найдена`,
      });
    }

    reply.header('Cache-Control', 'no-store');
    return order;
  });

  app.get<{
    Params: { number: string; invoiceNumber: string };
    Querystring: { disposition?: string };
  }>('/api/v1/orders/:number/invoices/:invoiceNumber/download', async (request, reply) => {
    const invoice = repo.getInvoiceForOrder(
      request.params.number,
      request.params.invoiceNumber,
    );

    if (!invoice) {
      return reply.code(404).send({
        error: 'INVOICE_NOT_FOUND',
        message: `Счёт ${request.params.invoiceNumber} по заявке №${request.params.number} не найден`,
      });
    }

    if (!existsSync(invoicePdfPath)) {
      return reply.code(500).send({
        error: 'INVOICE_FILE_MISSING',
        message: 'PDF-файл счёта недоступен на сервере',
      });
    }

    const isInline = request.query.disposition === 'inline';
    if (!isInline && request.method === 'GET' && !request.headers.range) {
      repo.recordInvoiceDownload(invoice.orderId, invoice.invoiceNumber);
    }

    const safeFilename = invoice.filename.replace(/[^a-zA-Z0-9._-]/g, '_');

    reply
      .header('Content-Type', 'application/pdf')
      .header(
        'Content-Disposition',
        `${isInline ? 'inline' : 'attachment'}; filename="${safeFilename}"`,
      )
      .header('Cache-Control', 'no-store');

    return reply.send(createReadStream(invoicePdfPath));
  });

  app.get<{
    Params: { number: string };
    Querystring: { state?: string };
  }>('/api/v1/orders/:number/specification.csv', async (request, reply) => {
    const rawState = request.query.state;
    const scenarioId = isValidScenarioId(rawState) ? rawState : DEFAULT_SCENARIO_ID;
    const order = repo.getOrderView(request.params.number, scenarioId);

    if (!order) {
      return reply.code(404).send({
        error: 'ORDER_NOT_FOUND',
        message: `Заявка №${request.params.number} не найдена`,
      });
    }

    const csv = buildSpecificationCsv(order.items);
    const safeOrderNumber = order.number.replace(/[^a-zA-Z0-9_-]/g, '_');

    reply
      .header('Content-Type', 'text/csv; charset=utf-8')
      .header(
        'Content-Disposition',
        `attachment; filename="specification-${safeOrderNumber}.csv"`,
      )
      .header('Cache-Control', 'no-store');

    return reply.send(csv);
  });

  app.post<{
    Params: { number: string };
    Body: { message?: unknown; authorName?: unknown };
  }>(
    '/api/v1/orders/:number/comments',
    {
      config: {
        rateLimit: {
          max: commentRateLimitMax,
          timeWindow: '1 minute',
        },
      },
      schema: {
        body: {
          type: 'object',
          required: ['message'],
          additionalProperties: false,
          properties: {
            message: { type: 'string', minLength: 2, maxLength: 500 },
            authorName: { type: 'string', maxLength: 80 },
          },
        },
      },
    },
    async (request, reply) => {
      const rawMessage = typeof request.body.message === 'string' ? request.body.message.trim() : '';
      const rawAuthor =
        typeof request.body.authorName === 'string' ? request.body.authorName.trim() : undefined;

      if (rawMessage.length < 2) {
        return reply.code(400).send({
          error: 'EMPTY_MESSAGE',
          message: 'Введите сообщение длиной не менее 2 символов',
        });
      }

      const event = repo.addBuyerComment(request.params.number, rawMessage, rawAuthor);
      if (!event) {
        return reply.code(404).send({
          error: 'ORDER_NOT_FOUND',
          message: `Заявка №${request.params.number} не найдена`,
        });
      }

      return reply.code(201).send({ event });
    },
  );
}
