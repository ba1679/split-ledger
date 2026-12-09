import { Input } from '../../components/ui/input.js';
import { useTranslation } from 'react-i18next';
import { currencyOption } from '../../i18n/currency-options.js';
import { Button } from '../../components/ui/button.js';
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { addExpenseAmounts, parseMoney } from '@split-ledger/shared';
import { expenseDraftKey, type RetainedExpenseDraft } from './expense-draft.js';
import { previewSplit, type SplitMode } from './expense-split.js';
import {
  ExpenseQuickSplits,
  useMobileExpenseForm,
  type QuickSplitMode,
} from './ExpenseSplitControls.js';
import {
  apiRequest,
  apiErrorMessage,
  ApiError,
  type Trip,
  type CurrencyList,
  type Expense,
  type Category,
  type ItemList,
  type TripMember,
} from '../../api/index.js';
import { DateField } from '../../components/DateField.js';
import { dateOnly, localToday, parseDate } from '../../components/date.js';
import { QueryState } from '../../components/QueryState.js';
import { BusyIndicator } from '../../components/waiting/BusyIndicator.js';
import { ActionButton } from '../../components/waiting/ActionButton.js';
import { SearchCombo } from '../../components/SearchCombo.js';
import { FormDialog } from '../../components/FormDialog.js';
import { focusAfterInteraction } from '../../components/focus.js';
import { ExpenseMemberSheet, type MemberSheetKind } from './ExpenseMemberSheet.js';
import { useSession } from '../auth/session.js';
import { displayAmount } from './money.js';
import { ExpenseCalculator } from './ExpenseCalculator.js';
import { ExpenseShares } from './ExpenseShares.js';
import {
  definitelyRejected,
  currentTripState,
  UnavailableTrip,
  OfflineWrite,
  UnconfirmedWrite,
  unconfirmedMessageKey,
  type WriteIntent,
} from './save-outcome.js';
import { TripOperationCheck } from '../trips/TripOperationCheck.js';
import { tripReadOptions } from '../trips/trip-query.js';
import type { TripState } from '../trips/management-api.js';
import { readCategoryPreference, saveCategoryPreference } from '../categories/preference.js';
import { Icon } from '../../components/Icon.js';
import { readCurrencyPreference, saveCurrencyPreference } from './currency-preference.js';
import { readSharingReceipt } from '../sharing/api.js';
import '../sharing/messages.js';
import './messages.js';

type FieldErrors = Partial<
  Record<
    'item' | 'currency' | 'amount' | 'date' | 'payerMemberId' | 'shareMemberIds',
    string | ApiError
  >
>;

export interface ExpenseDraft {
  item: string;
  amount: string;
  currencyCode: string;
  spentOn: string;
  categoryId: string | null;
  payerMemberId: string | null;
  shareMemberIds: string[] | null;
  splitMode?: SplitMode;
}

export function ExpenseForm({ initialDraft }: { initialDraft?: ExpenseDraft } = {}) {
  const { t } = useTranslation();
  const { tripId, expenseId } = useParams(),
    { account } = useSession();
  const trip = useQuery(tripReadOptions(account!.id, tripId));

  const expense = useQuery({
    queryKey: ['account', account!.id, 'expense', tripId, expenseId],
    queryFn: ({ signal }) =>
      apiRequest<Expense>(`/api/trips/${tripId}/expenses/${expenseId}`, { signal }),
    enabled: Boolean(expenseId),
  });

  const shared = trip.data?.access?.role === 'collaborator';
  const denied = (error: unknown) => error instanceof ApiError && error.status === 404;
  const entryKey = `${account!.id}:${tripId}:${expenseId ?? 'new'}`;
  const [verifiedEntry, setVerifiedEntry] = useState<string | null>(null);
  const freshTrip = trip.isFetchedAfterMount && !trip.error;
  const freshExpense = !expenseId || (expense.isFetchedAfterMount && !expense.error);
  useEffect(() => {
    if (shared && freshTrip && freshExpense) setVerifiedEntry(entryKey);
  }, [entryKey, shared, freshTrip, freshExpense]);
  const sharedWaiting = shared && verifiedEntry !== entryKey;

  if (
    !trip.data ||
    sharedWaiting ||
    denied(trip.error) ||
    (expenseId && (!expense.data || denied(expense.error)))
  )
    return (
      <>
        <Link className="back" to={tripId ? `/trips/${tripId}` : '/trips'}>
          <Icon name="back" />
          <span>{t('expenses.backLedger')}</span>
        </Link>
        <QueryState
          label={t('expenses.formRegion')}
          layout="form"
          fetchStatus={
            trip.fetchStatus === 'paused' || expense.fetchStatus === 'paused'
              ? 'paused'
              : trip.fetchStatus
          }
          pending={
            (sharedWaiting && !trip.error && !expense.error) ||
            trip.isPending ||
            Boolean(expenseId && expense.isPending)
          }
          error={trip.error ?? expense.error}
          retry={() => {
            void trip.refetch();
            if (expenseId) void expense.refetch();
          }}
        />
      </>
    );

  return (
    <ExpenseEditor
      key={`${account!.id}:${tripId}:${expenseId ?? 'new'}`}
      trip={trip.data}
      expense={expense.data}
      initialDraft={initialDraft}
      readError={trip.error ?? expense.error}
      reloadExpense={async () => {
        const latest = await expense.refetch();
        if (latest.error) throw latest.error;

        return latest.data ?? null;
      }}
    />
  );
}

function ExpenseEditor({
  trip,
  expense,
  readError,
  initialDraft,
  reloadExpense,
}: {
  trip: Trip;
  initialDraft?: ExpenseDraft;
  expense?: Expense;
  readError: Error | null;
  reloadExpense: () => Promise<Expense | null>;
}) {
  const { t, i18n } = useTranslation();
  const { account } = useSession(),
    navigate = useNavigate(),
    client = useQueryClient();
  const tripId = trip.id;
  const mobileForm = useMobileExpenseForm();
  const mobileSplit = !expense && mobileForm;
  const [calculation, setCalculation] = useState<string | null>(null);
  const amountTrigger = useRef<HTMLButtonElement>(null);
  const [memberSheet, setMemberSheet] = useState<MemberSheetKind | null>(null);
  useEffect(() => {
    if (!mobileSplit) {
      setMemberSheet(null);
      setCalculation(null);
    }
  }, [mobileSplit]);
  const collaborator = trip.access?.role === 'collaborator';
  const unlinked = collaborator && !trip.access.linkedMemberId;
  const baseline = useRef(expense);
  const [revision, setRevision] = useState(expense?.revision);
  const [latest, setLatest] = useState<Expense | null>(null);
  const [conflict, setConflict] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [accessLost, setAccessLost] = useState(false);
  const itemId = useId(),
    amountId = useId();
  const itemInput = useRef<HTMLInputElement>(null),
    amountInput = useRef<HTMLInputElement>(null),
    writing = useRef(false);
  const [id] = useState(() => expense?.id ?? crypto.randomUUID());
  const [item, setItem] = useState(expense?.item ?? initialDraft?.item ?? ''),
    [currency, setCurrency] = useState(
      () =>
        expense?.currencyCode ??
        initialDraft?.currencyCode ??
        readCurrencyPreference(account!.id, tripId) ??
        'JPY',
    ),
    [amount, setAmount] = useState(expense?.amount ?? initialDraft?.amount ?? '');
  const [categoryChoice, setCategory] = useState<string | null>(
    expense ? (expense.category?.id ?? '') : initialDraft ? (initialDraft.categoryId ?? '') : null,
  );
  const [preferredCategory] = useState(() => readCategoryPreference(account!.id));
  const [submittedCategory, setSubmittedCategory] = useState<{
    value: string;
    label: string;
  } | null>(null);
  const [date, setDate] = useState(() =>
    (expense?.spentOn ?? initialDraft?.spentOn ?? dateOnly(localToday())).replaceAll('-', '/'),
  );
  const [payerChoice, setPayerMemberId] = useState<string | null | undefined>(
    () =>
      expense?.payerMemberId ?? initialDraft?.payerMemberId ?? (initialDraft ? null : undefined),
  );
  // Null keeps the default until the user explicitly chooses a share list, including an empty list.
  const [selectedShareMemberIds, setShareMemberIds] = useState<string[] | null>(
    () => expense?.shares.map((share) => share.memberId) ?? initialDraft?.shareMemberIds ?? null,
  );
  const [splitMode, setSplitMode] = useState<SplitMode>(
    () =>
      initialDraft?.splitMode ??
      (selectedShareMemberIds === null ? 'all' : selectedShareMemberIds.length ? 'custom' : 'none'),
  );
  const members = useQuery({
    queryKey: ['account', account!.id, 'members', tripId],
    queryFn: ({ signal }) =>
      apiRequest<ItemList<TripMember>>(`/api/trips/${tripId}/members`, { signal }),
  });
  const { activeMembers, activeMemberIds } = useMemo(() => {
    const activeMembers = members.data?.items.filter((member) => member.isActive) ?? [];

    return { activeMembers, activeMemberIds: activeMembers.map((member) => member.id) };
  }, [members.data]);
  const shareMemberIds = selectedShareMemberIds ?? activeMemberIds;
  const retainedShareMemberIds = members.data ? shareMemberIds : selectedShareMemberIds;
  const defaultPayer = collaborator ? trip.access.linkedMemberId : trip.ownerMemberId;
  const requestedPayer = payerChoice === undefined ? defaultPayer : payerChoice;
  const memberIsActive = (id: string | null) =>
    Boolean(members.data?.items.some((member) => member.id === id && member.isActive));
  const payerMemberId = expense || memberIsActive(requestedPayer) ? requestedPayer : null;
  const validShares = expense || shareMemberIds.every(memberIsActive);
  const activePayer = activeMembers.find((member) => member.id === payerMemberId);
  const activeShares = activeMembers.filter((member) => shareMemberIds.includes(member.id));
  const sharesEveryone =
    activeMembers.length > 0 &&
    activeShares.length === activeMembers.length &&
    shareMemberIds.length === activeMembers.length;
  const sharesOnlyPayer = shareMemberIds.length === 1 && shareMemberIds[0] === payerMemberId;
  const preferAll = splitMode === 'all' && sharesEveryone;
  const [errors, setErrors] = useState<FieldErrors>({}),
    [saveError, setSaveError] = useState<string | Error>('');
  const [deleting, setDeleting] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState<WriteIntent | null>(null);
  const [stateReadRequired, setStateReadRequired] = useState(false);
  const [checkingTrip, setCheckingTrip] = useState(false);
  const stateNotice = useRef<HTMLElement>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;

    return () => {
      alive.current = false;
    };
  }, []);
  const sameOwner = () =>
    alive.current && client.getQueryData<{ id: string }>(['session'])?.id === account!.id;
  const stateKey = ['account', account!.id, 'trip', tripId, 'entry-state', 'expense', id];
  const authority = useQuery<TripState | null>({
    queryKey: stateReadRequired
      ? stateKey
      : ['account', account!.id, 'expense-state-unobserved', tripId, id],
    queryFn: () => null,
    enabled: false,
    gcTime: 0,
  });
  const unavailable = authority.data && authority.data.state !== 'active' ? authority.data : null;
  const stateLocked = stateReadRequired && authority.data?.state !== 'active';

  async function readTripState() {
    setStateReadRequired(true);
    try {
      const current = await currentTripState(tripId);
      if (sameOwner()) client.setQueryData(stateKey, current);

      return current;
    } catch (error) {
      if (sameOwner()) client.setQueryData(stateKey, null);
      throw error;
    }
  }

  function showWriteError(error: Error) {
    if (!sameOwner()) return;
    if (error instanceof ApiError && error.code === 'EXPENSE_REVISION_CONFLICT') {
      setConflict(true);
      setDeleting(false);
      setSaveError('sharing.expenseConflict');

      return;
    }
    setSaveError(error instanceof UnavailableTrip ? '' : error);
    if (error instanceof UnavailableTrip) {
      setDeleting(false);
      void client.cancelQueries({
        predicate: (query) =>
          query.queryKey[0] === 'account' &&
          query.queryKey[1] === account!.id &&
          query.queryKey.includes(tripId) &&
          !query.queryKey.includes('entry-state') &&
          query.queryKey[2] !== 'expense-draft',
      });
    }
    const observed = client.getQueryData<TripState | null>(stateKey);
    if (
      observed !== undefined &&
      observed?.state !== 'active' &&
      !(error instanceof UnconfirmedWrite)
    )
      requestAnimationFrame(() => stateNotice.current?.focus());
  }

  const currencies = useQuery({
    queryKey: ['currencies'],
    queryFn: ({ signal }) => apiRequest<CurrencyList>('/api/currencies', { signal }),
  });

  const categories = useQuery({
    queryKey: collaborator
      ? ['account', account!.id, 'expense-category-options', tripId]
      : ['account', account!.id, 'categories'],
    queryFn: ({ signal }): Promise<ItemList<Pick<Category, 'id' | 'name'>>> =>
      apiRequest(
        collaborator ? `/api/trips/${tripId}/expense-category-options` : '/api/categories',
        { signal },
      ),
  });

  const recent = useQuery({
    enabled: !expense,
    queryKey: ['account', account!.id, 'recent-expense-options', tripId],
    queryFn: ({ signal }) =>
      apiRequest<{
        items: { item: string; category: { id: string; name: string } | null }[];
        currencies: string[];
      }>(`/api/trips/${tripId}/recent-expense-options`, { signal }),
  });

  function selectRecentItem(event: React.MouseEvent<HTMLButtonElement>) {
    const option = recent.data?.items[Number(event.currentTarget.value)];
    if (!option) return;

    setItem(option.item);
    const available = categories.data?.items.some(({ id }) => id === option.category?.id);
    setCategory(available ? option.category!.id : '');
    setErrors((previous) => ({ ...previous, item: undefined }));
  }

  const category =
    categoryChoice ??
    (categories.data?.items.some((option) => option.id === preferredCategory)
      ? preferredCategory!
      : '');

  useQuery({
    queryKey: expenseDraftKey(account!.id, tripId),
    queryFn: (): RetainedExpenseDraft | null => null,
    enabled: false,
    gcTime: Infinity,
  });
  useEffect(() => {
    if (client.getQueryData<{ id: string }>(['session'])?.id !== account!.id) return;
    const key = expenseDraftKey(account!.id, tripId);
    if (!item && !amount) {
      client.removeQueries({ queryKey: key, exact: true });

      return;
    }
    client.setQueryData<RetainedExpenseDraft>(key, {
      id,
      item,
      amount,
      currencyCode: currency,
      spentOn: date,
      categoryId: category || null,
      payerMemberId,
      shareMemberIds: retainedShareMemberIds,
      splitMode,
    });
  }, [
    client,
    account,
    tripId,
    id,
    item,
    amount,
    currency,
    date,
    category,
    payerMemberId,
    retainedShareMemberIds,
    splitMode,
  ]);
  const awaitingPreference =
    categoryChoice === null &&
    Boolean(preferredCategory) &&
    (categories.isPending || Boolean(categories.error));
  const precision =
    expense?.currencyCode === currency
      ? expense.minorUnit
      : currencies.data?.items.find((option) => option.code === currency)?.minorUnit;
  const digits = currency === 'TWD' ? 0 : precision;

  function total(expression: string) {
    try {
      return precision === undefined ? null : addExpenseAmounts(expression, precision, currency);
    } catch {
      return null;
    }
  }

  const desktopTotal = !expense && amount.includes('+') ? total(amount) : null;
  const confirmedAmount = desktopTotal ?? amount;
  const provisionalTotal = calculation === null ? null : total(calculation);
  const previewAmount = calculation === null ? confirmedAmount : (provisionalTotal ?? '');
  const splitPreview = validShares
    ? previewSplit(previewAmount, currency, precision, shareMemberIds.length, Boolean(expense))
    : null;
  const previewValue = splitPreview?.approximate
    ? t('expenses.approximateShare', splitPreview)
    : splitPreview?.value;
  useEffect(() => {
    if (calculation === null) return;
    const frame = requestAnimationFrame(() => {
      const keypad = document.querySelector<HTMLDialogElement>('.expense-calculator[open]');
      const trigger = amountTrigger.current;
      if (!keypad || !trigger) return;

      const overlap =
        trigger.getBoundingClientRect().bottom + 8 - keypad.getBoundingClientRect().top;
      if (overlap > 0) window.scrollBy({ top: overlap, behavior: 'instant' });
    });

    return () => cancelAnimationFrame(frame);
  }, [calculation, previewValue]);

  const shareNames = members.data?.items
    .filter((member) => shareMemberIds.includes(member.id))
    .map((member) => member.displayName ?? member.name)
    .join(t('expenses.nameSeparator'));
  const unlinkedHint = unlinked ? (
    <p className="field-hint expense-companion-hint">
      {t('sharing.unlinkedExpense')}{' '}
      <Link to={`/trips/${tripId}/members`}>{t('sharing.claim')}</Link>
    </p>
  ) : null;

  function selectPayer(memberId: string) {
    setPayerMemberId(memberId);
    if (expense) return;

    if (splitMode === 'payer') setShareMemberIds([memberId]);
    setErrors((previous) => ({ ...previous, payerMemberId: undefined }));
  }

  function applyShares(ids: string[], mode: SplitMode) {
    setShareMemberIds(ids);
    if (expense) return;

    setSplitMode(ids.length ? mode : 'none');
    setErrors((previous) => ({ ...previous, shareMemberIds: undefined }));
  }

  function handleShareChange(event: React.ChangeEvent<HTMLInputElement>) {
    const { checked, value } = event.currentTarget;
    const nextShares = checked
      ? [...shareMemberIds, value]
      : shareMemberIds.filter((memberId) => memberId !== value);

    applyShares(nextShares, 'custom');
  }

  function openMemberSheet(kind: MemberSheetKind, button: HTMLButtonElement) {
    focusAfterInteraction(button);
    setMemberSheet(kind);
  }

  function closeMemberSheet() {
    setMemberSheet(null);
  }

  function handleMemberSheetComplete(ids: string[]) {
    if (memberSheet === 'payer' && ids[0]) selectPayer(ids[0]);
    else applyShares(ids, 'custom');
    closeMemberSheet();
  }

  function selectQuickSplit(mode: QuickSplitMode) {
    if (mode === 'payer') {
      if (payerMemberId) applyShares([payerMemberId], mode);

      return;
    }

    applyShares(activeMemberIds, mode);
  }

  const quickSplits = (
    <ExpenseQuickSplits
      mode={sharesOnlyPayer && !preferAll ? 'payer' : sharesEveryone ? 'all' : null}
      hasPayer={Boolean(payerMemberId)}
      hasMembers={activeMembers.length > 0}
      onSelect={selectQuickSplit}
    />
  );

  function openCalculator(event: React.MouseEvent<HTMLButtonElement>) {
    event.currentTarget.focus();
    setCalculation(confirmedAmount);
  }

  function closeCalculator() {
    setCalculation(null);
  }

  function completeCalculation(value: string) {
    setAmount(value);
    setErrors((previous) => ({ ...previous, amount: undefined }));
    closeCalculator();
  }

  function amountChanged(event: React.ChangeEvent<HTMLInputElement>) {
    const next = event.target.value;
    if (accepted(next) || removesCharacters(next)) {
      setAmount(next);
      setErrors((previous) => ({
        ...previous,
        amount: accepted(next) ? undefined : 'expenses.amountNewCurrency',
      }));
    } else {
      setErrors((previous) => ({ ...previous, amount: 'expenses.amountPositive' }));
    }
  }

  function amountPasted(event: React.ClipboardEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const next =
      amount.slice(0, input.selectionStart ?? 0) +
      event.clipboardData.getData('text') +
      amount.slice(input.selectionEnd ?? amount.length);
    if (!accepted(next)) {
      event.preventDefault();
      setErrors((previous) => ({ ...previous, amount: 'expenses.pastedAmountInvalid' }));
    }
  }

  function accepted(value: string) {
    if (!expense && value.includes('+')) {
      return value.length <= 256 && /^[0-9.+ ]+$/.test(value);
    }

    return (
      value.length <= 25 &&
      (digits === undefined || digits === 0
        ? /^\d*$/
        : new RegExp(`^\\d*(?:\\.\\d{0,${digits}})?$`)
      ).test(value)
    );
  }

  function removesCharacters(next: string) {
    if (next.length >= amount.length || accepted(amount)) return false;

    let index = 0;
    while (index < next.length && amount[index] === next[index]) index++;

    return amount.slice(index + amount.length - next.length) === next.slice(index);
  }

  const currencyOptions =
    currencies.data?.items.map((option) => currencyOption(option, i18n.resolvedLanguage)) ?? [];

  if (expense && !currencyOptions.some((option) => option.value === expense.currencyCode))
    currencyOptions.push({
      value: expense.currencyCode,
      label: `${expense.currencyCode} · ${t('expenses.savedCurrency')}`,
    });

  function displayError(error: string | Error | undefined) {
    if (error instanceof ApiError) return apiErrorMessage(error);
    if (error instanceof UnconfirmedWrite)
      return t('expenses.' + unconfirmedMessageKey(error.intent.kind));
    if (error instanceof OfflineWrite)
      return t(error.kind === 'save' ? 'expenses.offlineSave' : 'expenses.offlineDelete');
    if (error instanceof Error) return error.message;

    return error ? t(error) : '';
  }

  async function saved(kind: WriteIntent['kind']) {
    if (!sameOwner()) return;
    client.removeQueries({ queryKey: expenseDraftKey(account!.id, tripId), exact: true });
    await Promise.all(
      [
        'trip',
        'trips',
        'expense',
        'expenses',
        'expense-analysis',
        'expense-category-options',
        'recent-expense-options',
        'totals',
        'categories',
        'settlement',
        'repayments',
      ].map((resource) =>
        client.invalidateQueries({
          queryKey: ['account', account!.id, resource],
          // The deleted detail would return 404 and unmount the editor before navigation.
          refetchType: kind === 'delete' && resource === 'expense' ? 'none' : 'active',
        }),
      ),
    );
    if (sameOwner()) {
      const messageKey = kind === 'delete' ? 'expenses.deleteSuccess' : 'expenses.saveSuccess';
      navigate(`/trips/${tripId}`, { state: { messageKey } });
    }
  }

  function operationHeaders(operationId: string) {
    return {
      'X-Operation-Id': operationId,
      ...(revision !== undefined ? { 'X-Expected-Expense-Revision': revision } : {}),
    };
  }

  async function confirmWrite(intent: WriteIntent) {
    if (intent.kind === 'delete' && !collaborator) {
      try {
        const current = await readTripState();
        if (current.state !== 'active') return false;
      } catch {
        return false;
      }
    }

    return Boolean(
      await readSharingReceipt(
        intent.operationId,
        intent.operationKind,
        intent.kind === 'delete' ? null : intent.id,
      ),
    );
  }

  async function reloadLatest() {
    setReloading(true);
    try {
      const current = await reloadExpense();
      const original = baseline.current;
      if (!current || !original || !sameOwner()) return;

      if (item.trim() === original.item) setItem(current.item);
      if (date.replaceAll('/', '-') === original.spentOn)
        setDate(current.spentOn.replaceAll('-', '/'));
      if (category === (original.category?.id ?? '')) setCategory(current.category?.id ?? '');
      if (amount === original.amount && currency === original.currencyCode) {
        setCurrency(current.currencyCode);
        setAmount(current.amount);
      }
      if (payerMemberId === original.payerMemberId) setPayerMemberId(current.payerMemberId);
      const formerShares = original.shares
        .map((share) => share.memberId)
        .sort()
        .join();
      if ([...shareMemberIds].sort().join() === formerShares)
        setShareMemberIds(current.shares.map((share) => share.memberId));
      baseline.current = current;
      setLatest(current);
      setRevision(current.revision);
      setConflict(false);
      setDeleting(false);
      setSaveError('');
    } catch (failure) {
      if (failure instanceof Error) showWriteError(failure);
    } finally {
      setReloading(false);
    }
  }

  const mutation = useMutation({
    mutationFn: async (spentOn: string) => {
      if (!navigator.onLine) throw new OfflineWrite('save');

      const operationId = crypto.randomUUID();
      const intent: WriteIntent = {
        kind: 'save',
        operationId,
        operationKind: expense ? 'update_expense' : 'create_expense',
        id,
      };
      const payload = {
        item: item.trim(),
        spentOn,
        categoryId: category || null,
        ...(!expense || amount !== expense.amount ? { amount: confirmedAmount } : {}),
        ...(!expense || currency !== expense.currencyCode ? { currencyCode: currency } : {}),
        ...(!expense ? { id } : {}),
        ...(!expense || payerMemberId !== expense.payerMemberId ? { payerMemberId } : {}),
        ...(!expense ||
        [...shareMemberIds].sort().join() !==
          expense.shares
            .map((share) => share.memberId)
            .sort()
            .join()
          ? { shareMemberIds }
          : {}),
      };

      try {
        return await apiRequest<Expense>(
          `/api/trips/${tripId}/expenses${expense ? `/${id}` : ''}`,
          {
            method: expense ? 'PATCH' : 'POST',
            headers: {
              'content-type': 'application/json',
              ...operationHeaders(operationId),
            },
            body: JSON.stringify(payload),
          },
        );
      } catch (error) {
        if (definitelyRejected(error)) {
          if (collaborator && error instanceof ApiError && error.status === 404) {
            try {
              await apiRequest<Trip>(`/api/trips/${tripId}`);
            } catch (failure) {
              if (failure instanceof ApiError && failure.status === 404 && sameOwner())
                setAccessLost(true);
              throw failure;
            }
          }
          if (
            !collaborator &&
            error instanceof ApiError &&
            ['TRIP_TRASHED', 'TRIP_PURGED', 'NOT_FOUND'].includes(error.code)
          ) {
            let current: TripState;
            try {
              current = await readTripState();
            } catch {
              throw new Error(t('expenses.saveStateUnknown'), {
                cause: error,
              });
            }
            if (current.state !== 'active') throw new UnavailableTrip(current);
          }
          throw error;
        }
        // The original UUID is queried after an unavailable response; no mutation is retried.
        if (await confirmWrite(intent)) return;

        throw new UnconfirmedWrite(intent, error);
      }
    },
    onSuccess: () => saved('save'),
    onError: (error) => {
      showWriteError(error);
      if (error instanceof UnconfirmedWrite) setUnconfirmed(error.intent);
      if (error instanceof ApiError && error.field) {
        const field =
          error.field === 'currencyCode'
            ? 'currency'
            : error.field === 'spentOn'
              ? 'date'
              : error.field;

        if (
          ['item', 'currency', 'amount', 'date', 'payerMemberId', 'shareMemberIds'].includes(field)
        )
          setErrors((previous) => ({ ...previous, [field]: error }));
      }
    },
    onSettled: () => {
      writing.current = false;
    },
  });

  const deletion = useMutation({
    mutationFn: async () => {
      if (!navigator.onLine) throw new OfflineWrite('delete');

      const operationId = crypto.randomUUID();
      try {
        await apiRequest<void>(`/api/trips/${tripId}/expenses/${id}`, {
          method: 'DELETE',
          headers: operationHeaders(operationId),
        });
      } catch (error) {
        if (definitelyRejected(error)) throw error;
        // An unavailable response does not justify a second DELETE.
        const intent: WriteIntent = {
          kind: 'delete',
          operationId,
          operationKind: 'delete_expense',
        };

        if (await confirmWrite(intent)) return;

        throw new UnconfirmedWrite(intent, error);
      }
    },
    onSuccess: () => saved('delete'),
    onError: (error) => {
      showWriteError(error);
      if (error instanceof UnconfirmedWrite) setUnconfirmed(error.intent);
    },
    onSettled: () => {
      writing.current = false;
    },
  });

  const verification = useMutation({
    networkMode: 'always',
    mutationFn: confirmWrite,
    onSuccess: async (confirmed, intent) => {
      if (confirmed) {
        await saved(intent.kind);
      } else setSaveError('expenses.' + unconfirmedMessageKey(intent.kind));
    },
    onError: showWriteError,
    onSettled: () => {
      writing.current = false;
    },
  });

  const busy =
    mutation.isPending || deletion.isPending || verification.isPending || checkingTrip || reloading;
  const categoryOptions = [
    { value: '', label: t('expenses.uncategorized') },
    ...(categories.data?.items.map((option) => ({ value: option.id, label: option.name })) ?? []),
  ];

  if (
    (busy || unconfirmed) &&
    submittedCategory &&
    !categoryOptions.some((option) => option.value === submittedCategory.value)
  )
    categoryOptions.push(submittedCategory);

  async function recheck() {
    if (unconfirmed && !writing.current) {
      writing.current = true;
      try {
        await verification.mutateAsync(unconfirmed);
      } catch {
        /* Rendered by onError. */
      }
    }
  }

  async function checkTripState() {
    if (writing.current) return;
    writing.current = true;
    setCheckingTrip(true);
    try {
      const current = await readTripState();
      if (!sameOwner()) return;
      setSaveError(current.state === 'active' ? 'expenses.tripReady' : '');
      if (current.state === 'active')
        requestAnimationFrame(() => itemInput.current?.focus({ preventScroll: true }));
    } catch {
      if (sameOwner()) setSaveError('expenses.tripStateUnknown');
    } finally {
      writing.current = false;
      if (alive.current) setCheckingTrip(false);
    }
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (
      writing.current ||
      conflict ||
      unconfirmed ||
      stateLocked ||
      awaitingPreference ||
      categories.isPending ||
      categories.error ||
      members.isPending ||
      members.error ||
      currencies.isPending ||
      currencies.error
    )
      return;

    const validation: FieldErrors = {};

    if (!item.trim()) validation.item = 'expenses.itemRequired';
    if (precision === undefined || currencies.error)
      validation.currency = 'expenses.currencyRequired';

    try {
      if (precision === undefined) throw new RangeError();
      if (!expense || amount !== expense.amount || currency !== expense.currencyCode)
        parseMoney(confirmedAmount, precision, currency);
    } catch {
      validation.amount = 'expenses.amountRequired';
    }
    if (!payerMemberId) validation.payerMemberId = 'expenses.payerRequired';
    if (!shareMemberIds.length || !validShares)
      validation.shareMemberIds = 'expenses.sharesRequired';
    const parsed = parseDate(date);

    if (!parsed) validation.date = 'expenses.dateInvalid';

    setErrors(validation);
    setSaveError('');
    if (Object.keys(validation).length) {
      if (validation.item) itemInput.current?.focus();
      else if (validation.amount) (amountTrigger.current ?? amountInput.current)?.focus();

      return;
    }
    if (!navigator.onLine) {
      setSaveError('expenses.offlineSave');

      return;
    }
    // Freeze the effective preference and its display label before any unavailable response can lock this draft.
    setCategory(category);
    setSubmittedCategory(categoryOptions.find((option) => option.value === category) ?? null);
    writing.current = true;
    mutation.mutate(dateOnly(parsed!));
  }

  if (accessLost)
    return (
      <QueryState error={new ApiError(404, 'NOT_FOUND', '')} label={t('expenses.formRegion')} />
    );

  return (
    <>
      {mobileSplit && calculation !== null ? (
        <ExpenseCalculator
          expression={calculation}
          result={provisionalTotal}
          currency={currency}
          decimals={digits ?? 0}
          sharePreview={previewValue}
          onChange={setCalculation}
          onComplete={completeCalculation}
          onCancel={closeCalculator}
        />
      ) : null}
      <Link className="back" to={`/trips/${tripId}`}>
        <Icon name="back" />
        <span>{trip.name}</span>
      </Link>
      <header className="page-head">
        <div>
          <h1>{t(expense ? 'expenses.editTitle' : 'expenses.newTitle')}</h1>
          <p className="muted">
            {t(expense ? 'expenses.editDescription' : 'expenses.newDescription')}
          </p>
        </div>
      </header>
      {stateLocked ? (
        <section ref={stateNotice} tabIndex={-1} className="operation-outcome" role="status">
          <p>
            {unavailable ? new UnavailableTrip(unavailable).message : t('expenses.stateCheckFirst')}
          </p>
          <p>{unconfirmed ? t('expenses.operationUnknown') : t('expenses.draftKept')}</p>
          <div className="expense-state-actions">
            {unavailable ? (
              <Link to={unavailable.state === 'trash' ? '/trips/trash' : '/trips'}>
                {t(unavailable.state === 'trash' ? 'expenses.restoreTrip' : 'expenses.backTrips')}
              </Link>
            ) : null}
            {!unconfirmed ? (
              <TripOperationCheck
                busy={busy}
                onCheck={checkTripState}
                label={t('expenses.recheckTrip')}
                busyLabel={t('expenses.checkingTrip')}
              />
            ) : null}
          </div>
        </section>
      ) : null}
      {readError ? (
        <p className="error" role="alert">
          {t('expenses.readUpdateFailed')}
        </p>
      ) : null}
      <form
        aria-label={t('expenses.formRegion')}
        className="form-panel expense-form"
        data-command-id={id}
        noValidate
        onSubmit={submit}
      >
        <fieldset disabled={busy || Boolean(unconfirmed) || stateLocked}>
          <div className="field">
            <label htmlFor={itemId}>{t('expenses.item')}</label>
            <Input
              id={itemId}
              ref={itemInput}
              value={item}
              onChange={(event) => setItem(event.target.value)}
              placeholder={t('expenses.itemPlaceholder')}
              aria-invalid={Boolean(errors.item)}
              aria-describedby={errors.item ? `${itemId}-error` : undefined}
              required
            />
            <p id={`${itemId}-error`} className="error">
              {displayError(errors.item)}
            </p>
          </div>
          {!recent.isError && recent.data?.items.length ? (
            <div className="expense-recent" role="group" aria-label={t('expenses.recentItems')}>
              <span>{t('expenses.recentItems')}</span>
              <div className="expense-recent-items">
                {recent.data.items.map((option, index) => (
                  <Button
                    key={JSON.stringify([option.item, option.category?.id])}
                    variant="outline"
                    type="button"
                    value={index}
                    disabled={categories.isPending}
                    onClick={selectRecentItem}
                  >
                    {option.item}
                    {option.category ? ` · ${option.category.name}` : ''}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}
          {recent.isError ? (
            <p className="error" role="status">
              {t('expenses.recentOptionsFailed')}
            </p>
          ) : null}
          <div className="expense-money two-col">
            <div className="field">
              <label id={`${amountId}-label`} htmlFor={amountId}>
                {t('expenses.amount')}
              </label>
              {mobileSplit ? (
                <button
                  id={amountId}
                  ref={amountTrigger}
                  className="money-input expense-calculator-trigger"
                  type="button"
                  aria-labelledby={`${amountId}-label`}
                  aria-haspopup="dialog"
                  aria-describedby={`${amountId}-hint ${amountId}-error`}
                  aria-invalid={Boolean(errors.amount)}
                  disabled={digits === undefined}
                  onClick={openCalculator}
                >
                  {previewAmount ? displayAmount(previewAmount) : calculation === null ? '0' : '—'}
                </button>
              ) : (
                <Input
                  id={amountId}
                  ref={amountInput}
                  className="money-input"
                  inputMode={digits === 0 ? 'numeric' : 'decimal'}
                  autoComplete="off"
                  placeholder="0"
                  value={amount}
                  aria-describedby={`${amountId}-hint ${amountId}-error`}
                  aria-invalid={Boolean(errors.amount)}
                  required
                  onChange={amountChanged}
                  onPaste={amountPasted}
                />
              )}
              {desktopTotal !== null ? (
                <output className="field-hint">
                  {currency} {displayAmount(desktopTotal)}
                </output>
              ) : null}
              <p id={`${amountId}-hint`} className="field-hint">
                {digits === undefined
                  ? t('expenses.chooseCurrencyFirst')
                  : digits
                    ? t('expenses.maxDecimals', { currency, digits })
                    : t('expenses.wholeAmount', { currency })}
              </p>
              <p id={`${amountId}-error`} className="error" role="status">
                {displayError(errors.amount)}
              </p>
            </div>
            <SearchCombo
              label={t('expenses.currency')}
              value={currency}
              options={currencyOptions}
              recent={
                !expense && !recent.isError && recent.data
                  ? { label: t('expenses.recentCurrencies'), values: recent.data.currencies }
                  : undefined
              }
              onSelect={(value) => saveCurrencyPreference(account!.id, tripId, value)}
              onChange={(value) => {
                setCurrency(value);
                const nextPrecision =
                  expense?.currencyCode === value
                    ? expense.minorUnit
                    : currencies.data?.items.find((option) => option.code === value)?.minorUnit;
                const nextDigits = value === 'TWD' ? 0 : nextPrecision;
                const unchanged = expense?.currencyCode === value && expense.amount === amount;
                const incompatible =
                  !unchanged &&
                  value &&
                  amount &&
                  nextDigits !== undefined &&
                  !(
                    nextDigits === 0 ? /^\d*$/ : new RegExp(`^\\d*(?:\\.\\d{0,${nextDigits}})?$`)
                  ).test(amount);

                setErrors((previous) => ({
                  ...previous,
                  currency: undefined,
                  amount: incompatible ? 'expenses.amountNewCurrency' : undefined,
                }));
              }}
              error={displayError(errors.currency)}
              pending={currencies.isPending}
              disabled={Boolean(currencies.error)}
            />
            {currencies.error ? (
              <p className="error" role="alert">
                {t('expenses.currencyLoadFailed')}
                <Button
                  variant="ghost"
                  className="text-btn"
                  type="button"
                  onClick={() => {
                    void currencies.refetch();
                  }}
                >
                  {t('expenses.retryCurrencies')}
                </Button>
              </p>
            ) : null}
          </div>
          {mobileSplit && members.data ? (
            <section className="expense-mobile-split" aria-label={t('expenses.sharingMembers')}>
              <div className="expense-split-summary">
                <button
                  type="button"
                  aria-describedby={
                    errors.payerMemberId ? `${itemId}-mobile-payer-error` : undefined
                  }
                  aria-invalid={Boolean(errors.payerMemberId)}
                  aria-haspopup="dialog"
                  onClick={(event) => openMemberSheet('payer', event.currentTarget)}
                >
                  <strong>{t('expenses.payerSummary')}</strong>
                  <span>
                    {activePayer
                      ? activePayer.id === defaultPayer
                        ? t('expenses.selfMember', {
                            name: activePayer.displayName ?? activePayer.name,
                          })
                        : (activePayer.displayName ?? activePayer.name)
                      : t('expenses.choosePayer')}
                  </span>
                  <Icon name="arrow" />
                </button>
                <button
                  type="button"
                  aria-describedby={
                    errors.shareMemberIds ? `${itemId}-mobile-shares-error` : undefined
                  }
                  aria-invalid={Boolean(errors.shareMemberIds)}
                  aria-haspopup="dialog"
                  onClick={(event) => openMemberSheet('shares', event.currentTarget)}
                >
                  <strong>{t('expenses.sharesSummary')}</strong>
                  <span>
                    {activeShares.length
                      ? activeShares
                          .map((member) => member.displayName ?? member.name)
                          .join(t('expenses.nameSeparator'))
                      : t('expenses.chooseShares')}
                  </span>
                  <Icon name="arrow" />
                </button>
              </div>
              <p id={`${itemId}-mobile-payer-error`} className="error" role="alert">
                {displayError(errors.payerMemberId)}
              </p>
              <p id={`${itemId}-mobile-shares-error`} className="error" role="alert">
                {displayError(errors.shareMemberIds)}
              </p>
              {quickSplits}
              {previewValue ? (
                <div className="share-preview expense-mobile-split-preview">
                  <span>{t('expenses.shareCount', { count: shareMemberIds.length })}</span>
                  <span>
                    {t('expenses.perPerson')} <output>{previewValue}</output>
                  </span>
                </div>
              ) : null}
            </section>
          ) : null}
          <div className="two-col">
            <DateField
              label={t('expenses.expenseDate')}
              value={date}
              onChange={setDate}
              error={displayError(errors.date)}
            />
            <div>
              <SearchCombo
                label={t('expenses.category')}
                value={category}
                options={categoryOptions}
                onChange={setCategory}
                onSelect={(value) => saveCategoryPreference(account!.id, value)}
                optional
                pending={categories.isPending}
                disabled={Boolean(categories.error)}
              />
              {categories.error ? (
                <p className="error" role="alert">
                  {t('expenses.categoryLoadFailed')}
                  <Button
                    variant="ghost"
                    type="button"
                    className="text-btn"
                    onClick={() => {
                      void categories.refetch();
                    }}
                  >
                    {t('expenses.retryCategories')}
                  </Button>
                </p>
              ) : null}
            </div>
          </div>
          {mobileSplit && members.data ? unlinkedHint : null}
          {!mobileSplit || !members.data ? (
            <section
              aria-label={t('expenses.sharingMembers')}
              aria-busy={members.isPending || undefined}
              tabIndex={members.isPending ? 0 : -1}
            >
              {members.data ? (
                <div className="expense-sharing">
                  {unlinkedHint}
                  <fieldset
                    className="member-picker"
                    aria-describedby={errors.payerMemberId ? `${itemId}-payer-error` : undefined}
                  >
                    <legend>{t('expenses.whoPaid')}</legend>
                    <div className="member-choices">
                      {members.data.items
                        .filter((member) => member.isActive || member.id === expense?.payerMemberId)
                        .map((member) => (
                          <label key={member.id} className="member-choice">
                            <input
                              type="radio"
                              name={`${id}-payer`}
                              value={member.id}
                              checked={payerMemberId === member.id}
                              disabled={!member.isActive}
                              onChange={() => selectPayer(member.id)}
                              aria-invalid={Boolean(errors.payerMemberId)}
                            />
                            <span>{member.displayName ?? member.name}</span>
                          </label>
                        ))}
                    </div>
                    <p id={`${itemId}-payer-error`} className="error" role="alert">
                      {displayError(errors.payerMemberId)}
                    </p>
                  </fieldset>
                  <fieldset
                    className="member-picker"
                    aria-describedby={errors.shareMemberIds ? `${itemId}-shares-error` : undefined}
                  >
                    <legend>{t('expenses.whoShares')}</legend>
                    {expense ? null : quickSplits}
                    <div className="member-choices">
                      {members.data.items
                        .filter(
                          (member) =>
                            member.isActive ||
                            expense?.shares.some((share) => share.memberId === member.id),
                        )
                        .map((member) => (
                          <label key={member.id} className="member-choice">
                            <input
                              type="checkbox"
                              value={member.id}
                              checked={shareMemberIds.includes(member.id)}
                              disabled={!member.isActive}
                              onChange={handleShareChange}
                              aria-invalid={Boolean(errors.shareMemberIds)}
                            />
                            <span>{member.displayName ?? member.name}</span>
                          </label>
                        ))}
                    </div>
                    <p id={`${itemId}-shares-error`} className="error" role="alert">
                      {displayError(errors.shareMemberIds)}
                    </p>
                  </fieldset>
                  <p className="field-hint">{t('expenses.payerMayNotShare')}</p>
                  {previewValue ? (
                    <div className="share-preview">
                      <div>
                        {t('expenses.eachShare')}
                        <p className="field-hint">{shareNames}</p>
                      </div>
                      <output aria-label={expense ? previewValue : undefined}>
                        {previewValue}
                      </output>
                    </div>
                  ) : null}
                  {expense && !stateLocked ? (
                    <ExpenseShares expense={expense} members={members.data.items} />
                  ) : null}
                </div>
              ) : (
                <>
                  {members.isPending ? (
                    <BusyIndicator accessibleLabel={t('expenses.readingMembers')} />
                  ) : (
                    <QueryState
                      error={members.error}
                      retry={() => {
                        void members.refetch();
                      }}
                    />
                  )}
                </>
              )}
            </section>
          ) : null}
        </fieldset>
        <p className="error" role="alert">
          {displayError(saveError)}
        </p>
        {latest && !conflict ? (
          <p role="status" className="feedback">
            {t('sharing.expenseReloaded')} {latest.item} · {latest.currencyCode}{' '}
            {displayAmount(latest.amount)} · {latest.spentOn}
          </p>
        ) : null}
        {conflict && !deleting ? (
          <ActionButton
            type="button"
            variant="outline"
            busy={reloading}
            label={t('sharing.reloadExpense')}
            onClick={() => void reloadLatest()}
          />
        ) : null}
        {unconfirmed && !deleting ? (
          <TripOperationCheck
            busy={busy}
            onCheck={recheck}
            label={t('expenses.checkAgain')}
            busyLabel={t('expenses.checkingOperation')}
          />
        ) : null}
        <div className="form-actions">
          {expense ? (
            <Button
              variant="ghost"
              className="text-btn danger delete-expense"
              type="button"
              disabled={busy || Boolean(unconfirmed) || stateLocked || conflict}
              onClick={() => {
                setSaveError('');
                setDeleting(true);
              }}
            >
              {t('expenses.deleteExpense')}
            </Button>
          ) : null}
          <Button asChild variant="outline">
            <Link
              aria-disabled={busy}
              onClick={(event) => {
                if (busy) event.preventDefault();
                else if (!unconfirmed)
                  client.removeQueries({
                    queryKey: expenseDraftKey(account!.id, tripId),
                    exact: true,
                  });
              }}
              to={`/trips/${tripId}`}
            >
              {t('expenses.cancel')}
            </Link>
          </Button>
          <ActionButton
            busy={busy}
            label={t('expenses.saveExpense')}
            variant="default"
            disabled={
              busy ||
              Boolean(unconfirmed) ||
              stateLocked ||
              conflict ||
              awaitingPreference ||
              members.isPending ||
              Boolean(members.error) ||
              currencies.isPending ||
              Boolean(currencies.error) ||
              categories.isPending ||
              Boolean(categories.error)
            }
          />
        </div>
      </form>
      {mobileSplit && memberSheet ? (
        <ExpenseMemberSheet
          kind={memberSheet}
          members={activeMembers}
          selfId={defaultPayer}
          applied={
            memberSheet === 'payer' ? (payerMemberId ? [payerMemberId] : []) : shareMemberIds
          }
          amount={amount}
          currency={currency}
          precision={precision}
          onClose={closeMemberSheet}
          onComplete={handleMemberSheetComplete}
        />
      ) : null}
      {deleting && expense && !unavailable ? (
        <FormDialog
          title={t('expenses.deleteTitle')}
          onClose={() => setDeleting(false)}
          busy={busy}
        >
          <p>
            {t('expenses.deleteDescription', {
              item: expense.item,
              currency: expense.currencyCode,
              amount: displayAmount(expense.amount),
            })}
          </p>
          <p className="error" role="alert">
            {displayError(saveError)}
          </p>
          {unconfirmed ? (
            <TripOperationCheck
              busy={busy}
              onCheck={recheck}
              label={t('expenses.checkAgain')}
              busyLabel={t('expenses.checkingOperation')}
            />
          ) : null}
          <div className="form-actions">
            <Button
              variant="outline"
              type="button"
              disabled={busy}
              onClick={() => setDeleting(false)}
            >
              {t('expenses.cancel')}
            </Button>
            <ActionButton
              busy={busy}
              label={t('expenses.confirmDelete')}
              variant="destructive"
              type="button"
              disabled={busy || Boolean(unconfirmed) || stateLocked}
              onClick={() => {
                if (!writing.current && !unconfirmed && !stateLocked) {
                  writing.current = true;
                  deletion.mutate();
                }
              }}
            />
          </div>
        </FormDialog>
      ) : null}
    </>
  );
}
