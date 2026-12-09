import { describe, expect, test } from 'vitest';
import {
  parseMoney,
  formatMoney,
  rescaleMoney,
  combineMoney,
  addExpenseAmounts,
} from '../src/index.js';

describe('exact monetary values', () => {
  test('parses ISO precision and TWD integer input without floating point', () => {
    expect(parseMoney('8000', 2, 'TWD')).toBe(800000n);
    expect(parseMoney('12.50', 2, 'USD')).toBe(1250n);
    expect(parseMoney('0.0001', 4, 'CLF')).toBe(1n);
    expect(parseMoney('92233720368547758.07', 2, 'USD')).toBe(9223372036854775807n);
    expect(formatMoney(9007199254740993n, 2)).toBe('90071992547409.93');
    expect(formatMoney(1n, 4)).toBe('0.0001');
  });
  test.each([
    '-1',
    '+1',
    '0',
    '0.00',
    '01',
    '1e2',
    '1,000',
    ' 1',
    '1 ',
    '.5',
    '1.',
    'NaN',
    '92233720368547758.08',
  ])('rejects invalid or overflowing input %s', (amount) => {
    expect(() => parseMoney(amount, 2, 'USD')).toThrow(RangeError);
  });
  test('refuses precision loss and any explicit TWD decimal', () => {
    expect(() => parseMoney('100.0', 0, 'JPY')).toThrow();
    expect(() => parseMoney('100.00', 2, 'TWD')).toThrow();
    expect(() => parseMoney('12.501', 2, 'USD')).toThrow();
    expect(() => rescaleMoney(123n, 1, 0)).toThrow();
    expect(rescaleMoney(1200n, 2, 0)).toBe(12n);
    expect(rescaleMoney(123n, 1, 2)).toBe(1230n);
    expect(() => rescaleMoney(9223372036854775807n, 0, 1)).toThrow();
  });

  test('normalizes historical scales and allows total sums beyond BIGINT', () => {
    expect(
      combineMoney([
        { currencyCode: 'USD', minorUnit: 1, amountMinor: 123n },
        { currencyCode: 'USD', minorUnit: 2, amountMinor: 123n },
        { currencyCode: 'JPY', minorUnit: 0, amountMinor: 9223372036854775807n },
        { currencyCode: 'JPY', minorUnit: 0, amountMinor: 9223372036854775807n },
      ]),
    ).toEqual([
      { currencyCode: 'JPY', minorUnit: 0, amount: '18446744073709551614' },
      { currencyCode: 'USD', minorUnit: 2, amount: '13.53' },
    ]);
  });
});

describe('expense addition', () => {
  test('sums exact decimal amounts and preserves the selected currency input scale', () => {
    expect(addExpenseAmounts('0.10 + 0.20 + 1', 2, 'USD')).toBe('1.30');
    expect(addExpenseAmounts('820 + 580', 0, 'JPY')).toBe('1400');
    expect(addExpenseAmounts('820 + 580', 2, 'TWD')).toBe('1400');
    expect(addExpenseAmounts('9007199254740993 + 2', 0, 'JPY')).toBe('9007199254740995');
  });

  test.each([
    ['820+', 0, 'JPY'],
    ['820+580.5', 0, 'JPY'],
    ['1+2.0', 2, 'TWD'],
    ['1-2', 2, 'USD'],
    ['9223372036854775807+1', 0, 'JPY'],
  ] as const)('rejects invalid expressions: %s (%s, %s)', (expression, precision, currency) => {
    expect(() => addExpenseAmounts(expression, precision, currency)).toThrow(RangeError);
  });
});
