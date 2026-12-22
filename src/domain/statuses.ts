import type { PaymentStatusId, ProcessingStatusId } from './types';

export interface ProcessingStepDefinition {
  id: 'received' | 'sourcing' | 'quoted' | 'fulfillment' | 'completed';
  title: string;
  shortTitle: string;
  description: string;
}

/**
 * Five linear buyer-facing milestones for order processing.
 * Note: 'partially_quoted' maps to step index 2 ('quoted') with a partial-progress modifier,
 * so the buyer immediately sees that a commercial offer & preliminary invoice already exist
 * while remaining items are still being sourced.
 */
export const PROCESSING_STEPS: ProcessingStepDefinition[] = [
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
];

export interface StatusPresentation {
  label: string;
  shortLabel: string;
  tone: 'neutral' | 'info' | 'warning' | 'success';
  stepIndex: number;
  isPartialAtStep?: boolean;
  buyerExplanation: string;
  allowedNext: ProcessingStatusId[];
}

export const PROCESSING_STATUS_CONFIG: Record<ProcessingStatusId, StatusPresentation> = {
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
  tone: 'neutral' | 'warning' | 'success';
  description: string;
  stepIndex: number;
  allowedNext: PaymentStatusId[];
}

/**
 * Independent payment track — intentionally decoupled from order processing.
 * In B2B procurement, an invoice can be issued (and even paid) while some positions
 * are still being sourced, or all positions can be matched while payment is still pending.
 */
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
    description: 'Счёт сформирован и доступен для скачивания. Отгрузка запускается после поступления оплаты.',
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
];
