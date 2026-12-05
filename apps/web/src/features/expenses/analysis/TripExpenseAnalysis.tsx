import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { tripReadOptions } from '../../trips/trip-query.js';
import { getExpenseAnalysis } from '../../../api/expense-analysis.js';
import { useSession } from '../../auth/session.js';
import {
  isTripAccessDenied,
  useLedgerEntryState,
  useUnavailableLedgerCleanup,
} from '../../trips/use-ledger-entry-state.js';
import { TripAccessDenied, TripAccessState } from '../../trips/TripAccessState.js';
import { ChartPie } from 'lucide-react';
import { AnalysisReadState } from './AnalysisReadState.js';
import { Button } from '../../../components/ui/button.js';
import { BusyIndicator } from '../../../components/waiting/BusyIndicator.js';
import { CategorySpendingCard, categoryKey, orderedCategories } from './CategorySpendingCard.js';
import { CategoryInfo, type AnalysisTrigger } from './CategoryInfo.js';
import './analysis.css';
import '../messages.js';

const palette = [
  '#2D6A57',
  '#BC8063',
  '#A58B42',
  '#6C86A0',
  '#8F749B',
  '#B25E5E',
  '#638E89',
  '#A08468',
];

type SelectedCategory = { kind: '個人' | '團體'; id: string; trigger: AnalysisTrigger };

export function TripExpenseAnalysis() {
  const { t } = useTranslation();
  const { tripId } = useParams(),
    { account } = useSession(),
    client = useQueryClient();
  useEffect(() => {
    // Revalidate the credential when entering from an old link or another tab's account.
    void client.invalidateQueries({ queryKey: ['session'] });
  }, [client]);
  const [selection, setSelection] = useState<SelectedCategory | null>(null);
  const returningTo = useRef<SelectedCategory | null>(null);
  const pageElement = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const target = returningTo.current;
    if (selection || !target) return;
    returningTo.current = null;
    const restore = () => {
      const svg = target.trigger instanceof SVGElement;
      const region = t(target.kind === '個人' ? 'expenses.personalTitle' : 'expenses.groupTitle');
      const selector = `[role="region"][aria-label="${region}"] ${svg ? '.recharts-sector' : '.analysis-details button'}[data-category-id="${CSS.escape(target.id)}"]`;
      const current =
        !svg && target.trigger.isConnected
          ? target.trigger
          : pageElement.current?.querySelector<AnalysisTrigger>(selector);
      current?.focus({ preventScroll: true });
    };
    restore();
    // Recharts may replace its path after committing new interaction props.
    const frame = requestAnimationFrame(restore);

    return () => cancelAnimationFrame(frame);
  }, [selection, t]);
  const heading = useRef<HTMLHeadingElement>(null);
  const authority = useLedgerEntryState(tripId, heading);
  const selectionKey = ['account', account!.id, 'analysis-currency', tripId];
  const [selected, setSelected] = useState(() => client.getQueryData<string>(selectionKey));
  const trip = useQuery({
    ...tripReadOptions(account!.id, tripId),
    enabled: authority.data?.state === 'active',
  });
  const analysis = useQuery({
    queryKey: ['account', account!.id, 'expense-analysis', tripId],
    queryFn: ({ signal }) => getExpenseAnalysis(tripId!, signal),
    enabled: authority.data?.state === 'active',
  });
  const accessLost = useUnavailableLedgerCleanup(
    tripId,
    authority.data,
    [authority.error, trip.error, analysis.error].some(isTripAccessDenied),
  );
  const data = analysis.data;
  const unlinked = data?.personalMemberId === null;
  const currency =
    data?.currencies.find((row) => row.currencyCode === selected) ?? data?.currencies[0];
  useEffect(() => {
    if (authority.data?.state === 'active' && currency && selected !== currency.currencyCode) {
      setSelected(currency.currencyCode);
      client.setQueryData(
        ['account', account!.id, 'analysis-currency', tripId],
        currency.currencyCode,
      );
    }
  }, [client, account, tripId, selected, currency, authority.data?.state]);
  useEffect(() => {
    if (!authority.data || authority.data.state === 'active') return;
    returningTo.current = null;
    setSelection(null);
    setSelected(undefined);
  }, [authority.data]);
  if (authority.isPending || authority.error || authority.data.state !== 'active')
    return <TripAccessState authority={authority} tripId={tripId!} heading={heading} />;
  if (accessLost) return <TripAccessDenied />;
  const selectedChart =
    selection?.kind === '團體' ? currency?.group : unlinked ? undefined : currency?.personal;
  const unlinkedNotice = unlinked ? (
    <section className="analysis-empty analysis-message" aria-label={t('expenses.personalTitle')}>
      <h2>{t('expenses.personalTitle')}</h2>
      <p>{t('sharing.unlinkedSpending')}</p>
    </section>
  ) : null;
  const selectedRow = selectedChart?.categories.find((row) => categoryKey(row) === selection?.id);
  const closeInfo = () => {
    returningTo.current = selection;
    setSelection(null);
  };
  const chooseCurrency = (code: string) => {
    setSelection(null);
    setSelected(code);
    client.setQueryData(selectionKey, code);
  };
  const colors = new Map<string, string>();
  if (currency)
    for (const row of [
      ...orderedCategories(currency.personal.categories),
      ...orderedCategories(currency.group.categories),
    ]) {
      const key = categoryKey(row);
      if (!colors.has(key)) colors.set(key, palette[colors.size % palette.length]!);
    }

  return (
    <div className="analysis-page" ref={pageElement} data-fetch-status={analysis.fetchStatus}>
      <Link className="analysis-back" to={`/trips/${tripId}`}>
        {t('expenses.analysisBack', { trip: trip.data?.name ?? t('expenses.tripFallback') })}
      </Link>
      <header className="analysis-heading">
        <div className="eyebrow">SPENDING INSIGHTS</div>
        <h1>{t('common.spendingAnalysis')}</h1>
        <p>{t('expenses.analysisDescription')}</p>
      </header>
      {analysis.isPending || !data ? (
        <AnalysisReadState
          label={t('common.spendingAnalysis')}
          layout="summary"
          pending={analysis.isPending}
          error={analysis.error}
          fetchStatus={analysis.fetchStatus}
          retry={() => {
            void analysis.refetch();
          }}
        />
      ) : (
        <>
          {currency ? (
            <>
              <div className="analysis-currency-control">
                <label htmlFor="analysis-currency">{t('expenses.analysisCurrency')}</label>
                <select
                  id="analysis-currency"
                  value={currency.currencyCode}
                  onChange={(event) => chooseCurrency(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.altKey || event.metaKey || event.ctrlKey) return;
                    const codes = data.currencies.map((row) => row.currencyCode);
                    const current = codes.indexOf(currency.currencyCode);
                    const next =
                      event.key === 'Home'
                        ? 0
                        : event.key === 'End'
                          ? codes.length - 1
                          : event.key === 'ArrowDown'
                            ? Math.min(current + 1, codes.length - 1)
                            : event.key === 'ArrowUp'
                              ? Math.max(0, current - 1)
                              : null;
                    if (next !== null) {
                      event.preventDefault();
                      chooseCurrency(codes[next]!);
                    }
                  }}
                >
                  {data.currencies.map((row) => (
                    <option key={row.currencyCode} value={row.currencyCode}>
                      {row.currencyCode}
                    </option>
                  ))}
                </select>
              </div>
              {analysis.isFetching ? (
                <div className="analysis-update-indicator" aria-busy="true">
                  <BusyIndicator accessibleLabel={t('expenses.analysisUpdating')} />
                </div>
              ) : null}
              {analysis.fetchStatus === 'paused' ? (
                <p className="analysis-update-note" role="status">
                  {t('expenses.analysisOffline')}
                </p>
              ) : analysis.error ? (
                <div className="analysis-update-note error" role="alert">
                  <p>{t('expenses.analysisUpdateFailed')}</p>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      void analysis.refetch();
                    }}
                  >
                    {t('expenses.analysisRetryUpdate')}
                  </Button>
                </div>
              ) : null}
              <div className="analysis-cards">
                {unlinkedNotice ?? (
                  <CategorySpendingCard
                    kind="個人"
                    informationOpen={!!selectedRow}
                    onInspect={(row, trigger) =>
                      setSelection({ kind: '個人', id: categoryKey(row), trigger })
                    }
                    chart={currency.personal}
                    currency={currency.currencyCode}
                    colors={colors}
                  />
                )}
                {data.hasSharedExpenses ? (
                  <CategorySpendingCard
                    kind="團體"
                    informationOpen={!!selectedRow}
                    onInspect={(row, trigger) =>
                      setSelection({ kind: '團體', id: categoryKey(row), trigger })
                    }
                    chart={currency.group}
                    currency={currency.currencyCode}
                    colors={colors}
                  />
                ) : (
                  <div className="analysis-no-shared">{t('expenses.analysisNoShared')}</div>
                )}
              </div>
              <p className="analysis-hint">{t('expenses.analysisHint')}</p>
            </>
          ) : (
            <>
              {unlinkedNotice}
              <section className="analysis-empty analysis-message">
                <ChartPie size={32} aria-hidden="true" />
                <h2>{t('expenses.analysisEmptyTitle')}</h2>
                <p>{t('expenses.analysisEmptyDescription')}</p>
                <Button asChild variant="default">
                  <Link to={`/trips/${tripId}/expenses/new`}>{t('expenses.recordOne')}</Link>
                </Button>
              </section>
            </>
          )}
        </>
      )}
      {selectedRow && selectedChart && currency && selection ? (
        <CategoryInfo
          row={selectedRow}
          chart={selectedChart}
          currency={currency.currencyCode}
          kind={selection.kind}
          onClose={closeInfo}
        />
      ) : null}
    </div>
  );
}
