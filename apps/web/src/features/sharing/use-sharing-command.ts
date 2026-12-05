import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { apiErrorMessage, ApiError } from '../../api/index.js';
import { useSession } from '../auth/session.js';
import { isSharingRejection, readSharingReceipt } from './api.js';

interface Command {
  operationId: string;
  kind: string;
  resourceId?: string;
  send: () => Promise<unknown>;
  complete: (stillActive: () => boolean) => void | Promise<void>;
  message?: string;
}

export function useSharingCommand() {
  const client = useQueryClient();
  const { t } = useTranslation();
  const { account } = useSession();
  const running = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
    };
  }, []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [unknown, setUnknown] = useState<Command | null>(null);
  const [committed, setCommitted] = useState<Command | null>(null);
  const [success, setSuccess] = useState('');

  async function execute(command: Command, mode: 'send' | 'verify' | 'finish' = 'send') {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError('');
    setSuccess('');
    const active = () =>
      mounted.current && client.getQueryData<{ id: string }>(['session'])?.id === account?.id;

    async function verify() {
      return Boolean(
        await readSharingReceipt(command.operationId, command.kind, command.resourceId),
      );
    }

    try {
      if (mode === 'verify' && !(await verify())) return;
      if (mode === 'send') {
        try {
          await command.send();
        } catch (failure) {
          if (isSharingRejection(failure)) throw failure;
          if (!(await verify())) {
            if (active()) setUnknown(command);

            return;
          }
        }
      }
      if (!active()) return;
      setUnknown(null);
      setCommitted(command);
      try {
        await command.complete(active);
      } catch {
        if (active()) setError(t('sharing.readError'));

        return;
      }
      if (active()) {
        setCommitted(null);
        setSuccess(command.message ?? '');
      }
    } catch (failure) {
      if (active()) {
        setUnknown(null);
        setError(
          failure instanceof ApiError ? apiErrorMessage(failure) : t('sharing.requestError'),
        );
      }
    } finally {
      running.current = false;
      if (active()) setBusy(false);
    }
  }

  return {
    busy,
    error,
    success,
    unknown: unknown !== null,
    locked: busy || unknown !== null || committed !== null,
    readPending: committed !== null,
    execute,
    verify: () => unknown && execute(unknown, 'verify'),
    retry: () => unknown && execute(unknown),
    retryRead: () => committed && execute(committed, 'finish'),
  };
}
