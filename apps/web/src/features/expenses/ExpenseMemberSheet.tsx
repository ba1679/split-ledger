import { useState, useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { TripMember } from '../../api/index.js';
import { FormDialog } from '../../components/FormDialog.js';
import { Button } from '../../components/ui/button.js';
import { previewSplit } from './expense-split.js';

export type MemberSheetKind = 'payer' | 'shares';

export function ExpenseMemberSheet({
  kind,
  members,
  selfId,
  applied,
  amount,
  currency,
  precision,
  onClose,
  onComplete,
}: {
  kind: MemberSheetKind;
  members: TripMember[];
  selfId: string | null;
  applied: string[];
  amount: string;
  currency: string;
  precision: number | undefined;
  onClose: () => void;
  onComplete: (ids: string[]) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const choosePayer = kind === 'payer';
  const title = t(choosePayer ? 'expenses.choosePayer' : 'expenses.chooseShares');
  const requiredMessage = t(choosePayer ? 'expenses.payerRequired' : 'expenses.sharesRequired');
  const [draft, setDraft] = useState(applied);
  const [showError, setShowError] = useState(false);
  const validDraft = members.filter((member) => draft.includes(member.id));
  const preview = choosePayer ? null : previewSplit(amount, currency, precision, validDraft.length);

  return (
    <FormDialog title={title} className="expense-member-sheet" onClose={onClose}>
      <div
        className="expense-sheet-members"
        role={choosePayer ? 'radiogroup' : 'group'}
        aria-label={title}
      >
        {members.map((member) => {
          const name = member.displayName ?? member.name;

          return (
            <label className="member-choice" key={member.id}>
              <input
                type={choosePayer ? 'radio' : 'checkbox'}
                name={choosePayer ? id : undefined}
                value={member.id}
                checked={draft.includes(member.id)}
                aria-describedby={showError ? id : undefined}
                onChange={(event) => {
                  const picked = event.target.checked;
                  setDraft((previous) => {
                    if (choosePayer) return [member.id];

                    return picked
                      ? [...previous, member.id]
                      : previous.filter((entry) => entry !== member.id);
                  });
                  if (picked) setShowError(false);
                }}
              />
              <span>{member.id === selfId ? t('expenses.selfMember', { name }) : name}</span>
            </label>
          );
        })}
      </div>
      {showError ? (
        <p id={id} role="alert" className="error">
          {requiredMessage}
        </p>
      ) : null}
      {choosePayer ? null : (
        <div className="share-preview expense-mobile-split-preview">
          <span>{t('expenses.shareCount', { count: validDraft.length })}</span>
          {preview ? (
            <span>
              {t('expenses.perPerson')}{' '}
              <output>
                {preview.approximate ? t('expenses.approximateShare', preview) : preview.value}
              </output>
            </span>
          ) : null}
        </div>
      )}
      <div className="expense-sheet-actions">
        <Button type="button" variant="outline" onClick={onClose}>
          {t('expenses.cancel')}
        </Button>
        <Button
          type="button"
          onClick={() => {
            if (validDraft.length === 0) setShowError(true);
            else onComplete(validDraft.map((member) => member.id));
          }}
        >
          {t('expenses.selectionDone')}
        </Button>
      </div>
    </FormDialog>
  );
}
