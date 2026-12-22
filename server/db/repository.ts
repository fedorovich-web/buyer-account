import type { DatabaseSync, SQLOutputValue } from 'node:sqlite';
import {
  computeMatchedTotalKopecks,
  groupItemsByShippingEta,
} from '../../shared/money.js';
import { DEFAULT_SCENARIO_ID, SCENARIOS } from '../../shared/statuses.js';
import type {
  BuyerGuidance,
  OrderActivityEvent,
  OrderItem,
  OrderViewModel,
  PaymentStatusId,
  ProcessingStatusId,
  ScenarioId,
} from '../../shared/types.js';

interface OrderRow {
  id: number;
  number: string;
  processing_status: ProcessingStatusId;
  payment_status: PaymentStatusId;
  currency: string;
  payer_name: string;
  payer_inn: string;
  payer_kpp: string;
  payer_address: string;
  payer_email: string;
  payer_is_fictional: number;
  payer_note: string;
  supplier_name: string;
  supplier_note: string;
  created_at_label: string;
  updated_at_label: string;
}

type SqlRecord = Record<string, SQLOutputValue>;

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
  const actor = String(row.actor);

  return {
    id: `db-${String(row.id)}`,
    timestamp: String(row.occurred_at_label),
    actor,
    title: String(row.title),
    detail: row.detail === null ? null : String(row.detail),
    tone,
    kind: actor.startsWith('Покупатель') ? 'buyer_message' : 'system',
  };
}

interface InvoiceRow {
  invoice_number: string;
  filename: string;
  file_size_bytes: number;
  is_training: number;
  note: string;
  download_count: number;
}

const SIMULATED_ITEM_10 = {
  supplierName: 'Тройник ПВХ для наружной канализации DN160/110, 45°',
  supplierSku: 'DEMO-010',
  unitPriceKopecks: 168000,
  lineTotalKopecks: 672000,
  shippingEta: '5-7 рабочих дней после оплаты',
};

const GUIDANCE_BY_SCENARIO: Record<ScenarioId, BuyerGuidance> = {
  received: {
    headline: 'Заявка получена и поставлена в работу',
    whatIsHappening:
      'Мы загрузили 10 позиций вашей заявки в учётную систему. Менеджер приступает к подбору аналогов у поставщиков.',
    actionRequired: false,
    actionBadge: 'Действий не требуется',
    actionInstruction: 'Сейчас от вас ничего не нужно — дождитесь первых результатов подбора.',
    whatHappensNext:
      'По мере оценки позиций здесь появятся цены, артикулы поставщиков, сроки отгрузки и PDF-счёт.',
  },
  sourcing: {
    headline: 'Подбираем товары и уточняем наличие у поставщиков',
    whatIsHappening:
      'Подобрано 5 из 10 позиций. По остальным 5 позициям менеджер ждёт подтверждение цен и сроков отгрузки.',
    actionRequired: false,
    actionBadge: 'Действий не требуется',
    actionInstruction: 'Оплачивать заявку пока рано — предложение ещё формируется.',
    whatHappensNext:
      'Как только соберём предложение, сформируем счёт и отправим уведомление на buyer@example.com.',
  },
  partially_quoted: {
    headline: '9 из 10 позиций подобраны, 1 позиция ещё в работе',
    whatIsHappening:
      'Мы подобрали 9 позиций на сумму 131 786 ₽ и подготовили предварительный счёт. По позиции №10 (Тройник DN160/110 45°, 4 шт.) менеджер продолжает поиск у поставщиков.',
    actionRequired: true,
    actionBadge: 'Можно проверить счёт',
    actionInstruction:
      'Проверьте подобранные товары и скачайте предварительный счёт DEMO-853933 — либо дождитесь оценки 10-й позиции для оплаты всей заявки одним счётом.',
    whatHappensNext:
      'После подбора позиции №10 мы обновим итоговую сумму и выпустим финальный счёт. Отгрузка стартует после подтверждения оплаты.',
  },
  quoted: {
    headline: 'Все 10 позиций подобраны — заявка готова к оплате',
    whatIsHappening:
      'Подбор полностью завершён: для каждой строки указаны товар поставщика, цена и срок отгрузки.',
    actionRequired: true,
    actionBadge: 'Требуется оплата',
    actionInstruction:
      'Проверьте финальную спецификацию, скачайте счёт и передайте его в бухгалтерию для оплаты.',
    whatHappensNext:
      'После поступления оплаты мы зарезервируем товары и запустим отгрузку в указанные сроки (2–3 и 5–7 рабочих дней).',
  },
  paid_fulfillment: {
    headline: 'Оплата получена — комплектуем заказ к отгрузке',
    whatIsHappening:
      'Бухгалтерия подтвердила оплату. Позиции со сроком 2–3 дня собираются на складе, позиции со сроком 5–7 дней перемещаются от поставщика.',
    actionRequired: false,
    actionBadge: 'Действий не требуется',
    actionInstruction:
      'Дополнительных действий не требуется. Документы и счёт доступны в любой момент.',
    whatHappensNext:
      'Сообщим дату готовности к отгрузке и передадим транспортные и закрывающие документы.',
  },
  completed: {
    headline: 'Заявка полностью выполнена и закрыта',
    whatIsHappening:
      'Все 10 позиций отгружены покупателю ООО Учебный покупатель, оплата учтена в полном объёме.',
    actionRequired: false,
    actionBadge: 'Завершено',
    actionInstruction:
      'Вы можете в любой момент повторно скачать счёт или выгрузить спецификацию в CSV.',
    whatHappensNext:
      'При необходимости можно оформить повторную заявку на основе этой спецификации.',
  },
};

function projectItems(baseItems: OrderItem[], scenarioId: ScenarioId): OrderItem[] {
  switch (scenarioId) {
    case 'received':
      return baseItems.map((item) => ({
        ...item,
        supplierName: null,
        supplierSku: null,
        unitPriceKopecks: null,
        lineTotalKopecks: null,
        shippingEta: null,
        status: 'pending',
      }));

    case 'sourcing':
      return baseItems.map((item) =>
        item.id <= 5
          ? { ...item }
          : {
              ...item,
              supplierName: null,
              supplierSku: null,
              unitPriceKopecks: null,
              lineTotalKopecks: null,
              shippingEta: null,
              status: 'pending',
            },
      );

    case 'partially_quoted':
      return baseItems.map((item) => ({ ...item }));

    case 'quoted':
    case 'paid_fulfillment':
    case 'completed':
      return baseItems.map((item) => {
        if (item.id === 10) {
          return {
            ...item,
            supplierName: SIMULATED_ITEM_10.supplierName,
            supplierSku: SIMULATED_ITEM_10.supplierSku,
            unitPriceKopecks: SIMULATED_ITEM_10.unitPriceKopecks,
            lineTotalKopecks: SIMULATED_ITEM_10.lineTotalKopecks,
            shippingEta:
              scenarioId === 'completed'
                ? 'Отгружено покупателю'
                : scenarioId === 'paid_fulfillment'
                  ? 'В сборке · 5-7 рабочих дней'
                  : SIMULATED_ITEM_10.shippingEta,
            status: 'matched',
            isSimulatedMatch: true,
          };
        }

        if (scenarioId === 'completed') {
          return { ...item, shippingEta: 'Отгружено покупателю' };
        }
        if (scenarioId === 'paid_fulfillment') {
          const cleanEta = item.shippingEta?.replace(' после оплаты', '') ?? '';
          return {
            ...item,
            shippingEta: cleanEta ? `В сборке · ${cleanEta}` : item.shippingEta,
          };
        }
        return { ...item };
      });
  }
}

function projectTimeline(
  persistedEvents: OrderActivityEvent[],
  scenarioId: ScenarioId,
): OrderActivityEvent[] {
  if (scenarioId === 'partially_quoted') {
    return [...persistedEvents].reverse();
  }

  const firstEvent = persistedEvents[0];
  if (!firstEvent) return [];

  if (scenarioId === 'received') {
    return [firstEvent];
  }

  if (scenarioId === 'sourcing') {
    const startSourcing = persistedEvents[1];
    return [
      {
        id: 'sim-sourcing',
        timestamp: '19 дек, 11:30',
        actor: 'Менеджер подбора',
        title: 'Подобрано 5 из 10 позиций',
        detail: 'Оставшиеся 5 позиций находятся на согласовании сроков у поставщиков.',
        tone: 'info',
      },
      ...(startSourcing ? [startSourcing] : []),
      firstEvent,
    ];
  }

  const extra: OrderActivityEvent[] = [
    {
      id: 'sim-quoted',
      timestamp: '20 дек, 10:05',
      actor: 'Менеджер подбора',
      title: 'Подобрана последняя позиция №10 (демо-переход)',
      detail: 'Тройник ПВХ DN160/110, 45° (DEMO-010) добавлен в предложение; итог пересчитан.',
      tone: 'success',
    },
  ];

  if (scenarioId === 'paid_fulfillment' || scenarioId === 'completed') {
    extra.push({
      id: 'sim-paid',
      timestamp: '20 дек, 15:40',
      actor: 'Бухгалтерия',
      title: 'Подтверждено поступление оплаты',
      detail: 'Статус оплаты изменён на «Оплачено». Заказ передан в комплектацию на склад.',
      tone: 'success',
    });
  }

  if (scenarioId === 'completed') {
    extra.push({
      id: 'sim-done',
      timestamp: '26 дек, 16:10',
      actor: 'Логистика',
      title: 'Все 10 позиций отгружены покупателю',
      detail: 'Заявка полностью выполнена, закрывающие документы переданы по ЭДО.',
      tone: 'success',
    });
  }

  return [...persistedEvents, ...extra].reverse();
}

export class OrderRepository {
  private readonly lastDownloadByKey = new Map<string, number>();

  constructor(private readonly db: DatabaseSync) {}

  countOrders(): number {
    const row = this.db.prepare('SELECT COUNT(*) AS count FROM orders').get() as { count: number };
    return row.count;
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
      .get(orderNumber, invoiceNumber) as
      | { order_id: number; filename: string; invoice_number: string }
      | undefined;

    if (!row) return null;
    return {
      orderId: row.order_id,
      filename: row.filename,
      invoiceNumber: row.invoice_number,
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
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');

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
          INSERT INTO order_events (order_id, occurred_at_label, actor, title, detail, tone)
          VALUES (?, ?, ?, ?, ?, ?)
        `,
        )
        .run(
          orderId,
          `Сегодня, ${hh}:${mm}`,
          'Кабинет покупателя',
          `Скачан PDF-счёт ${invoiceNumber}`,
          'Событие зафиксировано в журнале SQLite.',
          'neutral',
        );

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
      .get(orderNumber) as { id: number } | undefined;

    if (!orderRow) return null;

    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const timestamp = `Сегодня, ${hh}:${mm}`;
    const trimmedAuthor = authorName?.trim();
    const actor = trimmedAuthor ? `Покупатель · ${trimmedAuthor}` : 'Покупатель';
    const title = 'Сообщение менеджеру';

    const result = this.db
      .prepare(
        `
        INSERT INTO order_events (order_id, occurred_at_label, actor, title, detail, tone)
        VALUES (?, ?, ?, ?, ?, ?)
      `,
      )
      .run(orderRow.id, timestamp, actor, title, message.trim(), 'info');

    return {
      id: `db-${String(result.lastInsertRowid)}`,
      timestamp,
      actor,
      title,
      detail: message.trim(),
      tone: 'info',
      kind: 'buyer_message',
    };
  }

  getOrderView(
    orderNumber: string,
    scenarioId: ScenarioId = DEFAULT_SCENARIO_ID,
  ): OrderViewModel | null {
    const orderRow = this.db
      .prepare('SELECT * FROM orders WHERE number = ?')
      .get(orderNumber) as OrderRow | undefined;

    if (!orderRow) return null;

    const itemRows = this.db
      .prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY line_no ASC')
      .all(orderRow.id);

    const invoiceRow = this.db
      .prepare('SELECT * FROM order_invoices WHERE order_id = ? ORDER BY id DESC LIMIT 1')
      .get(orderRow.id) as InvoiceRow | undefined;

    const eventRows = this.db
      .prepare('SELECT * FROM order_events WHERE order_id = ? ORDER BY id ASC')
      .all(orderRow.id);

    if (!invoiceRow) return null;

    const scenario =
      SCENARIOS.find((s) => s.id === scenarioId) ??
      SCENARIOS.find((s) => s.id === DEFAULT_SCENARIO_ID)!;

    const baseItems: OrderItem[] = itemRows.map(mapItemRow);
    const items = projectItems(baseItems, scenario.id);
    const matchedCount = items.filter((item) => item.status === 'matched').length;
    const pendingCount = items.length - matchedCount;
    const matchedTotalKopecks = computeMatchedTotalKopecks(items);
    const shippingGroups = groupItemsByShippingEta(items);

    const persistedEvents: OrderActivityEvent[] = eventRows.map(mapEventRow);

    const stateMap: Record<
      ScenarioId,
      {
        processingStatus: ProcessingStatusId;
        paymentStatus: PaymentStatusId;
        updatedAtLabel: string;
        invoiceAvailable: boolean;
        unavailableReason: string | null;
        scopeNote: string;
      }
    > = {
      received: {
        processingStatus: 'received',
        paymentStatus: 'not_issued',
        updatedAtLabel: '19 дек, 09:40',
        invoiceAvailable: false,
        unavailableReason:
          'Счёт будет сформирован сразу после того, как менеджер подберёт товары и зафиксирует цены.',
        scopeNote: 'Счёт ещё не сформирован',
      },
      sourcing: {
        processingStatus: 'sourcing',
        paymentStatus: 'not_issued',
        updatedAtLabel: '19 дек, 11:30',
        invoiceAvailable: false,
        unavailableReason:
          'Подбор ещё идёт (5 из 10 позиций). Мы выпустим счёт, как только соберём основную часть предложения.',
        scopeNote: 'Счёт в подготовке',
      },
      partially_quoted: {
        processingStatus: orderRow.processing_status,
        paymentStatus: orderRow.payment_status,
        updatedAtLabel: orderRow.updated_at_label,
        invoiceAvailable: true,
        unavailableReason: null,
        scopeNote:
          'Предварительный счёт на 9 из 10 подобранных позиций (131 786 ₽). Позиция №10 не включена.',
      },
      quoted: {
        processingStatus: 'quoted',
        paymentStatus: 'unpaid',
        updatedAtLabel: '20 дек, 10:05',
        invoiceAvailable: true,
        unavailableReason: null,
        scopeNote:
          'Учебный PDF-файл DEMO-853933 отражает 9 исходных позиций из order.json; в продакшне здесь формируется новая ревизия счёта.',
      },
      paid_fulfillment: {
        processingStatus: 'fulfillment',
        paymentStatus: 'paid',
        updatedAtLabel: '20 дек, 15:40',
        invoiceAvailable: true,
        unavailableReason: null,
        scopeNote: 'Оплаченный счёт сохранён в архиве заявки (учебный PDF).',
      },
      completed: {
        processingStatus: 'completed',
        paymentStatus: 'paid',
        updatedAtLabel: '26 дек, 16:10',
        invoiceAvailable: true,
        unavailableReason: null,
        scopeNote: 'Счёт по выполненной заявке доступен в архиве документов (учебный PDF).',
      },
    };

    const st = stateMap[scenario.id];
    const encodedOrder = encodeURIComponent(orderRow.number);
    const encodedInvoice = encodeURIComponent(invoiceRow.invoice_number);

    return {
      scenario,
      number: orderRow.number,
      createdAtLabel: orderRow.created_at_label,
      updatedAtLabel: st.updatedAtLabel,
      currency: orderRow.currency,
      processingStatus: st.processingStatus,
      paymentStatus: st.paymentStatus,
      payer: {
        name: orderRow.payer_name,
        inn: orderRow.payer_inn,
        kpp: orderRow.payer_kpp,
        address: orderRow.payer_address,
        email: orderRow.payer_email,
        isFictional: orderRow.payer_is_fictional === 1,
        note: orderRow.payer_note,
      },
      supplier: {
        name: orderRow.supplier_name,
        note: orderRow.supplier_note,
      },
      invoice: {
        number: invoiceRow.invoice_number,
        filename: invoiceRow.filename,
        downloadUrl: `/api/v1/orders/${encodedOrder}/invoices/${encodedInvoice}/download`,
        previewUrl: `/api/v1/orders/${encodedOrder}/invoices/${encodedInvoice}/download?disposition=inline`,
        isTraining: invoiceRow.is_training === 1,
        note: invoiceRow.note,
        isAvailable: st.invoiceAvailable,
        unavailableReason: st.unavailableReason,
        scopeNote: st.scopeNote,
        fileSizeBytes: invoiceRow.file_size_bytes,
      },
      items,
      matchedCount,
      pendingCount,
      totalCount: items.length,
      matchedTotalKopecks,
      isTotalPreliminary: pendingCount > 0,
      shippingGroups,
      guidance: GUIDANCE_BY_SCENARIO[scenario.id],
      timeline: projectTimeline(persistedEvents, scenario.id),
      meta: {
        dataSource: 'sqlite',
        invoiceDownloadCount: invoiceRow.download_count,
      },
    };
  }
}
