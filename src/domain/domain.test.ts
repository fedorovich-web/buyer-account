import { describe, expect, it } from 'vitest';
import { buildSpecificationCsv, formatRub, pluralizeRu } from './formatters';
import {
  DEFAULT_SCENARIO_ID,
  RAW_ORDER,
  SCENARIOS,
  computeMatchedTotalKopecks,
  getOrderForScenario,
} from './scenarios';
import { PAYMENT_STATUS_CONFIG, PROCESSING_STATUS_CONFIG } from './statuses';

describe('Order data & financial arithmetic', () => {
  it('verifies every matched line item in order.json satisfies quantity * unitPrice === lineTotal', () => {
    for (const item of RAW_ORDER.items) {
      if (item.status === 'matched') {
        expect(item.unitPriceKopecks).not.toBeNull();
        expect(item.lineTotalKopecks).not.toBeNull();
        expect(item.quantity * item.unitPriceKopecks!).toBe(item.lineTotalKopecks);
      } else {
        expect(item.unitPriceKopecks).toBeNull();
        expect(item.lineTotalKopecks).toBeNull();
        expect(item.supplierName).toBeNull();
      }
    }
  });

  it('computes exact total 131 786 ₽ (13 178 600 kopecks) for default scenario', () => {
    const order = getOrderForScenario(DEFAULT_SCENARIO_ID);
    expect(order.number).toBe('853933');
    expect(order.totalCount).toBe(10);
    expect(order.matchedCount).toBe(9);
    expect(order.pendingCount).toBe(1);
    expect(order.matchedTotalKopecks).toBe(13178600);
    expect(order.matchedTotalKopecks).toBe(RAW_ORDER.totalKopecks);
    expect(order.isTotalPreliminary).toBe(true);
    expect(order.paymentStatus).toBe('unpaid');
    expect(order.invoice.isAvailable).toBe(true);
    expect(order.invoice.filename).toBe('invoice-demo.pdf');
    expect(order.invoice.url).toBe('/materials/invoice-demo.pdf');
  });

  it('groups matched shipping ETAs into 2-3 days (7 items) and 5-7 days (2 items)', () => {
    const order = getOrderForScenario('partially_quoted');
    expect(order.shippingGroups).toHaveLength(2);
    expect(order.shippingGroups[0]).toMatchObject({
      eta: '2-3 рабочих дня после оплаты',
      itemCount: 7,
    });
    expect(order.shippingGroups[1]).toMatchObject({
      eta: '5-7 рабочих дней после оплаты',
      itemCount: 2,
    });
  });

  it('groups paid_fulfillment shipping ETAs cleanly into two waves (7 and 3 items)', () => {
    const order = getOrderForScenario('paid_fulfillment');
    expect(order.shippingGroups).toHaveLength(2);
    expect(order.shippingGroups[0]).toMatchObject({
      eta: 'В сборке · 2-3 рабочих дня',
      itemCount: 7,
    });
    expect(order.shippingGroups[1]).toMatchObject({
      eta: 'В сборке · 5-7 рабочих дней',
      itemCount: 3,
    });
  });

  it('keeps all 6 demo scenarios mathematically consistent and valid in status maps', () => {
    for (const meta of SCENARIOS) {
      const vm = getOrderForScenario(meta.id);
      expect(vm.matchedCount + vm.pendingCount).toBe(vm.totalCount);
      expect(vm.matchedTotalKopecks).toBe(computeMatchedTotalKopecks(vm.items));
      expect(PROCESSING_STATUS_CONFIG[vm.processingStatus]).toBeDefined();
      expect(PAYMENT_STATUS_CONFIG[vm.paymentStatus]).toBeDefined();
    }
  });

  it('hides invoice download in early states and enables it once quoted', () => {
    expect(getOrderForScenario('received').invoice.isAvailable).toBe(false);
    expect(getOrderForScenario('sourcing').invoice.isAvailable).toBe(false);
    expect(getOrderForScenario('partially_quoted').invoice.isAvailable).toBe(true);
    expect(getOrderForScenario('quoted').invoice.isAvailable).toBe(true);
    expect(getOrderForScenario('paid_fulfillment').invoice.isAvailable).toBe(true);
    expect(getOrderForScenario('completed').invoice.isAvailable).toBe(true);
  });
});

describe('Formatters', () => {
  it('formats rubles from kopecks cleanly without float inaccuracies', () => {
    expect(formatRub(13178600)).toBe('131\u00A0786\u00A0₽');
    expect(formatRub(13178600, { alwaysShowKopecks: true })).toBe('131\u00A0786,00\u00A0₽');
    expect(formatRub(203800)).toBe('2\u00A0038\u00A0₽');
    expect(formatRub(19050)).toBe('190,50\u00A0₽');
    expect(formatRub(0)).toBe('0\u00A0₽');
  });

  it('pluralizes Russian nouns correctly', () => {
    expect(pluralizeRu(1, 'позиция', 'позиции', 'позиций')).toBe('позиция');
    expect(pluralizeRu(2, 'позиция', 'позиции', 'позиций')).toBe('позиции');
    expect(pluralizeRu(5, 'позиция', 'позиции', 'позиций')).toBe('позиций');
    expect(pluralizeRu(11, 'позиция', 'позиции', 'позиций')).toBe('позиций');
    expect(pluralizeRu(21, 'позиция', 'позиции', 'позиций')).toBe('позиция');
  });

  it('exports valid UTF-8 BOM CSV with all 10 items', () => {
    const csv = buildSpecificationCsv(getOrderForScenario('partially_quoted'));
    expect(csv.startsWith('\uFEFF')).toBe(true);
    const lines = csv.trim().split('\r\n');
    expect(lines).toHaveLength(11); // header + 10 items
    expect(lines[10]).toContain('Тройник DN160/110 45°');
    expect(lines[10]).toContain('Не включена в итог');
  });
});
