import React, { useId, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { apiRequest, type ItemList, type TripMember } from '../../api/index.js';
import { FormDialog } from '../../components/FormDialog.js';
import { Icon } from '../../components/Icon.js';
import { QueryState } from '../../components/QueryState.js';
import { Input } from '../../components/ui/input.js';
import { Button } from '../../components/ui/button.js';
import { useSession } from '../auth/session.js';
import { tripReadOptions } from '../trips/trip-query.js';
import {
  deleteSharing,
  makeInvitationLink,
  newInvitationToken,
  postSharing,
  type Claim,
  type Invitation,
  type TripShare,
} from './api.js';
import { SharingFeedback } from './SharingFeedback.js';
import { useSharingCommand } from './use-sharing-command.js';
import './messages.js';
import './sharing.css';

type Decision = { id: string; kind: 'revoke' | 'remove' | 'reject' };

export function TripSharing() {
  const { t } = useTranslation();
  const { tripId } = useParams();
  const { account } = useSession();
  const client = useQueryClient();
  const trip = useQuery(tripReadOptions(account!.id, tripId));
  const base = `/api/trips/${tripId}`;
  const listsKey = ['account', account!.id, 'sharing-management', tripId] as const;
  const lists = useQuery({
    queryKey: listsKey,
    enabled: trip.data?.access?.role === 'owner' && !trip.error,
    queryFn: async ({ signal }) => {
      const [invites, shares, claims, members] = await Promise.all([
        apiRequest<ItemList<Invitation>>(`${base}/invitations`, { signal }),
        apiRequest<ItemList<TripShare>>(`${base}/shares`, { signal }),
        apiRequest<ItemList<Claim>>(`${base}/claims`, { signal }),
        apiRequest<ItemList<TripMember>>(`${base}/members`, { signal }),
      ]);

      return {
        invites: invites.items,
        shares: shares.items,
        claims: claims.items,
        members: members.items,
      };
    },
  });
  const [email, setEmail] = useState('');
  const [created, setCreated] = useState<{ id: string; link: string } | null>(null);
  const [copy, setCopy] = useState<'copied' | 'copyError' | null>(null);
  const [decision, setDecision] = useState<Decision | null>(null);
  const emailId = useId();
  const request = useSharingCommand();
  const disabled = request.locked;

  async function refresh() {
    await client.invalidateQueries({ queryKey: listsKey, exact: true });
  }

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;
    const id = crypto.randomUUID();
    const operationId = crypto.randomUUID();
    const token = newInvitationToken();
    const data = { id, operationId, token, invitedEmail: email.trim() };
    await request.execute({
      operationId,
      resourceId: id,
      kind: 'create_invitation',
      message: 'sharing.createSuccess',
      send: () => postSharing(`${base}/invitations`, data),
      complete: async () => {
        setCreated({ id, link: makeInvitationLink(token) });
        setCopy(null);
        await refresh();
      },
    });
  }

  async function copyLink(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopy('copied');
    } catch {
      setCopy('copyError');
    }
  }

  function manage(action: Decision | { id: string; kind: 'approve' }) {
    const operationId = crypto.randomUUID();
    const endpoints = {
      remove: { path: `${base}/shares/${action.id}`, kind: 'end_share' },
      revoke: { path: `${base}/invitations/${action.id}`, kind: 'revoke_invitation' },
      approve: { path: `${base}/claims/${action.id}/approve`, kind: 'approve_claim' },
      reject: { path: `${base}/claims/${action.id}/reject`, kind: 'reject_claim' },
    };
    const endpoint = endpoints[action.kind];
    void request.execute({
      operationId,
      resourceId: action.id,
      kind: endpoint.kind,
      message: `sharing.${action.kind}Success`,
      send: () =>
        action.kind === 'remove' || action.kind === 'revoke'
          ? deleteSharing(endpoint.path, operationId)
          : postSharing(endpoint.path, { operationId }),
      complete: async () => {
        if (created?.id === action.id) setCreated(null);
        setDecision(null);
        await refresh();
      },
    });
  }

  const back = (
    <Link className="back" to={`/trips/${tripId}/members`}>
      <Icon name="back" />
      {t('common.members')}
    </Link>
  );
  if (!trip.data || trip.error || trip.data.access?.role !== 'owner') {
    return (
      <>
        {back}
        {trip.data && !trip.error ? (
          <p role="alert" className="error">
            {t('sharing.unavailable')}
          </p>
        ) : (
          <QueryState
            label={t('sharing.title')}
            layout="list"
            pending={trip.isPending}
            error={trip.error}
            fetchStatus={trip.fetchStatus}
            retry={() => void trip.refetch()}
          />
        )}
      </>
    );
  }
  const pending = lists.data?.invites.filter((invite) => invite.state === 'pending') ?? [];
  const current = pending.find((invite) => invite.id === created?.id);
  const claims = lists.data?.claims.filter((claim) => claim.state === 'pending') ?? [];

  return (
    <div className="sharing-page">
      {back}
      <header className="page-head">
        <div>
          <h1>{t('sharing.title')}</h1>
          <p className="muted">{trip.data.name}</p>
        </div>
      </header>
      {!decision ? <SharingFeedback request={request} /> : null}
      <div className="sharing-grid">
        <section className="sharing-card" aria-labelledby="invite-heading">
          <h2 id="invite-heading">{t('sharing.invite')}</h2>
          <form onSubmit={(event) => void create(event)}>
            <label htmlFor={emailId}>{t('sharing.email')}</label>
            <Input
              id={emailId}
              type="email"
              required
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.currentTarget.value)}
            />
            <p className="muted">{t('sharing.inviteHint')}</p>
            <Button type="submit" disabled={disabled || !email.trim()}>
              {t('sharing.create')}
            </Button>
          </form>
        </section>
        <section className="sharing-card" aria-labelledby="share-members-heading">
          <h2 id="share-members-heading">{t('sharing.members')}</h2>
          {lists.data && !lists.error ? (
            <ul className="sharing-list">
              <li>
                {account?.name} · {t('sharing.owner')}
              </li>
              {lists.data.shares.map((share) => (
                <li key={share.id}>
                  <span>
                    {share.accountName} · {t('sharing.joined')}
                  </span>
                  <p id={`sharing-email-${share.id}`} className="muted sharing-account-detail">
                    {share.invitedEmail}
                  </p>
                  {!share.linkedMemberId ? (
                    <p className="muted sharing-account-detail">{t('sharing.companionUnlinked')}</p>
                  ) : null}
                  <Button
                    variant="outline"
                    className="sharing-danger"
                    aria-describedby={`sharing-email-${share.id}`}
                    disabled={disabled}
                    onClick={() => setDecision({ id: share.id, kind: 'remove' })}
                  >
                    {t('sharing.removeNamed', { name: share.accountName })}
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <QueryState
              label={t('sharing.members')}
              layout="list"
              pending={lists.isPending}
              fetchStatus={lists.fetchStatus}
              error={lists.error}
              retry={() => void lists.refetch()}
            />
          )}
          {!lists.error && lists.data?.shares.some((share) => !share.linkedMemberId) ? (
            <p className="muted sharing-companion-help">
              {t('sharing.companionSetup')}{' '}
              <Link to={`/trips/${tripId}/members`}>{t('sharing.manageCompanions')}</Link>
            </p>
          ) : null}
        </section>
      </div>
      {lists.data && !lists.error ? (
        <>
          {current && created ? (
            <section className="sharing-card sharing-current-invite">
              <h2>
                {t('sharing.currentInvite')} · <span>{t('sharing.pending')}</span>
              </h2>
              <p>{current.invitedEmail}</p>
              <div className="share-actions">
                <Button
                  variant="outline"
                  onClick={() => {
                    void copyLink(created.link);
                  }}
                >
                  {t('sharing.copy')}
                </Button>
                <Button
                  variant="outline"
                  className="sharing-danger"
                  disabled={disabled}
                  onClick={() => setDecision({ id: current.id, kind: 'revoke' })}
                >
                  {t('sharing.revoke')}
                </Button>
              </div>
              {copy ? (
                <p role={copy === 'copied' ? 'status' : 'alert'}>{t(`sharing.${copy}`)}</p>
              ) : null}
              {copy === 'copyError' ? (
                <Input aria-label={t('sharing.link')} readOnly value={created.link} />
              ) : null}
            </section>
          ) : null}
          {pending.some((invite) => invite.id !== current?.id) ? (
            <section className="sharing-card">
              <h2>{t('sharing.oldInvites')}</h2>
              <ul className="sharing-list">
                {pending
                  .filter((invite) => invite.id !== current?.id)
                  .map((invite) => (
                    <li key={invite.id}>
                      <span>{invite.invitedEmail}</span>
                      <p className="muted">{t('sharing.pendingHint')}</p>
                      <Button
                        variant="outline"
                        className="sharing-danger"
                        disabled={disabled}
                        onClick={() => setDecision({ id: invite.id, kind: 'revoke' })}
                      >
                        {t('sharing.revoke')}
                      </Button>
                    </li>
                  ))}
              </ul>
            </section>
          ) : null}
          {pending.length === 0 ? (
            <section className="sharing-card">
              <h2>{t('sharing.oldInvites')}</h2>
              <p className="muted">{t('sharing.noInvites')}</p>
            </section>
          ) : null}
          {claims.length ? (
            <section className="sharing-card">
              <h2>{t('sharing.approval')}</h2>
              <ul className="sharing-list">
                {claims.map((claim) => {
                  const share = lists.data!.shares.find((entry) => entry.id === claim.shareId);
                  const member = lists.data!.members.find((entry) => entry.id === claim.memberId);

                  return (
                    <li className="sharing-claim-row" key={claim.id}>
                      <span id={`sharing-review-${claim.id}`}>
                        {share?.invitedEmail} →{' '}
                        {claim.nickname
                          ? t('sharing.nicknameRequest', { name: claim.nickname })
                          : member?.name}
                      </span>
                      <div className="share-actions">
                        <Button
                          disabled={disabled}
                          aria-describedby={`sharing-review-${claim.id}`}
                          onClick={() => manage({ id: claim.id, kind: 'approve' })}
                        >
                          {t('sharing.approve')}
                        </Button>
                        <Button
                          variant="outline"
                          className="sharing-danger"
                          aria-describedby={`sharing-review-${claim.id}`}
                          disabled={disabled}
                          onClick={() => setDecision({ id: claim.id, kind: 'reject' })}
                        >
                          {t('sharing.reject')}
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}
        </>
      ) : null}
      {decision ? (
        <FormDialog
          title={t(`sharing.${decision.kind}`)}
          description={t(`sharing.${decision.kind}Description`)}
          busy={request.busy}
          onClose={() => setDecision(null)}
        >
          <SharingFeedback request={request} />
          <div className="form-actions">
            <Button variant="outline" disabled={request.busy} onClick={() => setDecision(null)}>
              {t('common.cancel')}
            </Button>
            <Button variant="destructive" disabled={disabled} onClick={() => manage(decision)}>
              {t(`sharing.${decision.kind}`)}
            </Button>
          </div>
        </FormDialog>
      ) : null}
    </div>
  );
}
