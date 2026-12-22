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
  PayerInfo,
  PaymentStatusId,
  ProcessingStatusId,
  ScenarioId,
  SupplierInfo,
} from '../../shared/types.js';

export interface PersistedOrderAggregate {
  number: string;
  processingStatus: ProcessingStatusId;
  paymentStatus: PaymentStatusId;
  currency: string;
  createdAtLabel: string;
  updatedAtLabel: string;
  payer: PayerInfo;
  supplier: SupplierInfo;
  invoice: {
    number: string;
    filename: string;
    fileSizeBytes: number;
    isTraining: boolean;
    note: string;
    downloadCount: number;
  };
  items: OrderItem[];
  events: OrderActivityEvent[];
}

const SIMULATED_ITEM_10 = {
  supplierName: 'Тройник ПВХ для наружной канализации DN160/110, 45°',
  supplierSku: 'DEMO-010',
  unitPriceKopecks: 168000,
  lineTotalKopecks: 672000,
  shippingEta: '5-7 рабочих дней после оплаты',
} as const;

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

function projectItems(baseItems: readonly OrderItem[], scenarioId: ScenarioId): OrderItem[] {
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
  persistedEvents: readonly OrderActivityEvent[],
  scenarioId: ScenarioId,
): OrderActivityEvent[] {
  if (scenarioId === 'partially_quoted') {
    return [...persistedEvents].reverse();
  }

  const systemEvents = persistedEvents.filter((e) => e.kind === 'system');
  const liveInteractionEvents = persistedEvents.filter((e) => e.kind !== 'system');
  const firstEvent = systemEvents[0];
  if (!firstEvent) return [...liveInteractionEvents].reverse();

  if (scenarioId === 'received') {
    return [...[firstEvent, ...liveInteractionEvents]].reverse();
  }

  if (scenarioId === 'sourcing') {
    const startSourcing = systemEvents[1];
    const base: OrderActivityEvent[] = [
      firstEvent,
      ...(startSourcing ? [startSourcing] : []),
      {
        id: 'sim-sourcing',
        timestamp: '19 дек, 11:30',
        occurredAtIso: '2026-12-19T11:30:00+03:00',
        actor: 'Менеджер подбора',
        title: 'Подобрано 5 из 10 позиций',
        detail: 'Оставшиеся 5 позиций находятся на согласовании сроков у поставщиков.',
        tone: 'info',
        kind: 'system',
      },
      ...liveInteractionEvents,
    ];
    return base.reverse();
  }

  const extra: OrderActivityEvent[] = [
    {
      id: 'sim-quoted',
      timestamp: '20 дек, 10:05',
      occurredAtIso: '2026-12-20T10:05:00+03:00',
      actor: 'Менеджер подбора',
      title: 'Подобрана последняя позиция №10 (демо-переход)',
      detail: 'Тройник ПВХ DN160/110, 45° (DEMO-010) добавлен в предложение; итог пересчитан.',
      tone: 'success',
      kind: 'system',
    },
  ];

  if (scenarioId === 'paid_fulfillment' || scenarioId === 'completed') {
    extra.push({
      id: 'sim-paid',
      timestamp: '20 дек, 15:40',
      occurredAtIso: '2026-12-20T15:40:00+03:00',
      actor: 'Бухгалтерия',
      title: 'Подтверждено поступление оплаты',
      detail: 'Статус оплаты изменён на «Оплачено». Заказ передан в комплектацию на склад.',
      tone: 'success',
      kind: 'system',
    });
  }

  if (scenarioId === 'completed') {
    extra.push({
      id: 'sim-done',
      timestamp: '26 дек, 16:10',
      occurredAtIso: '2026-12-26T16:10:00+03:00',
      actor: 'Логистика',
      title: 'Все 10 позиций отгружены покупателю',
      detail: 'Заявка полностью выполнена, закрывающие документы переданы по ЭДО.',
      tone: 'success',
      kind: 'system',
    });
  }

  return [...systemEvents, ...extra, ...liveInteractionEvents].reverse();
}

export function projectOrderView(
  aggregate: PersistedOrderAggregate,
  scenarioId: ScenarioId = DEFAULT_SCENARIO_ID,
): OrderViewModel {
  const scenario =
    SCENARIOS.find((s) => s.id === scenarioId) ??
    SCENARIOS[2] ??
    SCENARIOS[0]!;

  const items = projectItems(aggregate.items, scenario.id);
  const matchedCount = items.filter((item) => item.status === 'matched').length;
  const pendingCount = items.length - matchedCount;
  const matchedTotalKopecks = computeMatchedTotalKopecks(items);
  const shippingGroups = groupItemsByShippingEta(items);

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
      processingStatus: aggregate.processingStatus,
      paymentStatus: aggregate.paymentStatus,
      updatedAtLabel: aggregate.updatedAtLabel,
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
  const encodedOrder = encodeURIComponent(aggregate.number);
  const encodedInvoice = encodeURIComponent(aggregate.invoice.number);

  return {
    scenario,
    number: aggregate.number,
    createdAtLabel: aggregate.createdAtLabel,
    updatedAtLabel: st.updatedAtLabel,
    currency: aggregate.currency,
    processingStatus: st.processingStatus,
    paymentStatus: st.paymentStatus,
    payer: aggregate.payer,
    supplier: aggregate.supplier,
    invoice: {
      number: aggregate.invoice.number,
      filename: aggregate.invoice.filename,
      downloadUrl: `/api/v1/orders/${encodedOrder}/invoices/${encodedInvoice}/download`,
      previewUrl: `/api/v1/orders/${encodedOrder}/invoices/${encodedInvoice}/download?disposition=inline`,
      isTraining: aggregate.invoice.isTraining,
      note: aggregate.invoice.note,
      isAvailable: st.invoiceAvailable,
      unavailableReason: st.unavailableReason,
      scopeNote: st.scopeNote,
      fileSizeBytes: aggregate.invoice.fileSizeBytes,
    },
    items,
    matchedCount,
    pendingCount,
    totalCount: items.length,
    matchedTotalKopecks,
    isTotalPreliminary: pendingCount > 0,
    shippingGroups,
    guidance: GUIDANCE_BY_SCENARIO[scenario.id],
    timeline: projectTimeline(aggregate.events, scenario.id),
    meta: {
      dataSource: 'sqlite',
      invoiceDownloadCount: aggregate.invoice.downloadCount,
    },
  };
}
