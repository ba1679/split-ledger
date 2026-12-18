import type { KeyboardEvent, MouseEvent } from 'react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FormDialog } from '../../components/FormDialog.js';
import { displayAmount } from './money.js';

const keys = [
  '7',
  '8',
  '9',
  'back',
  '4',
  '5',
  '6',
  'clear',
  '1',
  '2',
  '3',
  '+',
  '0',
  '00',
  '.',
  'done',
];

export function ExpenseCalculator({
  expression,
  result,
  currency,
  decimals,
  sharePreview,
  onChange,
  onComplete,
  onCancel,
}: {
  expression: string;
  result: string | null;
  currency: string;
  decimals: number;
  sharePreview?: string;
  onChange: (expression: string) => void;
  onComplete: (result: string) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [attempted, setAttempted] = useState(false);
  const errorId = useId();

  function apply(key: string) {
    if (key === 'done') {
      if (result !== null) onComplete(result);
      else setAttempted(true);

      return;
    }

    if (key === '.' && decimals === 0) return;
    const next = key === 'back' ? expression.slice(0, -1) : key === 'clear' ? '' : expression + key;
    if (next.length <= 256) onChange(next);
    setAttempted(false);
  }

  function pressKey(event: MouseEvent<HTMLButtonElement>) {
    apply(event.currentTarget.value);
  }

  function useKeyboard(event: KeyboardEvent) {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === 'Tab') {
      // Safari may skip buttons with its default keyboard navigation settings.
      const controls = [
        ...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'),
      ];
      const active = controls.findIndex((control) => control === document.activeElement);
      const direction = event.shiftKey ? -1 : 1;
      const index =
        active < 0
          ? event.shiftKey
            ? controls.length - 1
            : 0
          : (active + direction + controls.length) % controls.length;

      event.preventDefault();
      controls[index]?.focus();

      return;
    }

    const key = event.key === 'Backspace' ? 'back' : event.key === 'Delete' ? 'clear' : event.key;
    if (key === 'back' || key === 'clear' || /^[0-9.+]$/.test(key)) {
      event.preventDefault();
      apply(key);
    }
  }

  return (
    <FormDialog
      title={`${t('expenses.calculatorTitle')} · ${currency}`}
      className="expense-calculator"
      onClose={onCancel}
    >
      <div onKeyDown={useKeyboard}>
        <button type="button" className="expense-calculator-cancel" onClick={onCancel}>
          {t('common.cancel')}
        </button>
        <div
          className="expense-calculator-summary"
          aria-describedby={attempted ? errorId : undefined}
        >
          <span>{expression.replaceAll('+', ' + ') || '0'}</span>
          <output aria-live="polite">{result === null ? '—' : `= ${displayAmount(result)}`}</output>
        </div>
        {sharePreview ? (
          <p>
            {t('expenses.perPerson')} <output>{sharePreview}</output>
          </p>
        ) : null}
        {attempted && result === null ? (
          <p id={errorId} className="error" role="alert">
            {t('expenses.amountRequired')}
          </p>
        ) : null}
        <div className="expense-calculator-grid">
          {keys.map((key) => (
            <button
              key={key}
              type="button"
              value={key}
              className={key === 'done' ? 'expense-calculator-done' : undefined}
              disabled={key === '.' && decimals === 0}
              onClick={pressKey}
            >
              {key === 'done'
                ? t('expenses.calculatorDone')
                : key === 'back'
                  ? t('expenses.calculatorBack')
                  : key === 'clear'
                    ? t('expenses.calculatorClear')
                    : key}
            </button>
          ))}
        </div>
      </div>
    </FormDialog>
  );
}
