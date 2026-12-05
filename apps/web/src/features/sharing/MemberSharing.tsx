import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { type Trip, type TripMember } from '../../api/index.js';
import { FormDialog } from '../../components/FormDialog.js';
import { Button } from '../../components/ui/button.js';
import { useSession } from '../auth/session.js';
import { postSharing } from './api.js';
import { CompanionClaim } from './CompanionClaim.js';
import { SharingFeedback } from './SharingFeedback.js';
import { useSharingCommand } from './use-sharing-command.js';
import './messages.js';
import './sharing.css';

export function MemberSharing({ trip, members }: { trip: Trip; members: TripMember[] }) {
  const { t } = useTranslation();
  const { account } = useSession();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [leaving, setLeaving] = useState(false);
  const leaveRequest = useSharingCommand();
  const linked = members.find((member) => member.id === trip.access.linkedMemberId);
  const base = `/api/trips/${trip.id}`;

  function leave() {
    const operationId = crypto.randomUUID();
    void leaveRequest.execute({
      operationId,
      kind: 'end_share',
      send: () => postSharing(`${base}/leave`, { operationId }),
      complete: async (stillActive) => {
        const scope = {
          predicate: ({ queryKey }: { queryKey: readonly unknown[] }) =>
            queryKey[0] === 'account' && queryKey[1] === account!.id && queryKey.includes(trip.id),
        };
        await client.cancelQueries(scope);
        client.removeQueries(scope);
        await client.invalidateQueries({ queryKey: ['account', account!.id, 'trips'] });
        if (stillActive())
          navigate('/trips', {
            replace: true,
            state: { messageKey: 'sharing.leaveSuccess' },
          });
      },
    });
  }

  return (
    <div className="sharing-page">
      <header className="page-head">
        <div>
          <h1>{t('common.members')}</h1>
          <p className="muted">
            {linked ? t('sharing.linked', { name: linked.name }) : t('sharing.unlinked')}
          </p>
        </div>
      </header>
      {!linked ? <CompanionClaim key={trip.access.activeShareId} trip={trip} /> : null}
      <section aria-labelledby="shared-trip-members-title" className="sharing-members-directory">
        <h2 id="shared-trip-members-title">{t('sharing.tripMembers')}</h2>
        <ul className="sharing-list">
          {members.map((member) => (
            <li key={member.id}>
              {member.displayName ?? member.name} ·{' '}
              {t(
                member.role === 'owner'
                  ? 'sharing.owner'
                  : member.isActive
                    ? 'sharing.active'
                    : 'sharing.inactive',
              )}
            </li>
          ))}
        </ul>
      </section>
      <div className="sharing-leave">
        <Button
          variant="ghost"
          className="sharing-danger"
          disabled={leaveRequest.busy}
          onClick={() => setLeaving(true)}
        >
          {t('sharing.leave')}
        </Button>
      </div>
      {leaving ? (
        <FormDialog
          title={t('sharing.leave')}
          description={t('sharing.leaveDescription')}
          busy={leaveRequest.busy}
          onClose={() => setLeaving(false)}
        >
          <SharingFeedback request={leaveRequest} />
          <div className="form-actions">
            <Button
              variant="outline"
              disabled={leaveRequest.busy}
              onClick={() => setLeaving(false)}
            >
              {t('common.cancel')}
            </Button>
            <Button variant="destructive" disabled={leaveRequest.locked} onClick={leave}>
              {t('sharing.leave')}
            </Button>
          </div>
        </FormDialog>
      ) : null}
    </div>
  );
}
