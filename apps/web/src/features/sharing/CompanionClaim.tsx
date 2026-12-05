import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { apiRequest, type ItemList, type Trip } from '../../api/index.js';
import { QueryState } from '../../components/QueryState.js';
import { Button } from '../../components/ui/button.js';
import { useSession } from '../auth/session.js';
import { postSharing } from './api.js';
import { tripReadOptions } from '../trips/trip-query.js';
import { SharingFeedback } from './SharingFeedback.js';
import { useSharingCommand } from './use-sharing-command.js';
import './messages.js';
import './sharing.css';

export function CompanionClaim({ trip, onboarding = false }: { trip: Trip; onboarding?: boolean }) {
  const { t } = useTranslation();
  const { account } = useSession();
  const client = useQueryClient();
  const claimRequest = useSharingCommand();
  const [selected, setSelected] = useState<string | null>(null);
  const base = `/api/trips/${trip.id}`;
  const claimsKey = [
    'account',
    account!.id,
    'member-sharing',
    trip.id,
    trip.access.activeShareId,
  ] as const;
  const choices = useQuery({
    queryKey: claimsKey,
    queryFn: ({ signal }) =>
      apiRequest<ItemList<{ id: string; name: string }>>(`${base}/claimable-members`, { signal }),
  });
  const canClaim = choices.data?.items.some((candidate) => candidate.id === selected);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (claimRequest.locked || !choices.data || (choices.data.items.length > 0 && !canClaim))
      return;
    const operationId = crypto.randomUUID();
    void claimRequest.execute({
      operationId,
      kind: 'link_companion',
      send: () =>
        postSharing(`${base}/companion-link`, {
          operationId,
          ...(canClaim && selected ? { memberId: selected } : {}),
        }),
      complete: async (stillActive) => {
        const authoritative = await apiRequest<Trip>(base);
        if (!stillActive()) return;
        client.setQueryData(tripReadOptions(account!.id, trip.id).queryKey, authoritative);
        await Promise.all(
          ['members', 'settlement', 'totals', 'expense-analysis'].map((resource) =>
            client.invalidateQueries({ queryKey: ['account', account!.id, resource, trip.id] }),
          ),
        );
      },
    });
  }

  return (
    <section className="sharing-card sharing-claim-card" aria-labelledby="claim-heading">
      <h2 id="claim-heading">{t(onboarding ? 'sharing.onboarding' : 'sharing.claim')}</h2>
      {onboarding ? <p className="muted">{t('sharing.onboardingHint')}</p> : null}
      {choices.isPending || choices.error ? (
        <QueryState
          label={t('sharing.claim')}
          layout="form"
          pending={choices.isPending}
          fetchStatus={choices.fetchStatus}
          error={choices.error}
          retry={() => void choices.refetch()}
        />
      ) : (
        <form onSubmit={submit}>
          {choices.data!.items.length ? (
            <>
              <fieldset aria-label={t('sharing.claim')} className="sharing-choices">
                {choices.data!.items.map(({ id, name }) => (
                  <label key={id}>
                    <input
                      type="radio"
                      name="companion"
                      value={id}
                      checked={id === selected}
                      onChange={() => setSelected(id)}
                    />
                    {name}
                  </label>
                ))}
              </fieldset>
              <p className="muted">{t('sharing.claimHint')}</p>
            </>
          ) : (
            <p className="muted">{t('sharing.claimEmpty')}</p>
          )}
          <Button
            type="submit"
            disabled={(choices.data!.items.length > 0 && !canClaim) || claimRequest.locked}
          >
            {t(choices.data!.items.length ? 'sharing.claimSubmit' : 'sharing.joinByGoogle')}
          </Button>
        </form>
      )}
      <SharingFeedback request={claimRequest} />
    </section>
  );
}
