import rawOrderJson from '../data/order.json';
import type {
  OrderActivityEvent,
  OrderItem,
  OrderViewModel,
  PaymentStatusId,
  ProcessingStatusId,
  RawOrderData,
  ScenarioId,
  ScenarioMeta,
  ShippingGroup,
} from './types';

export const RAW_ORDER: RawOrderData = rawOrderJson as RawOrderData;

export const DEFAULT_SCENARIO_ID: ScenarioId = 'partially_quoted';

export const SCENARIOS: ScenarioMeta[] = [
  {
    id: 'received',
    shortLabel: '1. Получена',
    pillLabel: '0 / 10 · без счёта',
    description: 'Заявка только поступила в систему — подбор ещё не начат, цены и счёт не сформированы.',
    isSourceDataset: false,
  },
  {
    id: 'sourcing',
    shortLabel: '2. Подбор',
    pillLabel: '5 / 10 · в работе',
    description: 'Менеджер подобрал половину позиций; промежуточная оценка уже видна, счёт готовится.',
    isSourceDataset: false,
  },
  {
    id: 'partially_quoted',
    shortLabel: '3. Частично подобрана',
    pillLabel: '9 / 10 · учебный кейс',
    description:
      'Точные данные из order.json: 9 позиций подобраны (131 786 ₽), 1 ожидает подбора, предварительный счёт доступен.',
    isSourceDataset: true,
  },
  {
    id: 'quoted',
    shortLabel: '4. Все подобраны',
    pillLabel: '10 / 10 · к оплате',
    description: 'Демо-состояние: позиция №10 подобрана, итог пересчитан, требуется оплата счёта покупателем.',
    isSourceDataset: false,
  },
  {
    id: 'paid_fulfillment',
    shortLabel: '5. Оплачена · Отгрузка',
    pillLabel: 'Оплачено · в сборке',
    description: 'Оплата подтверждена, заказ комплектуется и готовится к отгрузке двумя партиями по срокам.',
    isSourceDataset: false,
  },
  {
    id: 'completed',
    shortLabel: '6. Выполнена',
    pillLabel: 'Отгружено · закрыта',
    description: 'Все позиции отгружены покупателю, оплата и документы по заявке закрыты.',
    isSourceDataset: false,
  },
];

const SIMULATED_ITEM_10_MATCH = {
  supplierName: 'Тройник ПВХ для наружной канализации DN160/110, 45°',
  supplierSku: 'DEMO-010',
  unitPriceKopecks: 168000, // 1 680,00 ₽
  lineTotalKopecks: 672000, // 4 × 1 680,00 = 6 720,00 ₽
  shippingEta: '5-7 рабочих дней после оплаты',
};

export function computeMatchedTotalKopecks(items: OrderItem[]): number {
  return items.reduce((acc, item) => {
    if (item.status === 'matched' && item.lineTotalKopecks !== null) {
      return acc + item.lineTotalKopecks;
    }
    return acc;
  }, 0);
}

export function groupItemsByShippingEta(items: OrderItem[]): ShippingGroup[] {
  const map = new Map<string, ShippingGroup>();

  for (const item of items) {
    if (item.status !== 'matched' || !item.shippingEta) continue;
    const existing = map.get(item.shippingEta);
    if (existing) {
      existing.itemCount += 1;
      existing.totalQuantity += item.quantity;
      existing.subtotalKopecks += item.lineTotalKopecks ?? 0;
    } else {
      map.set(item.shippingEta, {
        eta: item.shippingEta,
        itemCount: 1,
        totalQuantity: item.quantity,
        subtotalKopecks: item.lineTotalKopecks ?? 0,
      });
    }
  }

  return Array.from(map.values());
}

function buildItemsForScenario(scenarioId: ScenarioId): OrderItem[] {
  const baseItems = RAW_ORDER.items.map((item) => ({ ...item }));

  switch (scenarioId) {
    case 'received':
      return baseItems.map((item) => ({
        ...item,
        supplierName: null,
        supplierSku: null,
        unitPriceKopecks: null,
        lineTotalKopecks: null,
        shippingEta: null,
        status: 'pending' as const,
      }));

    case 'sourcing':
      return baseItems.map((item) => {
        if (item.id <= 5) {
          return item;
        }
        return {
          ...item,
          supplierName: null,
          supplierSku: null,
          unitPriceKopecks: null,
          lineTotalKopecks: null,
          shippingEta: null,
          status: 'pending' as const,
        };
      });

    case 'partially_quoted':
      // Exact unmodified dataset from order.json
      return baseItems;

    case 'quoted':
    case 'paid_fulfillment':
    case 'completed':
      return baseItems.map((item) => {
        if (item.id === 10) {
          return {
            ...item,
            supplierName: SIMULATED_ITEM_10_MATCH.supplierName,
            supplierSku: SIMULATED_ITEM_10_MATCH.supplierSku,
            unitPriceKopecks: SIMULATED_ITEM_10_MATCH.unitPriceKopecks,
            lineTotalKopecks: SIMULATED_ITEM_10_MATCH.lineTotalKopecks,
            shippingEta:
              scenarioId === 'completed'
                ? 'Отгружено покупателю'
                : scenarioId === 'paid_fulfillment'
                  ? 'В сборке · 5-7 рабочих дней'
                  : SIMULATED_ITEM_10_MATCH.shippingEta,
            status: 'matched' as const,
            isSimulatedMatch: true,
          };
        }

        if (scenarioId === 'completed') {
          return { ...item, shippingEta: 'Отгружено покупателю' };
        }
        if (scenarioId === 'paid_fulfillment') {
          return {
            ...item,
            shippingEta: item.shippingEta?.replace(' после оплаты', '')
              ? `В сборке · ${item.shippingEta.replace(' после оплаты', '')}`
              : item.shippingEta,
          };
        }
        return item;
      });
  }
}

function buildTimeline(scenarioId: ScenarioId): OrderActivityEvent[] {
  const base: OrderActivityEvent[] = [
    {
      id: 'ev-1',
      timestamp: '19 дек, 09:40',
      actor: 'Учётная система',
      title: 'Заявка №853933 принята в обработку',
      detail: 'Получено 10 позиций от ООО Учебный покупатель.',
      tone: 'neutral',
    },
  ];

  if (scenarioId === 'received') return base;

  base.push({
    id: 'ev-2',
    timestamp: '19 дек, 10:15',
    actor: 'Менеджер подбора',
    title: 'Начат подбор товаров у поставщиков',
    detail: 'Запрошены остатки и актуальные цены по номенклатуре НПВХ/ПВХ.',
    tone: 'info',
  });

  if (scenarioId === 'sourcing') {
    base.push({
      id: 'ev-2b',
      timestamp: '19 дек, 11:30',
      actor: 'Менеджер подбора',
      title: 'Подобрано 5 из 10 позиций',
      detail: 'Оставшиеся 5 позиций находятся на согласовании сроков у поставщиков.',
      tone: 'info',
    });
    return base.reverse();
  }

  base.push({
    id: 'ev-3',
    timestamp: '19 дек, 14:20',
    actor: 'Менеджер подбора',
    title: 'Подобрано 9 из 10 позиций',
    detail: 'Позиция №10 (Тройник DN160/110 45°, 4 шт.) ожидает подтверждения цены и наличия.',
    tone: 'warning',
  });

  base.push({
    id: 'ev-4',
    timestamp: '19 дек, 14:35',
    actor: 'Биллинг · Счёт',
    title: 'Сформирован предварительный счёт DEMO-853933',
    detail: 'Включены 9 оценённых позиций на сумму 131 786 ₽. Доступен для скачивания в PDF.',
    tone: 'info',
  });

  if (scenarioId === 'partially_quoted') return base.reverse();

  base.push({
    id: 'ev-5',
    timestamp: '20 дек, 10:05',
    actor: 'Менеджер подбора',
    title: 'Подобрана последняя позиция №10 (демо-переход)',
    detail: 'Тройник ПВХ DN160/110, 45° (DEMO-010) добавлен в предложение; итог пересчитан.',
    tone: 'success',
  });

  if (scenarioId === 'quoted') return base.reverse();

  base.push({
    id: 'ev-6',
    timestamp: '20 дек, 15:40',
    actor: 'Бухгалтерия',
    title: 'Подтверждено поступление оплаты',
    detail: 'Статус оплаты изменён на «Оплачено». Заказ передан в комплектацию на склад.',
    tone: 'success',
  });

  if (scenarioId === 'paid_fulfillment') return base.reverse();

  base.push({
    id: 'ev-7',
    timestamp: '26 дек, 16:10',
    actor: 'Логистика',
    title: 'Все 10 позиций отгружены покупателю',
    detail: 'Заявка полностью выполнена, закрывающие документы переданы по ЭДО.',
    tone: 'success',
  });

  return base.reverse();
}

export function getOrderForScenario(scenarioId: ScenarioId): OrderViewModel {
  const scenario =
    SCENARIOS.find((s) => s.id === scenarioId) ??
    SCENARIOS.find((s) => s.id === DEFAULT_SCENARIO_ID)!;

  const items = buildItemsForScenario(scenario.id);
  const matchedCount = items.filter((i) => i.status === 'matched').length;
  const pendingCount = items.length - matchedCount;
  const matchedTotalKopecks = computeMatchedTotalKopecks(items);
  const shippingGroups = groupItemsByShippingEta(items);

  let processingStatus: ProcessingStatusId;
  let paymentStatus: PaymentStatusId;
  let invoiceAvailable = true;
  let invoiceUnavailableReason: string | undefined;
  let invoiceScopeNote = 'В счёт включены 9 подобранных позиций на сумму 131 786 ₽';

  switch (scenario.id) {
    case 'received':
      processingStatus = 'received';
      paymentStatus = 'not_issued';
      invoiceAvailable = false;
      invoiceUnavailableReason =
        'Счёт будет сформирован сразу после того, как менеджер подберёт товары и зафиксирует цены.';
      invoiceScopeNote = 'Счёт ещё не сформирован';
      break;

    case 'sourcing':
      processingStatus = 'sourcing';
      paymentStatus = 'not_issued';
      invoiceAvailable = false;
      invoiceUnavailableReason =
        'Подбор ещё идёт (5 из 10 позиций). Мы выпустим счёт, как только соберём основную часть предложения.';
      invoiceScopeNote = 'Счёт в подготовке';
      break;

    case 'partially_quoted':
      processingStatus = 'partially_quoted';
      paymentStatus = 'unpaid';
      invoiceAvailable = true;
      invoiceScopeNote =
        'Предварительный счёт на 9 из 10 подобранных позиций (131 786 ₽). Позиция №10 не включена.';
      break;

    case 'quoted':
      processingStatus = 'quoted';
      paymentStatus = 'unpaid';
      invoiceAvailable = true;
      invoiceScopeNote =
        'Учебный PDF-файл DEMO-853933 отражает исходные 9 позиций из order.json; в проде здесь формируется обновлённая ревизия счёта.';
      break;

    case 'paid_fulfillment':
      processingStatus = 'fulfillment';
      paymentStatus = 'paid';
      invoiceAvailable = true;
      invoiceScopeNote = 'Оплаченный счёт доступен для скачивания в архиве заявки (учебный PDF).';
      break;

    case 'completed':
      processingStatus = 'completed';
      paymentStatus = 'paid';
      invoiceAvailable = true;
      invoiceScopeNote = 'Счёт по выполненной заявке сохранён в истории документов (учебный PDF).';
      break;
  }

  const guidanceByScenario: Record<ScenarioId, OrderViewModel['guidance']> = {
    received: {
      headline: 'Заявка получена и поставлена в работу',
      whatIsHappening:
        'Мы загрузили 10 позиций вашей заявки в учётную систему. Менеджер приступает к подбору аналогов у поставщиков.',
      actionRequired: false,
      actionBadge: 'Действий не требуется',
      actionInstruction: 'Сейчас от вас ничего не нужно — просто дождитесь результатов подбора.',
      whatHappensNext:
        'По мере оценки позиций здесь появятся цены, артикулы поставщиков, сроки отгрузки и PDF-счёт.',
    },
    sourcing: {
      headline: 'Подбираем товары и уточняем наличие у поставщиков',
      whatIsHappening:
        'Уже подобрано 5 из 10 позиций. По остальным 5 позициям менеджер ждёт подтверждение цен и сроков отгрузки.',
      actionRequired: false,
      actionBadge: 'Действий не требуется',
      actionInstruction: 'Проверять или оплачивать заявку пока рано — предложение ещё не завершено.',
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
        'Проверьте подобранные товары и скачайте предварительный счёт DEMO-853933 — либо дождитесь оценки 10-й позиции, чтобы оплатить всю заявку одним счётом.',
      whatHappensNext:
        'После подбора позиции №10 мы обновим итоговую сумму и выпустим финальный счёт. Отгрузка стартует после подтверждения оплаты.',
    },
    quoted: {
      headline: 'Все 10 позиций подобраны — заявка готова к оплате',
      whatIsHappening:
        'Подбор полностью завершён: для каждой строки вашей заявки указаны товар поставщика, цена и срок отгрузки.',
      actionRequired: true,
      actionBadge: 'Требуется оплата',
      actionInstruction:
        'Проверьте финальную спецификацию, скачайте счёт и передайте его в бухгалтерию для оплаты.',
      whatHappensNext:
        'После поступления оплаты мы сразу зарезервируем товары и запустим отгрузку в указанные сроки (2–3 и 5–7 рабочих дней).',
    },
    paid_fulfillment: {
      headline: 'Оплата получена — комплектуем заказ к отгрузке',
      whatIsHappening:
        'Бухгалтерия подтвердила оплату. Позиции со сроком 2–3 дня уже собираются на складе, позиции со сроком 5–7 дней перемещаются от поставщика.',
      actionRequired: false,
      actionBadge: 'Действий не требуется',
      actionInstruction: 'Дополнительных действий не требуется. Документы и счёт всегда доступны справа.',
      whatHappensNext:
        'Сообщим дату готовности к отгрузке и передадим транспортные и закрывающие документы.',
    },
    completed: {
      headline: 'Заявка полностью выполнена и закрыта',
      whatIsHappening:
        'Все 10 позиций отгружены покупателю ООО Учебный покупатель, оплата учтена в полном объёме.',
      actionRequired: false,
      actionBadge: 'Завершено',
      actionInstruction: 'Вы можете в любой момент повторно скачать счёт или выгрузить спецификацию в CSV.',
      whatHappensNext: 'При необходимости вы можете оформить повторную заявку на основе этой спецификации.',
    },
  };

  return {
    scenario,
    number: RAW_ORDER.number,
    createdAtLabel: '19 декабря 2026',
    updatedAtLabel:
      scenario.id === 'received'
        ? '19 дек, 09:40'
        : scenario.id === 'sourcing'
          ? '19 дек, 11:30'
          : scenario.id === 'partially_quoted'
            ? '19 дек, 14:35'
            : scenario.id === 'quoted'
              ? '20 дек, 10:05'
              : scenario.id === 'paid_fulfillment'
                ? '20 дек, 15:40'
                : '26 дек, 16:10',
    currency: RAW_ORDER.currency,
    processingStatus,
    paymentStatus,
    payer: RAW_ORDER.payer,
    supplier: {
      name: 'ООО Учебный поставщик',
      note: 'Вымышленная организация (учебные данные)',
    },
    invoice: {
      ...RAW_ORDER.invoice,
      isAvailable: invoiceAvailable,
      unavailableReason: invoiceUnavailableReason,
      scopeNote: invoiceScopeNote,
      fileSizeLabel: 'PDF · 78 КБ',
    },
    items,
    matchedCount,
    pendingCount,
    totalCount: items.length,
    matchedTotalKopecks,
    isTotalPreliminary: pendingCount > 0,
    shippingGroups,
    guidance: guidanceByScenario[scenario.id],
    timeline: buildTimeline(scenario.id),
  };
}

export function isValidScenarioId(value: string | null): value is ScenarioId {
  return SCENARIOS.some((s) => s.id === value);
}
