import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ApiError, apiRequest } from '../../api/index.js';
import { Button } from '../../components/ui/button.js';
import { focusPageHeading } from '../../components/focus.js';
import { ActionButton } from '../../components/waiting/ActionButton.js';
import { BusyIndicator } from '../../components/waiting/BusyIndicator.js';
import { Login } from '../auth/Login.js';
import { useSession } from '../auth/session.js';
import type { ConsentView } from './types.js';
import './messages.js';
import './consent.css';

export function Consent() {
  const [params] = useSearchParams();
  const id = params.get('requestId') ?? '';
  const { account } = useSession();
  const valid =
    params.getAll('requestId').length === 1 &&
    /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id);
  if (valid && !account) return <Login consentId={id} />;

  return <Preview key={account?.id} id={valid ? id : ''} accountId={account?.id} />;
}

function Preview({ id, accountId }: { id: string; accountId: string | undefined }) {
  const { t } = useTranslation();
  const path = '/api/mcp/consent/' + id;
  const title = useRef<HTMLHeadingElement>(null);
  const [submitting, setSubmitting] = useState<string | null>(null);
  const busy = submitting !== null;
  const decision = useRef<HTMLInputElement>(null);
  const query = useQuery({
    queryKey: ['account', accountId, 'consent', id],
    queryFn: () =>
      apiRequest<ConsentView>(path, { cache: 'no-store', referrerPolicy: 'no-referrer' }),
    enabled: !!id,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const view = query.data;
  const state = !id
    ? 'expired'
    : query.isPending
      ? 'loading'
      : query.isError
        ? query.error instanceof ApiError && [404, 409].includes(query.error.status)
          ? 'expired'
          : 'unavailable'
        : view?.account.id === accountId &&
            view?.service === 'claude' &&
            view.scopes.length === 2 &&
            view.scopes.includes('ledger.read') &&
            view.scopes.includes('ledger.write')
          ? 'ready'
          : 'expired';
  useEffect(() => {
    focusPageHeading(title.current);
  }, [state]);
  useEffect(() => {
    function restore(event: PageTransitionEvent) {
      if (event.persisted) window.location.reload();
    }

    window.addEventListener('pageshow', restore);

    return () => window.removeEventListener('pageshow', restore);
  }, []);

  return (
    <main className="consent">
      <header className="consent-story">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            t
          </span>
          {t('app.title')}
        </div>
        <div className="consent-mobile">
          <p>{t('consent.eyebrow')}</p>
          <strong>{t('consent.intro')}</strong>
        </div>
        <div className="consent-desktop">
          <strong>{t('consent.tagline')}</strong>
          <p>{t('consent.blurb')}</p>
        </div>
      </header>
      <section className="consent-panel">
        {state === 'loading' ? (
          <BusyIndicator accessibleLabel={t('consent.loading')} />
        ) : state === 'ready' && view ? (
          <>
            <h1 ref={title} tabIndex={-1}>
              <span className="consent-mobile">
                {t('consent.permissions')}
                <span className="sr-only">，{t('consent.heading')}</span>
              </span>
              <span className="consent-desktop">{t('consent.heading')}</span>
            </h1>
            <p className="consent-account">{t('consent.account', { name: view.account.name })}</p>
            <div className="consent-access">
              <h2>
                <span className="consent-mobile">Claude</span>
                <span className="consent-desktop">{t('consent.can')}</span>
              </h2>
              <ul>
                <li>{t('consent.read')}</li>
                <li>{t('consent.write')}</li>
              </ul>
              <p>{t('consent.limit')}</p>
            </div>
            <p className="consent-revoke">{t('consent.revoke')}</p>
            <form
              action={path}
              method="post"
              aria-busy={busy}
              onSubmit={(event) => {
                const button = (event.nativeEvent as SubmitEvent).submitter;
                if (
                  !decision.current ||
                  decision.current.value ||
                  !(button instanceof HTMLButtonElement)
                ) {
                  event.preventDefault();

                  return;
                }
                // no-referrer also strips Origin from native POSTs. Send only the site
                // origin to our own API. Its 303 restores no-referrer before leaving the site.
                const policy = document.createElement('meta');
                policy.name = 'referrer';
                policy.content = 'strict-origin';
                document.head.append(policy);
                decision.current.value = button.value;
                setSubmitting(button.value);
              }}
            >
              <input type="hidden" name="decision" ref={decision} />
              <ActionButton
                type="submit"
                value="approve"
                label={t('consent.approve')}
                busyLabel={t('consent.submitting')}
                busy={submitting === 'approve'}
                disabled={busy}
              />
              <ActionButton
                type="submit"
                value="deny"
                variant="outline"
                label={t('consent.deny')}
                busyLabel={t('consent.submitting')}
                busy={submitting === 'deny'}
                disabled={busy}
              />
            </form>
          </>
        ) : (
          <div className="consent-recovery">
            <h1 tabIndex={-1} ref={title}>
              {t(state === 'unavailable' ? 'consent.unavailable' : 'consent.expired')}
            </h1>
            {state === 'unavailable' ? (
              <Button type="button" onClick={() => void query.refetch()}>
                {t('consent.retry')}
              </Button>
            ) : (
              <p>{t('consent.restart')}</p>
            )}
            <Button asChild variant="outline">
              <Link to="/">{t('consent.home')}</Link>
            </Button>
          </div>
        )}
      </section>
    </main>
  );
}
