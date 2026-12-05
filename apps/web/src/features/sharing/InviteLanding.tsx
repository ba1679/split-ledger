import React, { useEffect, useId, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ApiError, apiRequest, type Trip } from '../../api/index.js';
import { LanguageMenu } from '../../components/LanguageMenu.js';
import { QueryState } from '../../components/QueryState.js';
import { ActionButton } from '../../components/waiting/ActionButton.js';
import { Button } from '../../components/ui/button.js';
import { startGoogleSignIn, useSession } from '../auth/session.js';
import { invitationPath, postSharing, type InvitationPreview } from './api.js';
import { SharingFeedback } from './SharingFeedback.js';
import { useSharingCommand } from './use-sharing-command.js';
import './messages.js';
import './sharing.css';

const inviteStorageKey = 'travel-ledger.active-invite';
const tokenPattern = /^[A-Za-z0-9_-]{32,128}$/;

function pendingToken() {
  const fragment = new URLSearchParams(window.location.hash.slice(1));
  try {
    const token = fragment.has('token')
      ? fragment.get('token')
      : sessionStorage.getItem(inviteStorageKey);

    return token && tokenPattern.test(token) ? token : null;
  } catch {
    const token = fragment.get('token');

    return token && tokenPattern.test(token) ? token : null;
  }
}

export function InviteLanding() {
  const [entry, setEntry] = useState(() => ({ token: pendingToken(), generation: 0 }));
  useEffect(() => {
    function captureFragment() {
      if (!window.location.hash) return;
      const token = pendingToken();
      window.history.replaceState(
        window.history.state,
        '',
        window.location.pathname + window.location.search,
      );
      try {
        if (token) sessionStorage.setItem(inviteStorageKey, token);
        else sessionStorage.removeItem(inviteStorageKey);
      } catch {
        // The current view still has its in-memory invitation.
      }
      setEntry((prior) =>
        prior.token === token ? prior : { token, generation: prior.generation + 1 },
      );
    }

    captureFragment();
    window.addEventListener('hashchange', captureFragment);

    return () => window.removeEventListener('hashchange', captureFragment);
  }, []);

  return <InvitationFlow key={entry.generation} token={entry.token} />;
}

function InvitationFlow({ token }: { token: string | null }) {
  const { t } = useTranslation();
  const { account, signOut } = useSession();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [params] = useSearchParams();
  const [signingIn, setSigningIn] = useState(false);
  const [loginFailed, setLoginFailed] = useState(false);
  const entry = useId();
  const request = useSharingCommand();
  const preview = useQuery({
    queryKey: ['account', account?.id, 'invite-preview', entry],
    queryFn: ({ signal }) =>
      apiRequest<InvitationPreview>('/api/invitations/preview', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token }),
        signal,
      }),
    enabled: Boolean(account && token),
    retry: false,
    gcTime: 0,
  });

  async function login() {
    setSigningIn(true);
    setLoginFailed(false);
    try {
      const result = await startGoogleSignIn(invitationPath);
      if (result.error) throw new Error(result.error.message);
    } catch {
      setLoginFailed(true);
      setSigningIn(false);
    }
  }

  async function openLedger(tripId: string, stillActive: () => boolean) {
    await apiRequest<Trip>(`/api/trips/${tripId}`);
    await client.invalidateQueries({ queryKey: ['account', account!.id, 'trips'] });
    if (!stillActive()) return;
    try {
      sessionStorage.removeItem(inviteStorageKey);
    } catch {
      // Safari may disallow storage in some browsing contexts.
    }
    navigate(`/trips/${tripId}`, { replace: true, state: { companionOnboarding: true } });
  }

  function accept() {
    const invitation = preview.data!;
    const operationId = crypto.randomUUID();
    void request.execute({
      operationId,
      kind: 'accept_invitation',
      send: () => postSharing('/api/invitations/accept', { token, operationId }),
      complete: (stillActive) => openLedger(invitation.tripId, stillActive),
    });
  }

  const unavailable = preview.error instanceof ApiError && preview.error.status === 409;
  const unmatched = preview.error instanceof ApiError && preview.error.status === 404;

  return (
    <main
      className="invitation-page"
      data-preview={preview.data && !preview.error ? 'ready' : undefined}
    >
      <header className="invitation-hero">
        <div className="invitation-topbar">
          <Link to={account ? '/trips' : '/'} className="brand">
            <span className="brand-mark" aria-hidden="true">
              t.
            </span>
            {t('app.title')}
          </Link>
          {!account ? <LanguageMenu className="invitation-language" /> : null}
        </div>
        <div>
          <p className="eyebrow">{t('sharing.invitation')}</p>
          <h1>{t('sharing.invitationTitle')}</h1>
        </div>
      </header>
      <section className="invitation-panel">
        {!token || unavailable ? (
          <p role="alert">{t('sharing.unavailable')}</p>
        ) : !account ? (
          <>
            <p>{t('sharing.loginNeeded')}</p>
            <ActionButton
              busy={signingIn}
              label={t('login.google')}
              busyLabel={t('login.googlePending')}
              onClick={() => void login()}
            />
            {loginFailed || params.has('error') ? <p role="alert">{t('login.retry')}</p> : null}
          </>
        ) : unmatched ? (
          <>
            <p role="alert">{t('sharing.accountUnavailable')}</p>
            <Button onClick={() => void signOut(invitationPath)}>
              {t('sharing.switchAccount')}
            </Button>
          </>
        ) : preview.data && !preview.error ? (
          <>
            <h2>{preview.data.tripName}</h2>
            <p className="muted">{t('sharing.signedIn')}</p>
            {preview.data.state === 'accepted' ? (
              <Button asChild>
                <Link to={`/trips/${preview.data.tripId}`} state={{ companionOnboarding: true }}>
                  {t('sharing.openLedger')}
                </Link>
              </Button>
            ) : (
              <ActionButton
                busy={request.busy}
                label={t('sharing.accept')}
                disabled={request.locked}
                onClick={accept}
              />
            )}
            <SharingFeedback request={request} />
          </>
        ) : (
          <QueryState
            label={t('sharing.invitation')}
            layout="form"
            pending={preview.isPending}
            fetchStatus={preview.fetchStatus}
            error={preview.error}
            retry={() => void preview.refetch()}
          />
        )}
      </section>
    </main>
  );
}
