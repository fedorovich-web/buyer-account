import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';

interface RawOrderSeed {
  number: string;
  paymentStatus: string;
  currency: string;
  totalKopecks: number;
  payer: {
    name: string;
    inn: string;
    kpp: string;
    address: string;
    email: string;
    isFictional: boolean;
    note: string;
  };
  invoice: {
    number: string;
    filename: string;
    isTraining: boolean;
    note: string;
  };
  items: Array<{
    id: number;
    clientName: string;
    supplierName: string | null;
    supplierSku: string | null;
    quantity: number;
    unit: string;
    unitPriceKopecks: number | null;
    lineTotalKopecks: number | null;
    shippingEta: string | null;
    status: 'matched' | 'pending';
  }>;
  processingNote: string;
}

export function seedInitialOrder(
  db: DatabaseSync,
  options: { orderJsonPath: string; invoicePdfPath: string },
): void {
  const raw = JSON.parse(readFileSync(resolve(options.orderJsonPath), 'utf-8')) as RawOrderSeed;

  const existing = db
    .prepare('SELECT id FROM orders WHERE number = ?')
    .get(raw.number) as { id: number } | undefined;

  if (existing) {
    return;
  }

  const pdfSizeBytes = statSync(resolve(options.invoicePdfPath)).size;

  db.exec('BEGIN');
  try {
    const insertOrder = db.prepare(`
      INSERT INTO orders (
        number, processing_status, payment_status, currency,
        payer_name, payer_inn, payer_kpp, payer_address, payer_email,
        payer_is_fictional, payer_note,
        supplier_name, supplier_note, processing_note,
        created_at_label, updated_at_label
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const orderResult = insertOrder.run(
      raw.number,
      'partially_quoted',
      raw.paymentStatus,
      raw.currency,
      raw.payer.name,
      raw.payer.inn,
      raw.payer.kpp,
      raw.payer.address,
      raw.payer.email,
      raw.payer.isFictional ? 1 : 0,
      raw.payer.note,
      'ООО Учебный поставщик',
      'Вымышленная организация (учебные данные)',
      raw.processingNote,
      '19 декабря 2026',
      '19 дек, 14:35',
    );

    const orderId = Number(orderResult.lastInsertRowid);

    const insertItem = db.prepare(`
      INSERT INTO order_items (
        order_id, line_no, client_name, supplier_name, supplier_sku,
        quantity, unit, unit_price_kopecks, line_total_kopecks, shipping_eta, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    let computedSumKopecks = 0;

    for (const item of raw.items) {
      if (item.status === 'matched') {
        if (item.unitPriceKopecks === null || item.lineTotalKopecks === null) {
          throw new Error(`Seed invariant failed: matched item #${item.id} is missing price`);
        }
        if (item.quantity * item.unitPriceKopecks !== item.lineTotalKopecks) {
          throw new Error(
            `Seed invariant failed: item #${item.id} total mismatch (${item.quantity} * ${item.unitPriceKopecks} !== ${item.lineTotalKopecks})`,
          );
        }
        computedSumKopecks += item.lineTotalKopecks;
      }

      insertItem.run(
        orderId,
        item.id,
        item.clientName,
        item.supplierName,
        item.supplierSku,
        item.quantity,
        item.unit,
        item.unitPriceKopecks,
        item.lineTotalKopecks,
        item.shippingEta,
        item.status,
      );
    }

    if (computedSumKopecks !== raw.totalKopecks) {
      throw new Error(
        `Seed invariant failed: matched sum ${computedSumKopecks} !== order totalKopecks ${raw.totalKopecks}`,
      );
    }

    db.prepare(`
      INSERT INTO order_invoices (
        order_id, invoice_number, filename, file_size_bytes, is_training, note
      ) VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      orderId,
      raw.invoice.number,
      raw.invoice.filename,
      pdfSizeBytes,
      raw.invoice.isTraining ? 1 : 0,
      raw.invoice.note,
    );

    const insertEvent = db.prepare(`
      INSERT INTO order_events (
        order_id, event_kind, occurred_at_label, occurred_at_iso, actor, title, detail, tone
      ) VALUES (?, 'system', ?, ?, ?, ?, ?, ?)
    `);

    const seedEvents = [
      [
        '19 дек, 09:40',
        '2026-12-19T09:40:00+03:00',
        'Учётная система',
        `Заявка №${raw.number} принята в обработку`,
        `Получено ${raw.items.length} позиций от ${raw.payer.name}.`,
        'neutral',
      ],
      [
        '19 дек, 10:15',
        '2026-12-19T10:15:00+03:00',
        'Менеджер подбора',
        'Начат подбор товаров у поставщиков',
        'Запрошены остатки и актуальные цены по номенклатуре НПВХ/ПВХ.',
        'info',
      ],
      [
        '19 дек, 14:20',
        '2026-12-19T14:20:00+03:00',
        'Менеджер подбора',
        'Подобрано 9 из 10 позиций',
        'Позиция №10 (Тройник DN160/110 45°, 4 шт.) ожидает подтверждения цены и наличия.',
        'warning',
      ],
      [
        '19 дек, 14:35',
        '2026-12-19T14:35:00+03:00',
        'Биллинг · Счёт',
        `Сформирован предварительный счёт ${raw.invoice.number}`,
        'Включены 9 оценённых позиций на сумму 131 786 ₽. Доступен для скачивания в PDF.',
        'info',
      ],
    ] as const;

    for (const [label, iso, actor, title, detail, tone] of seedEvents) {
      insertEvent.run(orderId, label, iso, actor, title, detail, tone);
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
