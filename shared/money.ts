import type { OrderItem, ShippingGroup } from './types.js';

export function formatRub(
  kopecks: number,
  options: { alwaysShowKopecks?: boolean } = {},
): string {
  const { alwaysShowKopecks = false } = options;
  const isNegative = kopecks < 0;
  const absKopecks = Math.abs(Math.round(kopecks));
  const rubles = Math.trunc(absKopecks / 100);
  const remKopecks = absKopecks % 100;

  const formattedRubles = rubles.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0');
  const sign = isNegative ? '−' : '';

  if (alwaysShowKopecks || remKopecks > 0) {
    return `${sign}${formattedRubles},${remKopecks.toString().padStart(2, '0')}\u00A0₽`;
  }

  return `${sign}${formattedRubles}\u00A0₽`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  const kb = Math.round(bytes / 1024);
  if (kb < 1024) return `${kb} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

export function pluralizeRu(
  count: number,
  one: string,
  few: string,
  many: string,
): string {
  const abs = Math.abs(count) % 100;
  const lastDigit = abs % 10;

  if (abs >= 11 && abs <= 19) return many;
  if (lastDigit === 1) return one;
  if (lastDigit >= 2 && lastDigit <= 4) return few;
  return many;
}

export function computeMatchedTotalKopecks(items: readonly OrderItem[]): number {
  return items.reduce((sum, item) => {
    if (item.status === 'matched' && item.lineTotalKopecks !== null) {
      return sum + item.lineTotalKopecks;
    }
    return sum;
  }, 0);
}

export function groupItemsByShippingEta(items: readonly OrderItem[]): ShippingGroup[] {
  const groups = new Map<string, ShippingGroup>();

  for (const item of items) {
    if (item.status !== 'matched' || !item.shippingEta) continue;
    const current = groups.get(item.shippingEta);
    if (current) {
      current.itemCount += 1;
      current.totalQuantity += item.quantity;
      current.subtotalKopecks += item.lineTotalKopecks ?? 0;
    } else {
      groups.set(item.shippingEta, {
        eta: item.shippingEta,
        itemCount: 1,
        totalQuantity: item.quantity,
        subtotalKopecks: item.lineTotalKopecks ?? 0,
      });
    }
  }

  return Array.from(groups.values());
}

const FORMULA_TRIGGER_RE = /^[=+\-@\t\r]/;

export function sanitizeCsvCell(value: string | number | null): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return String(value);

  const safeStr = FORMULA_TRIGGER_RE.test(value.trimStart()) ? `'${value}` : value;
  return /[;"\n\r]/.test(safeStr) ? `"${safeStr.replace(/"/g, '""')}"` : safeStr;
}

export function buildSpecificationCsv(items: readonly OrderItem[]): string {
  const headers = [
    '№',
    'Статус позиции',
    'Позиция в заявке клиента',
    'Предложенный товар поставщика',
    'Артикул поставщика',
    'Кол-во',
    'Ед. изм.',
    'Цена за ед., руб.',
    'Сумма, руб.',
    'Срок отгрузки',
  ];

  const rows = items.map((item) => {
    const unitRub =
      item.unitPriceKopecks !== null
        ? (item.unitPriceKopecks / 100).toFixed(2).replace('.', ',')
        : 'Уточняется';
    const totalRub =
      item.lineTotalKopecks !== null
        ? (item.lineTotalKopecks / 100).toFixed(2).replace('.', ',')
        : 'Не включена в итог';

    return [
      item.id,
      item.status === 'matched' ? 'Подобрана' : 'Ожидает подбора',
      item.clientName,
      item.supplierName ?? 'Подбираем у поставщиков',
      item.supplierSku ?? '—',
      item.quantity,
      item.unit,
      unitRub,
      totalRub,
      item.shippingEta ?? 'Уточняется после подбора',
    ]
      .map(sanitizeCsvCell)
      .join(';');
  });

  return `\uFEFF${headers.join(';')}\r\n${rows.join('\r\n')}`;
}
