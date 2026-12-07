import { parseMoney } from '@split-ledger/shared';
import { formatShareAmount } from './ExpenseShares.js';

export type SplitMode = 'none' | 'payer' | 'all' | 'custom';

export function previewSplit(
  amount: string,
  currency: string,
  precision: number | undefined,
  count: number,
  historical = false,
) {
  if (precision === undefined || count < 1) return null;

  try {
    const amountMinor = parseMoney(amount, precision, historical ? undefined : currency);
    const divisor = BigInt(count) * 10n ** BigInt(precision);

    return {
      value: `${currency} ${formatShareAmount({
        numerator: amountMinor.toString(),
        denominator: String(count),
        minorUnit: precision,
      })}`,
      approximate: !historical && (amountMinor * 100n) % divisor !== 0n,
    };
  } catch {
    return null;
  }
}
