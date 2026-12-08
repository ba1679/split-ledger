import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui/button.js';
import type { SplitMode } from './expense-split.js';

const mobileForm = '(max-width: 700px)';

function subscribeMobile(listener: () => void) {
  const query = window.matchMedia(mobileForm);

  query.addEventListener('change', listener);

  return () => query.removeEventListener('change', listener);
}

export function useMobileExpenseForm() {
  return useSyncExternalStore(subscribeMobile, () => window.matchMedia(mobileForm).matches);
}

export type QuickSplitMode = Extract<SplitMode, 'payer' | 'all'>;

export function ExpenseQuickSplits({
  mode,
  hasPayer,
  hasMembers,
  onSelect,
}: {
  mode: QuickSplitMode | null;
  hasPayer: boolean;
  hasMembers: boolean;
  onSelect: (mode: QuickSplitMode) => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="expense-quick-splits">
      {(['payer', 'all'] as const).map((choice) => (
        <Button
          variant="outline"
          type="button"
          key={choice}
          disabled={choice === 'payer' ? !hasPayer : !hasMembers}
          aria-pressed={mode === choice}
          onClick={() => onSelect(choice)}
        >
          {mode === choice ? <span aria-hidden="true">✓</span> : null}
          {t(choice === 'payer' ? 'expenses.splitPayerOnly' : 'expenses.splitEveryone')}
        </Button>
      ))}
    </div>
  );
}
