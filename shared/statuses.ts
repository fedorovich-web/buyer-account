import type {
  PaymentStatusId,
  ProcessingStatusId,
  ScenarioId,
  ScenarioMeta,
  StatusTone,
} from './types.js';

export const DEFAULT_SCENARIO_ID: ScenarioId = 'partially_quoted';

export const SCENARIOS: readonly ScenarioMeta[] = [
  {
    id: 'received',
    shortLabel: '1. Получена',
    pillLabel: '0 / 10 · без счёта',
    description:
      'Заявка зарегистрирована в системе — подбор товаров ещё не начат, цены и счёт не сформированы.',
    isSourceDataset: false,
  },
  {
    id: 'sourcing',
    shortLabel: '2. Подбор',
    pillLabel: '5 / 10 · в работе',
    description:
      'Менеджер подобрал половину позиций; промежуточная оценка уже видна, счёт готовится.',
    isSourceDataset: false,
  },
  {
    id: 'partially_quoted',
    shortLabel: '3. Частично подобрана',
    pillLabel: '9 / 10 · SQLite / order.json',
    description:
      'Исходные данные заявки №853933 из SQLite: 9 позиций подобраны (131 786 ₽), 1 ожидает подбора, предварительный счёт готов.',
    isSourceDataset: true,
  },
  {
    id: 'quoted',
    shortLabel: '4. Все подобраны',
    pillLabel: '10 / 10 · к оплате',
    description:
      'Демо-переход: позиция №10 подобрана, итог пересчитан, требуется оплата счёта покупателем.',
    isSourceDataset: false,
  },
  {
    id: 'paid_fulfillment',
    shortLabel: '5. Оплачена · Отгрузка',
    pillLabel: 'Оплачено · сборка',
    description:
      'Оплата подтверждена, заказ комплектуется на складе двумя партиями по срокам отгрузки.',
    isSourceDataset: false,
  },
  {
    id: 'completed',
    shortLabel: '6. Выполнена',
    pillLabel: 'Отгружено · закрыта',
    description: 'Все позиции отгружены покупателю, оплата и закрывающие документы проведены.',
    isSourceDataset: false,
  },
] as const;

export function isValidScenarioId(value: string | null | undefined): value is ScenarioId {
  return typeof value === 'string' && SCENARIOS.some((s) => s.id === value);
}

export interface ProcessingStepDefinition {
  id: 'received' | 'sourcing' | 'quoted' | 'fulfillment' | 'completed';
  title: string;
  shortTitle: string;
  description: string;
}

export const PROCESSING_STEPS: readonly ProcessingStepDefinition[] = [
  {
    id: 'received',
    title: 'Заявка принята',
    shortTitle: 'Принята',
    description: 'Заявка зарегистрирована в учётной системе и взята в очередь обработки.',
  },
  {
    id: 'sourcing',
    title: 'Подбор товаров',
    shortTitle: 'Подбор',
    description: 'Менеджер подбирает позиции у поставщиков, проверяет остатки и сроки.',
  },
  {
    id: 'quoted',
    title: 'Предложение и счёт',
    shortTitle: 'Предложение',
    description: 'Подобранные позиции оценены, сформировано предложение и счёт на оплату.',
  },
  {
    id: 'fulfillment',
    title: 'Сборка и отгрузка',
    shortTitle: 'Отгрузка',
    description: 'Оплата подтверждена, заказ комплектуется и готовится к отгрузке со склада.',
  },
  {
    id: 'completed',
    title: 'Заявка выполнена',
    shortTitle: 'Выполнена',
    description: 'Все позиции отгружены покупателю, закрывающие документы переданы.',
  },
] as const;

export interface ProcessingStatusPresentation {
  label: string;
  shortLabel: string;
  tone: StatusTone;
  stepIndex: number;
  isPartialAtStep?: boolean;
  buyerExplanation: string;
  allowedNext: readonly ProcessingStatusId[];
}

export const PROCESSING_STATUS_CONFIG: Record<ProcessingStatusId, ProcessingStatusPresentation> = {
  received: {
    label: 'Заявка получена',
    shortLabel: 'Получена',
    tone: 'neutral',
    stepIndex: 0,
    buyerExplanation: 'Мы получили список товаров и передаём заявку менеджеру для подбора.',
    allowedNext: ['sourcing'],
  },
  sourcing: {
    label: 'Подбираем товары',
    shortLabel: 'Подбор товаров',
    tone: 'info',
    stepIndex: 1,
    buyerExplanation: 'Идёт подбор позиций у поставщиков, уточняем наличие и сроки отгрузки.',
    allowedNext: ['partially_quoted', 'quoted'],
  },
  partially_quoted: {
    label: 'Частично подобрана',
    shortLabel: 'Частично подобрана',
    tone: 'warning',
    stepIndex: 2,
    isPartialAtStep: true,
    buyerExplanation:
      'Большинство позиций подобрано и включено в предварительный счёт; оставшаяся позиция ещё в подборе.',
    allowedNext: ['quoted', 'fulfillment'],
  },
  quoted: {
    label: 'Предложение готово',
    shortLabel: 'Предложение готово',
    tone: 'info',
    stepIndex: 2,
    buyerExplanation: 'Все позиции заявки подобраны, итоговая стоимость зафиксирована в счёте.',
    allowedNext: ['fulfillment'],
  },
  fulfillment: {
    label: 'Готовим к отгрузке',
    shortLabel: 'В отгрузке',
    tone: 'info',
    stepIndex: 3,
    buyerExplanation: 'Заказ передан в комплектацию на склад с учётом сроков по каждой позиции.',
    allowedNext: ['completed'],
  },
  completed: {
    label: 'Заявка выполнена',
    shortLabel: 'Выполнена',
    tone: 'success',
    stepIndex: 4,
    buyerExplanation: 'Все позиции отгружены, обязательства по заявке закрыты.',
    allowedNext: [],
  },
};

export interface PaymentStatusPresentation {
  label: string;
  shortLabel: string;
  tone: Extract<StatusTone, 'neutral' | 'warning' | 'success'>;
  description: string;
  stepIndex: number;
  allowedNext: readonly PaymentStatusId[];
}

export const PAYMENT_STATUS_CONFIG: Record<PaymentStatusId, PaymentStatusPresentation> = {
  not_issued: {
    label: 'Счёт не сформирован',
    shortLabel: 'Счёт не выставлен',
    tone: 'neutral',
    description: 'Счёт станет доступен после подбора и оценки товарных позиций.',
    stepIndex: 0,
    allowedNext: ['unpaid'],
  },
  unpaid: {
    label: 'Не оплачено',
    shortLabel: 'Ожидает оплаты',
    tone: 'warning',
    description:
      'Счёт сформирован и доступен для скачивания. Отгрузка запускается после поступления оплаты.',
    stepIndex: 1,
    allowedNext: ['paid'],
  },
  paid: {
    label: 'Оплачено',
    shortLabel: 'Оплачено',
    tone: 'success',
    description: 'Оплата подтверждена учётной системой. Товары зарезервированы под отгрузку.',
    stepIndex: 2,
    allowedNext: [],
  },
};

export const PAYMENT_STEPS = [
  { id: 'not_issued' as const, title: 'Ожидает расчёта' },
  { id: 'unpaid' as const, title: 'Счёт выставлен' },
  { id: 'paid' as const, title: 'Оплачено' },
] as const;
