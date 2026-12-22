import type { DatabaseSync, SQLOutputValue } from 'node:sqlite';
import { DEFAULT_SCENARIO_ID } from '../../shared/statuses.js';
import type {
  EventKind,
  OrderActivityEvent,
  OrderItem,
  OrderViewModel,
  PaymentStatusId,
  ProcessingStatusId,
  ScenarioId,
} from '../../shared/types.js';
import {
  projectOrderView,
  type PersistedOrderAggregate,
} from '../domain/orderProjection.js';

type SqlRecord = Record<string, SQLOutputValue>;

const MAX_TIMELINE_EVENTS = 60;

const mskTimeFormatter = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Moscow',
  hour: '2-digit',
  minute: '2-digit',
});

function formatLiveMskLabel(date: Date): string {
  return `Сегодня, ${mskTimeFormatter.format(date)} МСК`;
}

function parseProcessingStatus(raw: string): ProcessingStatusId {
  switch (raw) {
    case 'received':
    case 'sourcing':
    case 'partially_quoted':
    case 'quoted':
    case 'fulfillment':
    case 'completed':
      return raw;
    default:
      return 'partially_quoted';
  }
}

function parsePaymentStatus(raw: string): PaymentStatusId {
  switch (raw) {
    case 'not_issued':
    case 'unpaid':
    case 'paid':
      return raw;
    default:
      return 'unpaid';
  }
}

function parseEventKind(raw: string): EventKind {
  if (raw === 'buyer_message' || raw === 'audit') return raw;
  return 'system';
}

function mapItemRow(row: SqlRecord): OrderItem {
  return {
    id: Number(row.line_no),
    clientName: String(row.client_name),
    supplierName: row.supplier_name === null ? null : String(row.supplier_name),
    supplierSku: row.supplier_sku === null ? null : String(row.supplier_sku),
    quantity: Number(row.quantity),
    unit: String(row.unit),
    unitPriceKopecks: row.unit_price_kopecks === null ? null : Number(row.unit_price_kopecks),
    lineTotalKopecks: row.line_total_kopecks === null ? null : Number(row.line_total_kopecks),
    shippingEta: row.shipping_eta === null ? null : String(row.shipping_eta),
    status: row.status === 'matched' ? 'matched' : 'pending',
  };
}

function mapEventRow(row: SqlRecord): OrderActivityEvent {
  const toneValue = String(row.tone);
  const tone: OrderActivityEvent['tone'] =
    toneValue === 'info' || toneValue === 'warning' || toneValue === 'success'
      ? toneValue
      : 'neutral';

  return {
    id: `db-${String(row.id)}`,
    timestamp: String(row.occurred_at_label),
    occurredAtIso: row.occurred_at_iso === null || row.occurred_at_iso === undefined
      ? null
      : String(row.occurred_at_iso),
    actor: String(row.actor),
    title: String(row.title),
    detail: row.detail === null ? null : String(row.detail),
    tone,
    kind: parseEventKind(String(row.event_kind ?? 'system')),
  };
}

export class OrderRepository {
  private readonly lastDownloadByKey = new Map<string, number>();

  constructor(private readonly db: DatabaseSync) {}

  countOrders(): number {
    const row = this.db.prepare('SELECT COUNT(*) AS count FROM orders').get();
    return Number(row?.count ?? 0);
  }

  getInvoiceForOrder(
    orderNumber: string,
    invoiceNumber: string,
  ): { orderId: number; filename: string; invoiceNumber: string } | null {
    const row = this.db
      .prepare(
        `
        SELECT o.id AS order_id, i.filename, i.invoice_number
        FROM order_invoices i
        JOIN orders o ON o.id = i.order_id
        WHERE o.number = ? AND i.invoice_number = ?
      `,
      )
      .get(orderNumber, invoiceNumber);

    if (!row) return null;
    return {
      orderId: Number(row.order_id),
      filename: String(row.filename),
      invoiceNumber: String(row.invoice_number),
    };
  }

  recordInvoiceDownload(orderId: number, invoiceNumber: string): void {
    const dedupeKey = `${orderId}:${invoiceNumber}`;
    const nowMs = Date.now();
    const prevMs = this.lastDownloadByKey.get(dedupeKey);
    if (prevMs !== undefined && nowMs - prevMs < 2000) {
      return;
    }
    this.lastDownloadByKey.set(dedupeKey, nowMs);

    const now = new Date(nowMs);
    const label = formatLiveMskLabel(now);
    const iso = now.toISOString();

    this.db.exec('BEGIN');
    try {
      this.db
        .prepare(
          'UPDATE order_invoices SET download_count = download_count + 1 WHERE order_id = ? AND invoice_number = ?',
        )
        .run(orderId, invoiceNumber);

      this.db
        .prepare(
          `
          INSERT INTO order_events (
            order_id, event_kind, occurred_at_label, occurred_at_iso, actor, title, detail, tone
          ) VALUES (?, 'audit', ?, ?, ?, ?, ?, 'neutral')
        `,
        )
        .run(
          orderId,
          label,
          iso,
          'Кабинет покупателя',
          `Скачан PDF-счёт ${invoiceNumber}`,
          'Событие зафиксировано в журнале SQLite.',
        );

      this.pruneExcessInteractionEvents(orderId);
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  addBuyerComment(
    orderNumber: string,
    message: string,
    authorName?: string,
  ): OrderActivityEvent | null {
    const orderRow = this.db
      .prepare('SELECT id FROM orders WHERE number = ?')
      .get(orderNumber);

    if (!orderRow) return null;
    const orderId = Number(orderRow.id);

    const now = new Date();
    const timestamp = formatLiveMskLabel(now);
    const iso = now.toISOString();
    const trimmedAuthor = authorName?.trim();
    const actor = trimmedAuthor ? `Покупатель · ${trimmedAuthor}` : 'Покупатель';
    const title = 'Сообщение менеджеру';
    const cleanMessage = message.trim();

    this.db.exec('BEGIN');
    try {
      const result = this.db
        .prepare(
          `
          INSERT INTO order_events (
            order_id, event_kind, occurred_at_label, occurred_at_iso, actor, title, detail, tone
          ) VALUES (?, 'buyer_message', ?, ?, ?, ?, ?, 'info')
        `,
        )
        .run(orderId, timestamp, iso, actor, title, cleanMessage);

      this.pruneExcessInteractionEvents(orderId);
      this.db.exec('COMMIT');

      return {
        id: `db-${String(result.lastInsertRowid)}`,
        timestamp,
        occurredAtIso: iso,
        actor,
        title,
        detail: cleanMessage,
        tone: 'info',
        kind: 'buyer_message',
      };
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  private pruneExcessInteractionEvents(orderId: number): void {
    this.db
      .prepare(
        `
        DELETE FROM order_events
        WHERE order_id = ?
          AND event_kind != 'system'
          AND id NOT IN (
            SELECT id FROM order_events
            WHERE order_id = ? AND event_kind != 'system'
            ORDER BY id DESC
            LIMIT ?
          )
      `,
      )
      .run(orderId, orderId, MAX_TIMELINE_EVENTS);
  }

  findOrderAggregate(orderNumber: string): PersistedOrderAggregate | null {
    const orderRow = this.db
      .prepare('SELECT * FROM orders WHERE number = ?')
      .get(orderNumber);

    if (!orderRow) return null;
    const orderId = Number(orderRow.id);

    const itemRows = this.db
      .prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY line_no ASC')
      .all(orderId);

    const invoiceRow = this.db
      .prepare('SELECT * FROM order_invoices WHERE order_id = ? ORDER BY id DESC LIMIT 1')
      .get(orderId);

    if (!invoiceRow) return null;

    const eventRows = this.db
      .prepare('SELECT * FROM order_events WHERE order_id = ? ORDER BY id ASC')
      .all(orderId);

    return {
      number: String(orderRow.number),
      processingStatus: parseProcessingStatus(String(orderRow.processing_status)),
      paymentStatus: parsePaymentStatus(String(orderRow.payment_status)),
      currency: String(orderRow.currency),
      createdAtLabel: String(orderRow.created_at_label),
      updatedAtLabel: String(orderRow.updated_at_label),
      payer: {
        name: String(orderRow.payer_name),
        inn: String(orderRow.payer_inn),
        kpp: String(orderRow.payer_kpp),
        address: String(orderRow.payer_address),
        email: String(orderRow.payer_email),
        isFictional: Number(orderRow.payer_is_fictional) === 1,
        note: String(orderRow.payer_note),
      },
      supplier: {
        name: String(orderRow.supplier_name),
        note: String(orderRow.supplier_note),
      },
      invoice: {
        number: String(invoiceRow.invoice_number),
        filename: String(invoiceRow.filename),
        fileSizeBytes: Number(invoiceRow.file_size_bytes),
        isTraining: Number(invoiceRow.is_training) === 1,
        note: String(invoiceRow.note),
        downloadCount: Number(invoiceRow.download_count),
      },
      items: itemRows.map(mapItemRow),
      events: eventRows.map(mapEventRow),
    };
  }

  getOrderView(
    orderNumber: string,
    scenarioId: ScenarioId = DEFAULT_SCENARIO_ID,
  ): OrderViewModel | null {
    const aggregate = this.findOrderAggregate(orderNumber);
    if (!aggregate) return null;
    return projectOrderView(aggregate, scenarioId);
  }
}
