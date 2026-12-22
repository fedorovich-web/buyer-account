import { describe, expect, it } from 'vitest';
import {
  buildSpecificationCsv,
  computeMatchedTotalKopecks,
  formatFileSize,
  formatRub,
  pluralizeRu,
  sanitizeCsvCell,
} from '../shared/money.js';
import {
  DEFAULT_SCENARIO_ID,
  PAYMENT_STATUS_CONFIG,
  PROCESSING_STATUS_CONFIG,
  SCENARIOS,
  isValidScenarioId,
} from '../shared/statuses.js';

describe('Shared currency & formatting helpers', () => {
  it('formats kopecks accurately without floating-point errors', () => {
    expect(formatRub(13178600)).toBe('131\u00A0786\u00A0₽');
    expect(formatRub(13178600, { alwaysShowKopecks: true })).toBe('131\u00A0786,00\u00A0₽');
    expect(formatRub(203800)).toBe('2\u00A0038\u00A0₽');
    expect(formatRub(19050)).toBe('190,50\u00A0₽');
    expect(formatRub(0)).toBe('0\u00A0₽');
  });

  it('formats file sizes cleanly', () => {
    expect(formatFileSize(79481)).toBe('78 КБ');
    expect(formatFileSize(512)).toBe('512 Б');
  });

  it('pluralizes Russian nouns accurately across 1, few, and many forms', () => {
    expect(pluralizeRu(1, 'позиция', 'позиции', 'позиций')).toBe('позиция');
    expect(pluralizeRu(2, 'позиция', 'позиции', 'позиций')).toBe('позиции');
    expect(pluralizeRu(5, 'позиция', 'позиции', 'позиций')).toBe('позиций');
    expect(pluralizeRu(11, 'позиция', 'позиции', 'позиций')).toBe('позиций');
    expect(pluralizeRu(21, 'позиция', 'позиции', 'позиций')).toBe('позиция');
  });

  it('computes matched subtotal ignoring pending items', () => {
    const total = computeMatchedTotalKopecks([
      {
        id: 1,
        clientName: 'Item A',
        supplierName: 'Supplier A',
        supplierSku: 'SKU-1',
        quantity: 2,
        unit: 'шт.',
        unitPriceKopecks: 150000,
        lineTotalKopecks: 300000,
        shippingEta: '2-3 дня',
        status: 'matched',
      },
      {
        id: 2,
        clientName: 'Item B',
        supplierName: null,
        supplierSku: null,
        quantity: 4,
        unit: 'шт.',
        unitPriceKopecks: null,
        lineTotalKopecks: null,
        shippingEta: null,
        status: 'pending',
      },
    ]);
    expect(total).toBe(300000);
  });

  it('neutralizes CSV formula injection triggers (=, +, -, @)', () => {
    expect(sanitizeCsvCell('=CMD|\' /C calc\'!A0')).toBe('\'=CMD|\' /C calc\'!A0');
    expect(sanitizeCsvCell('+79990000000')).toBe('\'+79990000000');
    expect(sanitizeCsvCell('-100;200')).toBe('"\'-100;200"');
    expect(sanitizeCsvCell('@SUM(A1:A10)')).toBe('\'@SUM(A1:A10)');
    expect(sanitizeCsvCell('Труба ПВХ DN110')).toBe('Труба ПВХ DN110');
  });

  it('builds UTF-8 BOM CSV with clear pending item text', () => {
    const csv = buildSpecificationCsv([
      {
        id: 10,
        clientName: 'Тройник DN160/110 45°',
        supplierName: null,
        supplierSku: null,
        quantity: 4,
        unit: 'шт.',
        unitPriceKopecks: null,
        lineTotalKopecks: null,
        shippingEta: null,
        status: 'pending',
      },
    ]);

    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('Тройник DN160/110 45°');
    expect(csv).toContain('Не включена в итог');
  });
});

describe('Status machine definitions', () => {
  it('validates scenario IDs and keeps all transitions well-formed', () => {
    expect(isValidScenarioId(DEFAULT_SCENARIO_ID)).toBe(true);
    expect(isValidScenarioId('invalid_state')).toBe(false);
    expect(SCENARIOS).toHaveLength(6);

    for (const [id, config] of Object.entries(PROCESSING_STATUS_CONFIG)) {
      expect(config.label.length).toBeGreaterThan(0);
      for (const next of config.allowedNext) {
        expect(PROCESSING_STATUS_CONFIG[next]).toBeDefined();
        expect(next).not.toBe(id);
      }
    }

    for (const [id, config] of Object.entries(PAYMENT_STATUS_CONFIG)) {
      expect(config.label.length).toBeGreaterThan(0);
      for (const next of config.allowedNext) {
        expect(PAYMENT_STATUS_CONFIG[next]).toBeDefined();
        expect(next).not.toBe(id);
      }
    }
  });
});
