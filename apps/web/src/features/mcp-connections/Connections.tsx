import React, { useRef, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { ApiError, apiRequest } from '../../api/index.js';
import { Button } from '../../components/ui/button.js';
import { FormDialog } from '../../components/FormDialog.js';
import { useSession } from '../auth/session.js';
import { ActionButton } from '../../components/waiting/ActionButton.js';
import { focusAfterInteraction, focusPageHeading } from '../../components/focus.js';
import type { ActiveConnection, ConnectionStatus } from './types.js';
import './messages.js';
import './connections.css';

function requestOptions() {
  return { signal: AbortSignal.timeout(15000), cache: 'no-store' } as const;
}

const endpoint = '/api/mcp/connections';

export function Connections() {
  const { t } = useTranslation();
  const { account } = useSession();
  const navigate = useNavigate();
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => focusPageHeading(title.current), []);
  const query = useQuery({
    queryKey: ['account', account?.id, 'connections'],
    queryFn: () => apiRequest<{ connections: ActiveConnection[] }>(endpoint, requestOptions()),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  return (
    <section className="connections">
      <Button
        variant="ghost"
        aria-label={t('connections.back')}
        onClick={() =>
          void navigate('/trips', { replace: true, state: { focusConnections: true } })
        }
      >
        <ArrowLeft aria-hidden="true" size={18} />
        {t('common.globalSettings')}
      </Button>
      <h1 tabIndex={-1} ref={title}>
        {t('connections.title')}
      </h1>
      <p>{t('connections.intro')}</p>
      {query.isPending ? (
        <p role="status">{t('connections.loading')}</p>
      ) : query.isError ? (
        <>
          <p role="alert">{t('connections.error')}</p>
          <Button onClick={() => void query.refetch()}>{t('consent.retry')}</Button>
        </>
      ) : query.data.connections.length === 0 ? (
        <>
          <h2>{t('connections.empty')}</h2>
          <p>{t('connections.emptyHint')}</p>
        </>
      ) : (
        query.data.connections.map((connection) => (
          <Connection key={connection.id} connection={connection} />
        ))
      )}
    </section>
  );
}

type Result = ConnectionStatus['state'] | 'unknown' | 'checking';

function Connection({ connection }: { connection: ActiveConnection }) {
  const { t } = useTranslation();
  const keep = useRef<HTMLButtonElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [dialog, setDialog] = useState<'open' | 'busy' | 'failed' | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const busy = dialog === 'busy';
  const path = endpoint + '/' + encodeURIComponent(connection.id);
  useEffect(() => {
    if (dialog === 'failed') focusAfterInteraction(keep.current);
    if (result && !dialog) focusPageHeading(title.current);
  }, [result, dialog]);

  async function request(method: 'GET' | 'DELETE') {
    const response = await apiRequest<ConnectionStatus>(path, {
      method,
      ...requestOptions(),
    });
    if (response.id !== connection.id || !['active', 'revoked', 'expired'].includes(response.state))
      throw new Error('Unexpected connection status');

    return response.state;
  }

  async function check() {
    setResult('checking');
    try {
      setResult(await request('GET'));
    } catch {
      setResult('unknown');
    }
  }

  async function revoke() {
    if (busy) return;
    setDialog('busy');
    try {
      setResult(await request('DELETE'));
      setDialog(null);
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status >= 400 &&
        error.status < 500 &&
        error.status !== 408 &&
        error.status !== 404
      ) {
        setDialog('failed');

        return;
      }
      setDialog(null);
      await check();
    }
  }

  const active = !result || result === 'active';

  return (
    <>
      <article>
        <h2>Claude</h2>
        {result && (
          <h3 ref={title} tabIndex={-1}>
            {t('connections.' + result)}
          </h3>
        )}
        {active ? (
          <>
            <strong>{t('connections.connected')}</strong>
            <p>{t('connections.permissions')}</p>
            <Button
              variant="ghost"
              aria-haspopup="dialog"
              onClick={(event) => {
                focusAfterInteraction(event.currentTarget);
                setResult(null);
                setDialog('open');
              }}
            >
              {t('connections.revoke')}
            </Button>
          </>
        ) : result === 'unknown' ? (
          <Button onClick={() => void check()}>{t('connections.check')}</Button>
        ) : result === 'checking' ? null : (
          <>
            <strong>{t('connections.disconnected')}</strong>
            <p>{t('connections.restart')}</p>
          </>
        )}
      </article>
      {active && <p>{t('connections.hint')}</p>}
      {dialog && (
        <FormDialog
          title={t('connections.confirm')}
          description={t('connections.impact')}
          initialFocus={keep}
          busy={busy}
          onClose={() => setDialog(null)}
        >
          {dialog === 'failed' && (
            <p role="alert" className="error">
              {t('connections.failed')}
            </p>
          )}
          <div className="form-actions">
            <Button variant="outline" ref={keep} disabled={busy} onClick={() => setDialog(null)}>
              {t('connections.keep')}
            </Button>
            <ActionButton
              variant="destructive"
              busy={busy}
              busyLabel={t('connections.busy')}
              label={t('connections.revoke')}
              onClick={() => void revoke()}
            />
          </div>
        </FormDialog>
      )}
    </>
  );
}
