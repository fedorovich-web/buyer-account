import type { OrderViewModel } from './types';

/**
 * Formats integer kopecks into Russian currency representation without floating-point drift.
 * Example: 13178600 -> "131 786 ₽" (or "131 786,00 ₽" when alwaysShowKopecks=true).
 */
export function formatRub(
  kopecks: number,
  options: { alwaysShowKopecks?: boolean } = {},
): string {
  const { alwaysShowKopecks = false } = options;
  const isNegative = kopecks < 0;
  const absKopecks = Math.abs(Math.round(kopecks));
  const rubles = Math.trunc(absKopecks / 100);
  const remKopecks = absKopecks % 100;

  const formattedRubles = rubles
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0');

  const sign = isNegative ? '−' : '';

  if (alwaysShowKopecks || remKopecks > 0) {
    const paddedKopecks = remKopecks.toString().padStart(2, '0');
    return `${sign}${formattedRubles},${paddedKopecks}\u00A0₽`;
  }

  return `${sign}${formattedRubles}\u00A0₽`;
}

/**
 * Russian pluralization helper: pluralizeRu(9, 'позиция', 'позиции', 'позиций') -> 'позиций'
 */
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

/**
 * Generates an Excel-compatible UTF-8 CSV (with BOM and semicolon separator for Russian locale)
 * for downloading the current order specification.
 */
export function buildSpecificationCsv(order: OrderViewModel): string {
  const escapeCell = (val: string | number | null): string => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    if (/[;"\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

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

  const rows = order.items.map((item) => {
    const priceRub =
      item.unitPriceKopecks !== null
        ? (item.unitPriceKopecks / 100).toFixed(2).replace('.', ',')
        : 'Уточняется';
    const sumRub =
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
      priceRub,
      sumRub,
      item.shippingEta ?? 'Уточняется после подбора',
    ]
      .map(escapeCell)
      .join(';');
  });

  return `\uFEFF${headers.join(';')}\r\n${rows.join('\r\n')}`;
}
