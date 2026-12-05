import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui/button.js';
import type { useSharingCommand } from './use-sharing-command.js';

export function SharingFeedback({ request }: { request: ReturnType<typeof useSharingCommand> }) {
  const { t } = useTranslation();

  return (
    <>
      {request.error ? (
        <p role="alert" className="error">
          {request.error}
        </p>
      ) : null}
      <p role="status" className="sr-only">
        {request.success ? t(request.success) : ''}
      </p>
      {request.readPending ? (
        <Button variant="outline" disabled={request.busy} onClick={() => void request.retryRead()}>
          {t('sharing.retryRead')}
        </Button>
      ) : null}
      {request.unknown ? (
        <div className="share-actions">
          <p role="status">{t('sharing.unknown')}</p>
          <Button variant="outline" disabled={request.busy} onClick={() => void request.verify()}>
            {t('sharing.verify')}
          </Button>
          <Button variant="outline" disabled={request.busy} onClick={() => void request.retry()}>
            {t('sharing.retry')}
          </Button>
        </div>
      ) : null}
    </>
  );
}
