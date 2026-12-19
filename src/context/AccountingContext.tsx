import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ActivityLogRecord,
  BankName,
  BankSettlementRecord,
  BankTransactionRecord,
  CafeDatabase,
  CardSaleRecord,
  CashCountRecord,
  ConfigSettings,
  DailyNoteRecord,
  DailySaleRecord,
  DailySummaryRecord,
  ExpenseRecord,
  IncomeRecord,
  PlatformSaleRecord,
  PlatformSettlementRecord,
  SpreadsheetInfo,
  SyncStatusState,
  TransactionHistoryRecord,
  UserRecord,
  UserRole,
} from '../types/accounting';
import {
  computeDailyMetrics,
  createEmptyDatabase,
  getAllTransactionIds,
  getCardSaleSettlementTotals,
  getClosedDates,
  getMonthlyReport,
  getPlatformSaleSettlementTotals,
  getWeeklyReportForDate,
  getYearlyReport,
} from '../lib/accounting';
import {
  SHEET_TABS,
  appendSheetRows,
  loadDatabaseFromSheets,
  saveConfigToSheet,
  serializeActivityLog,
  serializeBankSettlement,
  serializeBankTx,
  serializeCardSale,
  serializeCashCount,
  serializeDailyNote,
  serializeDailySale,
  serializeDailySummary,
  serializeExpense,
  serializeIncome,
  serializePlatformSale,
  serializePlatformSettlement,
  serializeTxHistory,
  serializeUser,
  syncReportTab,
  upsertSheetRowByKey,
  GoogleApiAuthError,
} from '../lib/googleSheets';
import { generateUniqueId, getColomboTimestamp, getColomboToday, round2 } from '../lib/format';

export interface ToastMessage {
  id: string;
  kind: 'success' | 'error' | 'warning' | 'info';
  title: string;
  detail?: string;
}

interface QueuedOp {
  id: string;
  label: string;
  run: (token: string, spreadsheetId: string) => Promise<void>;
}

interface AccountingContextValue {
  user: User;
  token: string;
  spreadsheet: SpreadsheetInfo;
  db: CafeDatabase;
  loading: boolean;
  syncStatus: SyncStatusState;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  currentUserRecord: UserRecord;
  role: UserRole;
  isAdmin: boolean;
  isBoss: boolean;
  canWrite: boolean;
  canCloseDay: boolean;
  isDateClosed: (date: string) => boolean;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (kind: ToastMessage['kind'], title: string, detail?: string) => void;
  refreshFromSheets: (silent?: boolean) => Promise<void>;
  retryPendingSync: () => Promise<void>;
  switchSpreadsheet: (info: SpreadsheetInfo) => void;
  disconnectSpreadsheet: () => void;
  onAuthExpired: () => void;

  // Accounting mutations
  addDailySale: (input: Omit<DailySaleRecord, 'id' | 'timestamp' | 'enteredBy' | 'status'>) => Promise<boolean>;
  addIncome: (input: Omit<IncomeRecord, 'id' | 'timestamp' | 'enteredBy' | 'status'>) => Promise<boolean>;
  addExpense: (input: Omit<ExpenseRecord, 'id' | 'timestamp' | 'enteredBy' | 'status'>) => Promise<boolean>;
  addCardSale: (input: Omit<CardSaleRecord, 'id' | 'timestamp' | 'enteredBy' | 'status'>) => Promise<boolean>;
  addPlatformSale: (
    platform: 'PickMe' | 'Uber Eats',
    input: {
      date: string;
      orderCount: number;
      grossSales: number;
      discounts: number;
      refunds: number;
      commission: number;
      otherDeductions: number;
      notes: string;
      initialAmountReceived?: number;
      receivingBank?: BankName;
      settlementReference?: string;
      settlementDate?: string;
    }
  ) => Promise<boolean>;
  addPlatformSettlement: (input: {
    platform: 'PickMe' | 'Uber Eats';
    relatedSaleId: string;
    settlementDate: string;
    amountReceived: number;
    receivingBank: BankName;
    reference: string;
    notes: string;
  }) => Promise<boolean>;
  addBankTransaction: (
    input: Omit<BankTransactionRecord, 'id' | 'timestamp' | 'enteredBy' | 'status'>
  ) => Promise<boolean>;
  addBankSettlement: (input: {
    bank: BankName;
    relatedCardSaleId: string;
    settlementDate: string;
    actualSettlementAmount: number;
    reference: string;
    notes: string;
  }) => Promise<boolean>;
  saveCashCount: (input: {
    date: string;
    denominations: Record<string, number>;
    notes: string;
  }) => Promise<boolean>;
  addDailyNote: (input: {
    date: string;
    category: DailyNoteRecord['category'];
    content: string;
  }) => Promise<boolean>;
  reverseRecord: (
    module:
      | 'Daily Sales'
      | 'Income'
      | 'Expenses'
      | 'Card Sales'
      | 'PickMe Sales'
      | 'Uber Eats Sales'
      | 'Bank Transactions'
      | 'Bank Settlements'
      | 'Platform Settlements'
      | 'Cash Counting'
      | 'Daily Notes',
    id: string,
    reason: string
  ) => Promise<boolean>;
  closeDay: (date: string) => Promise<boolean>;
  reopenDay: (date: string, reason: string) => Promise<boolean>;
  adjustOpeningCash: (date: string, amount: number, reason: string) => Promise<boolean>;
  updateConfig: (patch: Partial<ConfigSettings>, reason: string) => Promise<boolean>;
  upsertUser: (userRec: UserRecord, isNew: boolean) => Promise<boolean>;
  syncReportsToGoogleSheets: () => Promise<boolean>;
}

const AccountingContext = createContext<AccountingContextValue | null>(null);

export function useAccounting(): AccountingContextValue {
  const ctx = useContext(AccountingContext);
  if (!ctx) throw new Error('useAccounting must be used inside AccountingProvider.');
  return ctx;
}

interface ProviderProps {
  user: User;
  token: string;
  spreadsheet: SpreadsheetInfo;
  onChangeSpreadsheet: (info: SpreadsheetInfo) => void;
  onDisconnectSpreadsheet: () => void;
  onAuthExpired: () => void;
  children: React.ReactNode;
}

async function serverValidate(payload: Record<string, unknown>): Promise<{ valid: boolean; errors: string[] }> {
  try {
    const res = await fetch('/api/validate/transaction', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { valid?: boolean; errors?: string[] };
    return { valid: Boolean(data.valid), errors: data.errors ?? [] };
  } catch {
    // Fallback minimal validation if network hiccups
    return { valid: true, errors: [] };
  }
}

export function AccountingProvider({
  user,
  token,
  spreadsheet,
  onChangeSpreadsheet,
  onDisconnectSpreadsheet,
  onAuthExpired,
  children,
}: ProviderProps) {
  const [db, setDb] = useState<CafeDatabase>(() => createEmptyDatabase());
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<string>(() => getColomboToday());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatusState>({
    status: 'idle',
    lastSyncedAt: null,
    pendingCount: 0,
    lastError: null,
  });

  const queueRef = useRef<QueuedOp[]>([]);
  const userEmail = (user.email ?? '').toLowerCase();
  const displayName = user.displayName || userEmail || 'Staff User';

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (kind: ToastMessage['kind'], title: string, detail?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, kind, title, detail }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, kind === 'error' ? 7000 : 4200);
    },
    []
  );

  // Determine active user role from Google Sheets Users tab
  const currentUserRecord = useMemo<UserRecord>(() => {
    const found = db.users.find((u) => u.email.toLowerCase() === userEmail);
    if (found) return found;
    // First-run: if no users registered yet, the connecting Google account acts as Admin
    if (db.users.length === 0) {
      return {
        email: userEmail,
        name: displayName,
        role: 'Admin',
        canCloseDay: true,
        active: true,
        addedAt: getColomboToday(),
        addedBy: 'First-Run Setup',
      };
    }
    return {
      email: userEmail,
      name: displayName,
      role: 'Boss',
      canCloseDay: false,
      active: true,
      addedAt: getColomboToday(),
      addedBy: 'Unregistered (View-Only)',
    };
  }, [db.users, userEmail, displayName]);

  const role = currentUserRecord.role;
  const isAdmin = role === 'Admin' && currentUserRecord.active;
  const isBoss = role === 'Boss' || !currentUserRecord.active;
  const canWrite = (role === 'Admin' || role === 'Accounts Staff') && currentUserRecord.active;
  const canCloseDay =
    currentUserRecord.active && (role === 'Admin' || (role === 'Accounts Staff' && currentUserRecord.canCloseDay));

  const isDateClosed = useCallback(
    (date: string) => db.dailySummaries.some((s) => s.date === date && s.dayStatus === 'Closed'),
    [db.dailySummaries]
  );

  const enqueueAndRun = useCallback(
    async (label: string, fn: (tk: string, ssId: string) => Promise<void>): Promise<boolean> => {
      setSyncStatus((s) => ({ ...s, status: 'syncing', lastError: null }));
      try {
        await fn(token, spreadsheet.id);
        setSyncStatus({
          status: 'synced',
          lastSyncedAt: getColomboTimestamp(),
          pendingCount: queueRef.current.length,
          lastError: null,
        });
        return true;
      } catch (err) {
        if (err instanceof GoogleApiAuthError && err.status === 401) {
          onAuthExpired();
          pushToast('error', 'Google Session Expired', 'Please sign in again to continue syncing.');
          return false;
        }
        const message = err instanceof Error ? err.message : 'Sync failed.';
        queueRef.current.push({ id: generateUniqueId('OP'), label, run: fn });
        setSyncStatus((s) => ({
          ...s,
          status: 'error',
          pendingCount: queueRef.current.length,
          lastError: message,
        }));
        pushToast('warning', `Saved locally — Retry queued`, `${label}: ${message}`);
        return false;
      }
    },
    [token, spreadsheet.id, onAuthExpired, pushToast]
  );

  const refreshFromSheets = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setSyncStatus((s) => ({ ...s, status: 'syncing', lastError: null }));
      try {
        const fresh = await loadDatabaseFromSheets(token, spreadsheet.id);
        setDb(fresh);
        setSyncStatus({
          status: 'synced',
          lastSyncedAt: getColomboTimestamp(),
          pendingCount: queueRef.current.length,
          lastError: null,
        });
      } catch (err) {
        if (err instanceof GoogleApiAuthError && err.status === 401) {
          onAuthExpired();
          return;
        }
        const msg = err instanceof Error ? err.message : 'Failed loading spreadsheet.';
        setSyncStatus((s) => ({ ...s, status: 'error', lastError: msg }));
        if (!silent) pushToast('error', 'Could not sync Google Sheets', msg);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [token, spreadsheet.id, onAuthExpired, pushToast]
  );

  const retryPendingSync = useCallback(async () => {
    if (queueRef.current.length === 0) {
      await refreshFromSheets(true);
      return;
    }
    setSyncStatus((s) => ({ ...s, status: 'syncing', lastError: null }));
    const remaining: QueuedOp[] = [];
    for (const op of queueRef.current) {
      try {
        await op.run(token, spreadsheet.id);
      } catch {
        remaining.push(op);
      }
    }
    queueRef.current = remaining;
    if (remaining.length === 0) {
      setSyncStatus({
        status: 'synced',
        lastSyncedAt: getColomboTimestamp(),
        pendingCount: 0,
        lastError: null,
      });
      pushToast('success', 'All pending changes synchronized', 'Google Sheets is up to date.');
    } else {
      setSyncStatus((s) => ({
        ...s,
        status: 'error',
        pendingCount: remaining.length,
        lastError: `${remaining.length} operation(s) still waiting to sync.`,
      }));
    }
  }, [token, spreadsheet.id, refreshFromSheets, pushToast]);

  // Initial load whenever spreadsheet changes
  useEffect(() => {
    queueRef.current = [];
    refreshFromSheets(false);
  }, [spreadsheet.id, refreshFromSheets]);

  // Efficient background polling respecting configured interval
  useEffect(() => {
    const secs = Math.max(30, db.config.autoPollSeconds || 60);
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible' && queueRef.current.length === 0) {
        refreshFromSheets(true);
      }
    }, secs * 1000);
    return () => window.clearInterval(id);
  }, [db.config.autoPollSeconds, refreshFromSheets]);

  const makeAuditLog = useCallback(
    (action: string, transactionId: string, previousValue: string, newValue: string, reason = ''): ActivityLogRecord => ({
      id: generateUniqueId('LOG'),
      date: getColomboToday(),
      timestamp: getColomboTimestamp(),
      username: userEmail,
      action,
      transactionId,
      previousValue,
      newValue,
      reason,
    }),
    [userEmail]
  );

  const makeTxHistory = (
    id: string,
    date: string,
    timestamp: string,
    module: string,
    description: string,
    amount: number,
    paymentMethod: string,
    bank: string,
    status: 'Active' | 'Reversed' = 'Active'
  ): TransactionHistoryRecord => ({
    id, date, timestamp, module, description, amount: round2(amount), paymentMethod, bank, enteredBy: userEmail, status,
  });

  const guardWritable = useCallback(
    (date: string): boolean => {
      if (!canWrite) {
        pushToast('error', 'View-only access', 'Your account role does not permit modifying accounting records.');
        return false;
      }
      if (isDateClosed(date)) {
        pushToast('warning', `Day ${date} is Closed`, 'Ask an Admin to reopen this date before adding or changing entries.');
        return false;
      }
      return true;
    },
    [canWrite, isDateClosed, pushToast]
  );

  // =========================================================================
  // MUTATIONS
  // =========================================================================

  const addDailySale: AccountingContextValue['addDailySale'] = useCallback(
    async (input) => {
      if (!guardWritable(input.date)) return false;
      const id = generateUniqueId('SALE');
      const timestamp = getColomboTimestamp();

      const val = await serverValidate({
        id,
        date: input.date,
        amount: input.amount,
        channel: input.channel,
        paymentMethod: input.paymentMethod,
        bank: input.bank,
        existingIds: getAllTransactionIds(db),
        closedDates: getClosedDates(db),
      });
      if (!val.valid) {
        pushToast('error', 'Validation failed', val.errors.join(' '));
        return false;
      }

      const record: DailySaleRecord = {
        ...input,
        id,
        timestamp,
        amount: round2(input.amount),
        enteredBy: userEmail,
        status: 'Active',
      };

      const history = makeTxHistory(
        id, record.date, timestamp, 'Daily Sales', record.description || record.channel,
        record.amount, record.paymentMethod, record.bank
      );
      const log = makeAuditLog('Transaction Created', id, '', `${record.channel} / ${record.paymentMethod}: ${record.amount}`);

      // If Direct Bank Transfer sale, automatically mirror a Bank Transaction receipt (linked by ID)
      const linkedBankTx: BankTransactionRecord | null =
        record.paymentMethod === 'Bank Transfer' && record.bank
          ? {
              id: generateUniqueId('BTX'),
              date: record.date,
              timestamp,
              bank: record.bank as BankName,
              transactionType: 'Direct Bank Transfer Received',
              description: `Direct Transfer Sale: ${record.description || record.channel}`,
              amount: record.amount,
              reference: record.reference,
              relatedTransactionId: id,
              notes: record.notes,
              enteredBy: userEmail,
              status: 'Active',
            }
          : null;

      setDb((prev) => ({
        ...prev,
        dailySales: [...prev.dailySales, record],
        bankTransactions: linkedBankTx ? [...prev.bankTransactions, linkedBankTx] : prev.bankTransactions,
        transactionHistory: [...prev.transactionHistory, history],
        activityLog: [...prev.activityLog, log],
      }));

      const ok = await enqueueAndRun(`Daily Sale ${id}`, async (tk, ssId) => {
        await appendSheetRows(tk, ssId, SHEET_TABS.dailySales, [serializeDailySale(record)]);
        if (linkedBankTx) {
          await appendSheetRows(tk, ssId, SHEET_TABS.bankTransactions, [serializeBankTx(linkedBankTx)]);
        }
        await appendSheetRows(tk, ssId, SHEET_TABS.transactionHistory, [serializeTxHistory(history)]);
        await appendSheetRows(tk, ssId, SHEET_TABS.activityLog, [serializeActivityLog(log)]);
      });

      if (ok) pushToast('success', 'Daily sale saved', `${record.paymentMethod} · Rs. ${record.amount.toLocaleString()}`);
      return ok;
    },
    [guardWritable, db, userEmail, makeAuditLog, enqueueAndRun, pushToast]
  );

  const addIncome: AccountingContextValue['addIncome'] = useCallback(
    async (input) => {
      if (!guardWritable(input.date)) return false;
      const id = generateUniqueId('INC');
      const timestamp = getColomboTimestamp();
      const val = await serverValidate({
        id, date: input.date, amount: input.amount,
        bank: input.paymentMethod === 'Bank Transfer' ? input.bank : 'Cash',
        existingIds: getAllTransactionIds(db), closedDates: getClosedDates(db),
      });
      if (!val.valid) {
        pushToast('error', 'Validation failed', val.errors.join(' '));
        return false;
      }

      const record: IncomeRecord = {
        ...input,
        id,
        timestamp,
        amount: round2(input.amount),
        bank: input.paymentMethod === 'Bank Transfer' ? input.bank : 'Cash',
        enteredBy: userEmail,
        status: 'Active',
      };
      const history = makeTxHistory(
        id, record.date, timestamp, 'Income', `${record.category}: ${record.description}`,
        record.amount, record.paymentMethod, record.bank
      );
      const log = makeAuditLog('Transaction Created', id, '', `Other Income (${record.category}): ${record.amount}`);

      const linkedBankTx: BankTransactionRecord | null =
        record.paymentMethod === 'Bank Transfer' && record.bank
          ? {
              id: generateUniqueId('BTX'),
              date: record.date,
              timestamp,
              bank: record.bank as BankName,
              transactionType: 'Direct Bank Transfer Received',
              description: `Other Income (${record.category}): ${record.description}`,
              amount: record.amount,
              reference: record.reference,
              relatedTransactionId: id,
              notes: record.notes,
              enteredBy: userEmail,
              status: 'Active',
            }
          : null;

      setDb((prev) => ({
        ...prev,
        income: [...prev.income, record],
        bankTransactions: linkedBankTx ? [...prev.bankTransactions, linkedBankTx] : prev.bankTransactions,
        transactionHistory: [...prev.transactionHistory, history],
        activityLog: [...prev.activityLog, log],
      }));

      const ok = await enqueueAndRun(`Income ${id}`, async (tk, ssId) => {
        await appendSheetRows(tk, ssId, SHEET_TABS.income, [serializeIncome(record)]);
        if (linkedBankTx) {
          await appendSheetRows(tk, ssId, SHEET_TABS.bankTransactions, [serializeBankTx(linkedBankTx)]);
        }
        await appendSheetRows(tk, ssId, SHEET_TABS.transactionHistory, [serializeTxHistory(history)]);
        await appendSheetRows(tk, ssId, SHEET_TABS.activityLog, [serializeActivityLog(log)]);
      });
      if (ok) pushToast('success', 'Other income recorded', `${record.category} · Rs. ${record.amount.toLocaleString()}`);
      return ok;
    },
    [guardWritable, db, userEmail, makeAuditLog, enqueueAndRun, pushToast]
  );

  const addExpense: AccountingContextValue['addExpense'] = useCallback(
    async (input) => {
      if (!guardWritable(input.date)) return false;
      const id = generateUniqueId('EXP');
      const timestamp = getColomboTimestamp();
      const val = await serverValidate({
        id, date: input.date, amount: input.amount,
        bank: input.paymentMethod === 'Cash' ? 'Cash' : input.paymentMethod,
        existingIds: getAllTransactionIds(db), closedDates: getClosedDates(db),
      });
      if (!val.valid) {
        pushToast('error', 'Validation failed', val.errors.join(' '));
        return false;
      }

      const record: ExpenseRecord = {
        ...input,
        id,
        timestamp,
        amount: round2(input.amount),
        bank: input.paymentMethod === 'Cash' ? 'Cash' : input.paymentMethod,
        enteredBy: userEmail,
        status: 'Active',
      };
      const history = makeTxHistory(
        id, record.date, timestamp, 'Expenses', `${record.category}: ${record.description}`,
        record.amount, record.paymentMethod, record.bank
      );
      const log = makeAuditLog('Transaction Created', id, '', `Expense (${record.category}): ${record.amount}`);

      // Mirror bank withdrawal when paid from a bank account
      const linkedBankTx: BankTransactionRecord | null =
        record.paymentMethod !== 'Cash'
          ? {
              id: generateUniqueId('BTX'),
              date: record.date,
              timestamp,
              bank: record.paymentMethod,
              transactionType: record.category === 'Bank Charges' ? 'Bank Charges' : 'Bank Withdrawal',
              description: `Expense (${record.category}): ${record.description}`,
              amount: record.amount,
              reference: record.reference,
              relatedTransactionId: id,
              notes: record.notes,
              enteredBy: userEmail,
              status: 'Active',
            }
          : null;

      setDb((prev) => ({
        ...prev,
        expenses: [...prev.expenses, record],
        bankTransactions: linkedBankTx ? [...prev.bankTransactions, linkedBankTx] : prev.bankTransactions,
        transactionHistory: [...prev.transactionHistory, history],
        activityLog: [...prev.activityLog, log],
      }));

      const ok = await enqueueAndRun(`Expense ${id}`, async (tk, ssId) => {
        await appendSheetRows(tk, ssId, SHEET_TABS.expenses, [serializeExpense(record)]);
        if (linkedBankTx) {
          await appendSheetRows(tk, ssId, SHEET_TABS.bankTransactions, [serializeBankTx(linkedBankTx)]);
        }
        await appendSheetRows(tk, ssId, SHEET_TABS.transactionHistory, [serializeTxHistory(history)]);
        await appendSheetRows(tk, ssId, SHEET_TABS.activityLog, [serializeActivityLog(log)]);
      });
      if (ok) pushToast('success', 'Expense saved', `${record.category} · Rs. ${record.amount.toLocaleString()}`);
      return ok;
    },
    [guardWritable, db, userEmail, makeAuditLog, enqueueAndRun, pushToast]
  );

  const addCardSale: AccountingContextValue['addCardSale'] = useCallback(
    async (input) => {
      if (!guardWritable(input.date)) return false;
      const id = generateUniqueId('CRD');
      const timestamp = getColomboTimestamp();
      const val = await serverValidate({
        id, date: input.date, amount: input.amount, bank: input.bank,
        channel: input.channel, existingIds: getAllTransactionIds(db), closedDates: getClosedDates(db),
      });
      if (!val.valid) {
        pushToast('error', 'Validation failed', val.errors.join(' '));
        return false;
      }

      const record: CardSaleRecord = {
        ...input,
        id,
        timestamp,
        amount: round2(input.amount),
        enteredBy: userEmail,
        status: 'Active',
      };
      const history = makeTxHistory(
        id, record.date, timestamp, 'Card Sales', `${record.bank} Card Sale`,
        record.amount, 'Card', record.bank
      );
      const log = makeAuditLog('Transaction Created', id, '', `Card Sale (${record.bank}): ${record.amount}`);

      setDb((prev) => ({
        ...prev,
        cardSales: [...prev.cardSales, record],
        transactionHistory: [...prev.transactionHistory, history],
        activityLog: [...prev.activityLog, log],
      }));

      const ok = await enqueueAndRun(`Card Sale ${id}`, async (tk, ssId) => {
        await appendSheetRows(tk, ssId, SHEET_TABS.cardSales, [serializeCardSale(record)]);
        await appendSheetRows(tk, ssId, SHEET_TABS.transactionHistory, [serializeTxHistory(history)]);
        await appendSheetRows(tk, ssId, SHEET_TABS.activityLog, [serializeActivityLog(log)]);
      });
      if (ok) pushToast('success', 'Card sale recorded', `${record.bank} · Pending bank settlement`);
      return ok;
    },
    [guardWritable, db, userEmail, makeAuditLog, enqueueAndRun, pushToast]
  );

  const addPlatformSale: AccountingContextValue['addPlatformSale'] = useCallback(
    async (platform, input) => {
      if (!guardWritable(input.date)) return false;
      const id = generateUniqueId(platform === 'PickMe' ? 'PKM' : 'UBR');
      const timestamp = getColomboTimestamp();
      const val = await serverValidate({
        type: 'platform',
        id,
        date: input.date,
        grossSales: input.grossSales,
        discounts: input.discounts,
        refunds: input.refunds,
        commission: input.commission,
        otherDeductions: input.otherDeductions,
        amountReceived: input.initialAmountReceived ?? 0,
        existingIds: getAllTransactionIds(db),
        closedDates: getClosedDates(db),
      });
      if (!val.valid) {
        pushToast('error', 'Validation failed', val.errors.join(' '));
        return false;
      }

      const netSettlement = round2(
        input.grossSales - input.discounts - input.refunds - input.commission - input.otherDeductions
      );
      const record: PlatformSaleRecord = {
        id,
        date: input.date,
        timestamp,
        platform,
        orderCount: Math.max(0, Math.round(input.orderCount)),
        grossSales: round2(input.grossSales),
        discounts: round2(input.discounts),
        refunds: round2(input.refunds),
        commission: round2(input.commission),
        otherDeductions: round2(input.otherDeductions),
        netSettlement,
        notes: input.notes,
        enteredBy: userEmail,
        status: 'Active',
      };

      const history = makeTxHistory(
        id, record.date, timestamp, `${platform} Sales`, `${platform} (${record.orderCount} orders)`,
        record.grossSales, 'Platform Settlement', platform
      );
      const log = makeAuditLog('Transaction Created', id, '', `${platform} Gross: ${record.grossSales}, Net: ${netSettlement}`);

      const hasInitialSettlement = (input.initialAmountReceived ?? 0) > 0 && input.receivingBank;
      const initSettlement: PlatformSettlementRecord | null = hasInitialSettlement
        ? {
            id: generateUniqueId('PST'),
            date: input.date,
            timestamp,
            platform,
            relatedSaleId: id,
            relatedSaleDate: input.date,
            settlementDate: input.settlementDate || input.date,
            amountReceived: round2(input.initialAmountReceived!),
            receivingBank: input.receivingBank!,
            reference: input.settlementReference || '',
            notes: `Initial settlement for ${id}`,
            enteredBy: userEmail,
            status: 'Active',
          }
        : null;

      const initBankTx: BankTransactionRecord | null = initSettlement
        ? {
            id: generateUniqueId('BTX'),
            date: initSettlement.settlementDate,
            timestamp,
            bank: initSettlement.receivingBank,
            transactionType:
              platform === 'PickMe' ? 'PickMe Settlement Received' : 'Uber Eats Settlement Received',
            description: `${platform} settlement received (${id})`,
            amount: initSettlement.amountReceived,
            reference: initSettlement.reference,
            relatedTransactionId: initSettlement.id,
            notes: initSettlement.notes,
            enteredBy: userEmail,
            status: 'Active',
          }
        : null;

      const sheetTab = platform === 'PickMe' ? SHEET_TABS.pickMeSales : SHEET_TABS.uberEatsSales;

      setDb((prev) => ({
        ...prev,
        pickMeSales: platform === 'PickMe' ? [...prev.pickMeSales, record] : prev.pickMeSales,
        uberEatsSales: platform === 'Uber Eats' ? [...prev.uberEatsSales, record] : prev.uberEatsSales,
        platformSettlements: initSettlement
          ? [...prev.platformSettlements, initSettlement]
          : prev.platformSettlements,
        bankTransactions: initBankTx ? [...prev.bankTransactions, initBankTx] : prev.bankTransactions,
        transactionHistory: [...prev.transactionHistory, history],
        activityLog: [...prev.activityLog, log],
      }));

      const ok = await enqueueAndRun(`${platform} Sale ${id}`, async (tk, ssId) => {
        await appendSheetRows(tk, ssId, sheetTab, [serializePlatformSale(record)]);
        if (initSettlement) {
          await appendSheetRows(tk, ssId, SHEET_TABS.platformSettlements, [
            serializePlatformSettlement(initSettlement),
          ]);
        }
        if (initBankTx) {
          await appendSheetRows(tk, ssId, SHEET_TABS.bankTransactions, [serializeBankTx(initBankTx)]);
        }
        await appendSheetRows(tk, ssId, SHEET_TABS.transactionHistory, [serializeTxHistory(history)]);
        await appendSheetRows(tk, ssId, SHEET_TABS.activityLog, [serializeActivityLog(log)]);
      });
      if (ok) pushToast('success', `${platform} sale saved`, `Net settlement: Rs. ${netSettlement.toLocaleString()}`);
      return ok;
    },
    [guardWritable, db, userEmail, makeAuditLog, enqueueAndRun, pushToast]
  );

  const addPlatformSettlement: AccountingContextValue['addPlatformSettlement'] = useCallback(
    async (input) => {
      if (!canWrite) {
        pushToast('error', 'View-only access', 'Your role cannot record settlements.');
        return false;
      }
      const list = input.platform === 'PickMe' ? db.pickMeSales : db.uberEatsSales;
      const sale = list.find((s) => s.id === input.relatedSaleId && s.status === 'Active');
      if (!sale) {
        pushToast('error', 'Sale record not found', 'Please select a valid active platform sale.');
        return false;
      }
      const { pending } = getPlatformSaleSettlementTotals(db, sale.id);
      if (input.amountReceived <= 0 || input.amountReceived > pending + 0.01) {
        pushToast('error', 'Invalid settlement amount', `Amount must be between Rs. 0.01 and Rs. ${pending.toLocaleString()}.`);
        return false;
      }

      const id = generateUniqueId('PST');
      const timestamp = getColomboTimestamp();
      const record: PlatformSettlementRecord = {
        id,
        date: input.settlementDate,
        timestamp,
        platform: input.platform,
        relatedSaleId: sale.id,
        relatedSaleDate: sale.date,
        settlementDate: input.settlementDate,
        amountReceived: round2(input.amountReceived),
        receivingBank: input.receivingBank,
        reference: input.reference,
        notes: input.notes,
        enteredBy: userEmail,
        status: 'Active',
      };

      const bankTx: BankTransactionRecord = {
        id: generateUniqueId('BTX'),
        date: input.settlementDate,
        timestamp,
        bank: input.receivingBank,
        transactionType:
          input.platform === 'PickMe' ? 'PickMe Settlement Received' : 'Uber Eats Settlement Received',
        description: `${input.platform} settlement for ${sale.date} (${sale.id})`,
        amount: record.amountReceived,
        reference: input.reference,
        relatedTransactionId: id,
        notes: input.notes,
        enteredBy: userEmail,
        status: 'Active',
      };

      const log = makeAuditLog(
        'Platform Settlement Updated',
        id,
        `Pending: ${pending}`,
        `Received ${record.amountReceived} into ${record.receivingBank}`
      );

      setDb((prev) => ({
        ...prev,
        platformSettlements: [...prev.platformSettlements, record],
        bankTransactions: [...prev.bankTransactions, bankTx],
        activityLog: [...prev.activityLog, log],
      }));

      const ok = await enqueueAndRun(`Platform Settlement ${id}`, async (tk, ssId) => {
        await appendSheetRows(tk, ssId, SHEET_TABS.platformSettlements, [
          serializePlatformSettlement(record),
        ]);
        await appendSheetRows(tk, ssId, SHEET_TABS.bankTransactions, [serializeBankTx(bankTx)]);
        await appendSheetRows(tk, ssId, SHEET_TABS.activityLog, [serializeActivityLog(log)]);
      });
      if (ok) pushToast('success', `${input.platform} settlement recorded`, 'Not counted as a new sale — bank balance updated.');
      return ok;
    },
    [canWrite, db, userEmail, makeAuditLog, enqueueAndRun, pushToast]
  );

  const addBankTransaction: AccountingContextValue['addBankTransaction'] = useCallback(
    async (input) => {
      if (!guardWritable(input.date)) return false;
      const id = generateUniqueId('BTX');
      const timestamp = getColomboTimestamp();
      const val = await serverValidate({
        id, date: input.date, amount: input.amount, bank: input.bank,
        existingIds: getAllTransactionIds(db), closedDates: getClosedDates(db),
      });
      if (!val.valid) {
        pushToast('error', 'Validation failed', val.errors.join(' '));
        return false;
      }

      const record: BankTransactionRecord = {
        ...input,
        id,
        timestamp,
        amount: round2(input.amount),
        enteredBy: userEmail,
        status: 'Active',
      };
      const history = makeTxHistory(
        id, record.date, timestamp, 'Bank Transactions', `${record.transactionType}: ${record.description}`,
        record.amount, record.transactionType, record.bank
      );
      const log = makeAuditLog('Transaction Created', id, '', `${record.bank} ${record.transactionType}: ${record.amount}`);

      setDb((prev) => ({
        ...prev,
        bankTransactions: [...prev.bankTransactions, record],
        transactionHistory: [...prev.transactionHistory, history],
        activityLog: [...prev.activityLog, log],
      }));

      const ok = await enqueueAndRun(`Bank Tx ${id}`, async (tk, ssId) => {
        await appendSheetRows(tk, ssId, SHEET_TABS.bankTransactions, [serializeBankTx(record)]);
        await appendSheetRows(tk, ssId, SHEET_TABS.transactionHistory, [serializeTxHistory(history)]);
        await appendSheetRows(tk, ssId, SHEET_TABS.activityLog, [serializeActivityLog(log)]);
      });
      if (ok) pushToast('success', 'Bank transaction recorded', `${record.bank} · ${record.transactionType}`);
      return ok;
    },
    [guardWritable, db, userEmail, makeAuditLog, enqueueAndRun, pushToast]
  );

  const addBankSettlement: AccountingContextValue['addBankSettlement'] = useCallback(
    async (input) => {
      if (!canWrite) {
        pushToast('error', 'View-only access', 'Your role cannot record bank settlements.');
        return false;
      }
      const cardSale = db.cardSales.find((c) => c.id === input.relatedCardSaleId && c.status === 'Active');
      if (!cardSale) {
        pushToast('error', 'Card sale not found', 'Please pick an active card sale to settle.');
        return false;
      }
      const { received, pending } = getCardSaleSettlementTotals(db, cardSale.id);
      if (input.actualSettlementAmount <= 0 || input.actualSettlementAmount > pending + 0.01) {
        pushToast(
          'error',
          'Invalid settlement amount',
          `Enter an amount between Rs. 0.01 and Rs. ${pending.toLocaleString()}.`
        );
        return false;
      }

      const id = generateUniqueId('BST');
      const timestamp = getColomboTimestamp();
      const newPending = round2(Math.max(0, cardSale.amount - (received + input.actualSettlementAmount)));
      const status = newPending <= 0.01 ? 'Settled' : 'Partially Settled';

      const record: BankSettlementRecord = {
        id,
        date: input.settlementDate,
        timestamp,
        bank: input.bank,
        relatedCardSaleId: cardSale.id,
        relatedCardSaleDate: cardSale.date,
        cardSalesAmount: cardSale.amount,
        actualSettlementAmount: round2(input.actualSettlementAmount),
        settlementDate: input.settlementDate,
        pendingAmount: newPending,
        reference: input.reference,
        settlementStatus: status,
        notes: input.notes,
        enteredBy: userEmail,
        status: 'Active',
      };

      const bankTx: BankTransactionRecord = {
        id: generateUniqueId('BTX'),
        date: input.settlementDate,
        timestamp,
        bank: input.bank,
        transactionType: 'Card Settlement Received',
        description: `Card settlement for ${cardSale.date} (${cardSale.id})`,
        amount: record.actualSettlementAmount,
        reference: input.reference,
        relatedTransactionId: id,
        notes: input.notes,
        enteredBy: userEmail,
        status: 'Active',
      };

      const log = makeAuditLog(
        'Bank Settlement Updated',
        id,
        `Pending: ${pending}`,
        `Settled ${record.actualSettlementAmount} (${status})`
      );

      setDb((prev) => ({
        ...prev,
        bankSettlements: [...prev.bankSettlements, record],
        bankTransactions: [...prev.bankTransactions, bankTx],
        activityLog: [...prev.activityLog, log],
      }));

      const ok = await enqueueAndRun(`Bank Settlement ${id}`, async (tk, ssId) => {
        await appendSheetRows(tk, ssId, SHEET_TABS.bankSettlements, [serializeBankSettlement(record)]);
        await appendSheetRows(tk, ssId, SHEET_TABS.bankTransactions, [serializeBankTx(bankTx)]);
        await appendSheetRows(tk, ssId, SHEET_TABS.activityLog, [serializeActivityLog(log)]);
      });
      if (ok) pushToast('success', 'Bank settlement saved', `${input.bank} · ${status}`);
      return ok;
    },
    [canWrite, db, userEmail, makeAuditLog, enqueueAndRun, pushToast]
  );

  const saveCashCount: AccountingContextValue['saveCashCount'] = useCallback(
    async (input) => {
      if (!guardWritable(input.date)) return false;
      const metrics = computeDailyMetrics(db, input.date);
      let totalNotesAndCoins = 0;
      let physicalCashCount = 0;
      for (const [denom, qty] of Object.entries(input.denominations)) {
        const d = Number(denom);
        const q = Math.max(0, Math.round(Number(qty) || 0));
        totalNotesAndCoins += q;
        physicalCashCount += d * q;
      }
      physicalCashCount = round2(physicalCashCount);
      const expectedCash = metrics.summary.expectedCash;
      const cashDifference = round2(physicalCashCount - expectedCash);
      const countStatus =
        Math.abs(cashDifference) < 0.01 ? 'Balanced' : cashDifference < 0 ? 'Shortage' : 'Excess';

      const id = generateUniqueId('CSH');
      const timestamp = getColomboTimestamp();
      const record: CashCountRecord = {
        id,
        date: input.date,
        timestamp,
        denominations: input.denominations,
        totalNotesAndCoins,
        physicalCashCount,
        expectedCash,
        cashDifference,
        countStatus,
        notes: input.notes,
        enteredBy: userEmail,
        status: 'Active',
      };
      const log = makeAuditLog(
        'Cash Count Saved',
        id,
        `Expected: ${expectedCash}`,
        `Actual: ${physicalCashCount} (${countStatus}, Diff: ${cashDifference})`
      );

      setDb((prev) => ({
        ...prev,
        cashCounting: [...prev.cashCounting, record],
        activityLog: [...prev.activityLog, log],
      }));

      const ok = await enqueueAndRun(`Cash Count ${id}`, async (tk, ssId) => {
        await appendSheetRows(tk, ssId, SHEET_TABS.cashCounting, [serializeCashCount(record)]);
        await appendSheetRows(tk, ssId, SHEET_TABS.activityLog, [serializeActivityLog(log)]);
      });
      if (ok) pushToast('success', 'Cash count saved', `${countStatus} · Physical: Rs. ${physicalCashCount.toLocaleString()}`);
      return ok;
    },
    [guardWritable, db, userEmail, makeAuditLog, enqueueAndRun, pushToast]
  );

  const addDailyNote: AccountingContextValue['addDailyNote'] = useCallback(
    async (input) => {
      if (!canWrite) {
        pushToast('error', 'View-only access', 'Your role cannot add notes.');
        return false;
      }
      const id = generateUniqueId('NOTE');
      const timestamp = getColomboTimestamp();
      const record: DailyNoteRecord = {
        id,
        date: input.date,
        timestamp,
        category: input.category,
        content: input.content.trim(),
        enteredBy: userEmail,
        status: 'Active',
      };
      const log = makeAuditLog('Daily Note Added', id, '', `${input.category}`);

      setDb((prev) => ({
        ...prev,
        dailyNotes: [...prev.dailyNotes, record],
        activityLog: [...prev.activityLog, log],
      }));

      const ok = await enqueueAndRun(`Note ${id}`, async (tk, ssId) => {
        await appendSheetRows(tk, ssId, SHEET_TABS.dailyNotes, [serializeDailyNote(record)]);
        await appendSheetRows(tk, ssId, SHEET_TABS.activityLog, [serializeActivityLog(log)]);
      });
      if (ok) pushToast('success', 'Daily note saved', input.category);
      return ok;
    },
    [canWrite, userEmail, makeAuditLog, enqueueAndRun, pushToast]
  );

  const reverseRecord: AccountingContextValue['reverseRecord'] = useCallback(
    async (module, id, reason) => {
      if (!canWrite) {
        pushToast('error', 'View-only access', 'You cannot reverse records.');
        return false;
      }
      const timestamp = getColomboTimestamp();
      const revMeta = {
        status: 'Reversed' as const,
        reversedBy: userEmail,
        reversedAt: timestamp,
        reversalReason: reason || 'Authorized reversal',
      };

      let targetDate = '';
      let sheetTitle = '';
      let serialized: unknown[] = [];

      const findAndPrep = <T extends { id: string; date: string; status: 'Active' | 'Reversed' }>(
        list: T[],
        sheet: string,
        serializer: (item: T) => unknown[],
        apply: (updated: T) => void
      ): boolean => {
        const found = list.find((item) => item.id === id);
        if (!found) return false;
        targetDate = found.date;
        if (isDateClosed(targetDate) && !isAdmin) {
          pushToast('warning', `Day ${targetDate} is Closed`, 'Only an Admin can reverse entries on a closed day.');
          return false;
        }
        const updated = { ...found, ...revMeta };
        sheetTitle = sheet;
        serialized = serializer(updated);
        apply(updated);
        return true;
      };

      let okFound = false;
      if (module === 'Daily Sales') {
        okFound = findAndPrep(db.dailySales, SHEET_TABS.dailySales, serializeDailySale, (u) =>
          setDb((p) => ({ ...p, dailySales: p.dailySales.map((x) => (x.id === id ? u : x)) }))
        );
      } else if (module === 'Income') {
        okFound = findAndPrep(db.income, SHEET_TABS.income, serializeIncome, (u) =>
          setDb((p) => ({ ...p, income: p.income.map((x) => (x.id === id ? u : x)) }))
        );
      } else if (module === 'Expenses') {
        okFound = findAndPrep(db.expenses, SHEET_TABS.expenses, serializeExpense, (u) =>
          setDb((p) => ({ ...p, expenses: p.expenses.map((x) => (x.id === id ? u : x)) }))
        );
      } else if (module === 'Card Sales') {
        okFound = findAndPrep(db.cardSales, SHEET_TABS.cardSales, serializeCardSale, (u) =>
          setDb((p) => ({ ...p, cardSales: p.cardSales.map((x) => (x.id === id ? u : x)) }))
        );
      } else if (module === 'PickMe Sales') {
        okFound = findAndPrep(db.pickMeSales, SHEET_TABS.pickMeSales, serializePlatformSale, (u) =>
          setDb((p) => ({ ...p, pickMeSales: p.pickMeSales.map((x) => (x.id === id ? u : x)) }))
        );
      } else if (module === 'Uber Eats Sales') {
        okFound = findAndPrep(db.uberEatsSales, SHEET_TABS.uberEatsSales, serializePlatformSale, (u) =>
          setDb((p) => ({ ...p, uberEatsSales: p.uberEatsSales.map((x) => (x.id === id ? u : x)) }))
        );
      } else if (module === 'Bank Transactions') {
        okFound = findAndPrep(db.bankTransactions, SHEET_TABS.bankTransactions, serializeBankTx, (u) =>
          setDb((p) => ({ ...p, bankTransactions: p.bankTransactions.map((x) => (x.id === id ? u : x)) }))
        );
      } else if (module === 'Bank Settlements') {
        okFound = findAndPrep(db.bankSettlements, SHEET_TABS.bankSettlements, serializeBankSettlement, (u) =>
          setDb((p) => ({ ...p, bankSettlements: p.bankSettlements.map((x) => (x.id === id ? u : x)) }))
        );
      } else if (module === 'Platform Settlements') {
        okFound = findAndPrep(db.platformSettlements, SHEET_TABS.platformSettlements, serializePlatformSettlement, (u) =>
          setDb((p) => ({ ...p, platformSettlements: p.platformSettlements.map((x) => (x.id === id ? u : x)) }))
        );
      } else if (module === 'Cash Counting') {
        okFound = findAndPrep(db.cashCounting, SHEET_TABS.cashCounting, serializeCashCount, (u) =>
          setDb((p) => ({ ...p, cashCounting: p.cashCounting.map((x) => (x.id === id ? u : x)) }))
        );
      } else if (module === 'Daily Notes') {
        okFound = findAndPrep(db.dailyNotes, SHEET_TABS.dailyNotes, serializeDailyNote, (u) =>
          setDb((p) => ({ ...p, dailyNotes: p.dailyNotes.map((x) => (x.id === id ? u : x)) }))
        );
      }

      if (!okFound) return false;

      // Also reverse any auto-linked bank transaction referencing this ID
      const linkedBankTxs = db.bankTransactions.filter(
        (b) => b.status === 'Active' && b.relatedTransactionId === id
      );
      if (linkedBankTxs.length > 0) {
        setDb((p) => ({
          ...p,
          bankTransactions: p.bankTransactions.map((b) =>
            b.relatedTransactionId === id ? { ...b, ...revMeta } : b
          ),
        }));
      }

      const log = makeAuditLog('Transaction Deleted or Reversed', id, 'Active', 'Reversed', `${module}: ${reason}`);
      setDb((p) => ({
        ...p,
        transactionHistory: p.transactionHistory.map((h) => (h.id === id ? { ...h, status: 'Reversed' } : h)),
        activityLog: [...p.activityLog, log],
      }));

      const ok = await enqueueAndRun(`Reverse ${id}`, async (tk, ssId) => {
        await upsertSheetRowByKey(tk, ssId, sheetTitle, id, serialized);
        for (const lbt of linkedBankTxs) {
          await upsertSheetRowByKey(tk, ssId, SHEET_TABS.bankTransactions, lbt.id, serializeBankTx({ ...lbt, ...revMeta }));
        }
        const txHist = db.transactionHistory.find((h) => h.id === id);
        if (txHist) {
          await upsertSheetRowByKey(tk, ssId, SHEET_TABS.transactionHistory, id, serializeTxHistory({ ...txHist, status: 'Reversed' }));
        }
        await appendSheetRows(tk, ssId, SHEET_TABS.activityLog, [serializeActivityLog(log)]);
      });
      if (ok) pushToast('info', 'Record reversed safely', 'History preserved in Google Sheets & Activity Log.');
      return ok;
    },
    [canWrite, db, isDateClosed, isAdmin, userEmail, makeAuditLog, enqueueAndRun, pushToast]
  );

  const closeDay: AccountingContextValue['closeDay'] = useCallback(
    async (date) => {
      if (!canCloseDay) {
        pushToast('error', 'Not authorized', 'You do not have permission to close days.');
        return false;
      }
      if (isDateClosed(date)) {
        pushToast('info', 'Already closed', `${date} is already marked as Closed.`);
        return false;
      }

      const metrics = computeDailyMetrics(db, date);
      const timestamp = getColomboTimestamp();
      const closedSummary: DailySummaryRecord = {
        ...metrics.summary,
        dayStatus: 'Closed',
        closedBy: userEmail,
        closedAt: timestamp,
      };
      const log = makeAuditLog(
        'Day Closed',
        date,
        'Open',
        `Closed · Closing Cash: ${closedSummary.closingCash}`,
        'End-of-day reconciliation completed'
      );

      setDb((prev) => ({
        ...prev,
        dailySummaries: [...prev.dailySummaries.filter((s) => s.date !== date), closedSummary].sort((a, b) =>
          b.date.localeCompare(a.date)
        ),
        activityLog: [...prev.activityLog, log],
      }));

      const ok = await enqueueAndRun(`Close Day ${date}`, async (tk, ssId) => {
        await upsertSheetRowByKey(tk, ssId, SHEET_TABS.dailySummary, date, serializeDailySummary(closedSummary));
        await appendSheetRows(tk, ssId, SHEET_TABS.activityLog, [serializeActivityLog(log)]);
      });
      if (ok) {
        pushToast(
          'success',
          `Day ${date} closed`,
          `Closing cash Rs. ${closedSummary.closingCash.toLocaleString()} carried forward to next day.`
        );
      }
      return ok;
    },
    [canCloseDay, isDateClosed, db, userEmail, makeAuditLog, enqueueAndRun, pushToast]
  );

  const reopenDay: AccountingContextValue['reopenDay'] = useCallback(
    async (date, reason) => {
      if (!isAdmin) {
        pushToast('error', 'Admin only', 'Only authorized Admin users can reopen closed days.');
        return false;
      }
      const existing = db.dailySummaries.find((s) => s.date === date);
      if (!existing) return false;
      const timestamp = getColomboTimestamp();
      const updated: DailySummaryRecord = {
        ...existing,
        dayStatus: 'Open',
        reopenedBy: userEmail,
        reopenedAt: timestamp,
        reopenReason: reason,
      };
      const log = makeAuditLog('Day Reopened', date, 'Closed', 'Open', reason);

      setDb((prev) => ({
        ...prev,
        dailySummaries: prev.dailySummaries.map((s) => (s.date === date ? updated : s)),
        activityLog: [...prev.activityLog, log],
      }));

      const ok = await enqueueAndRun(`Reopen Day ${date}`, async (tk, ssId) => {
        await upsertSheetRowByKey(tk, ssId, SHEET_TABS.dailySummary, date, serializeDailySummary(updated));
        await appendSheetRows(tk, ssId, SHEET_TABS.activityLog, [serializeActivityLog(log)]);
      });
      if (ok) pushToast('info', `Day ${date} reopened`, 'Reason logged in Activity Log.');
      return ok;
    },
    [isAdmin, db.dailySummaries, userEmail, makeAuditLog, enqueueAndRun, pushToast]
  );

  const adjustOpeningCash: AccountingContextValue['adjustOpeningCash'] = useCallback(
    async (date, amount, reason) => {
      if (!canWrite) {
        pushToast('error', 'View-only access', 'Cannot adjust opening cash.');
        return false;
      }
      const prevVal = db.config.manualOpeningOverrides[date]?.amount ?? computeDailyMetrics(db, date).openingInfo.amount;
      const updatedConfig: ConfigSettings = {
        ...db.config,
        manualOpeningOverrides: {
          ...db.config.manualOpeningOverrides,
          [date]: { amount: round2(amount), reason, by: userEmail, at: getColomboTimestamp() },
        },
      };
      const log = makeAuditLog('Opening Cash Adjusted', date, String(prevVal), String(round2(amount)), reason);

      setDb((prev) => ({
        ...prev,
        config: updatedConfig,
        activityLog: [...prev.activityLog, log],
      }));

      const ok = await enqueueAndRun(`Adjust Opening Cash ${date}`, async (tk, ssId) => {
        await saveConfigToSheet(tk, ssId, updatedConfig);
        await appendSheetRows(tk, ssId, SHEET_TABS.activityLog, [serializeActivityLog(log)]);
      });
      if (ok) pushToast('success', 'Opening cash updated', `${date} · Rs. ${round2(amount).toLocaleString()}`);
      return ok;
    },
    [canWrite, db, userEmail, makeAuditLog, enqueueAndRun, pushToast]
  );

  const updateConfig: AccountingContextValue['updateConfig'] = useCallback(
    async (patch, reason) => {
      if (!isAdmin) {
        pushToast('error', 'Admin only', 'Only Admins can update system configuration.');
        return false;
      }
      const updated: ConfigSettings = { ...db.config, ...patch };
      const log = makeAuditLog('Settings Updated', 'CONFIG', '', Object.keys(patch).join(', '), reason);
      setDb((prev) => ({
        ...prev,
        config: updated,
        activityLog: [...prev.activityLog, log],
      }));
      const ok = await enqueueAndRun('Save Settings', async (tk, ssId) => {
        await saveConfigToSheet(tk, ssId, updated);
        await appendSheetRows(tk, ssId, SHEET_TABS.activityLog, [serializeActivityLog(log)]);
      });
      if (ok) pushToast('success', 'Settings saved to Google Sheets');
      return ok;
    },
    [isAdmin, db.config, makeAuditLog, enqueueAndRun, pushToast]
  );

  const upsertUser: AccountingContextValue['upsertUser'] = useCallback(
    async (userRec, isNew) => {
      if (!isAdmin) {
        pushToast('error', 'Admin only', 'Only Admins can manage users and roles.');
        return false;
      }
      const normalized: UserRecord = { ...userRec, email: userRec.email.trim().toLowerCase() };
      const log = makeAuditLog(
        'User Permissions Changed',
        normalized.email,
        isNew ? 'New User' : 'Existing User',
        `Role: ${normalized.role}, CanClose: ${normalized.canCloseDay}, Active: ${normalized.active}`,
        'Admin user management'
      );
      setDb((prev) => ({
        ...prev,
        users: prev.users.some((u) => u.email.toLowerCase() === normalized.email)
          ? prev.users.map((u) => (u.email.toLowerCase() === normalized.email ? normalized : u))
          : [...prev.users, normalized],
        activityLog: [...prev.activityLog, log],
      }));
      const ok = await enqueueAndRun(`Save User ${normalized.email}`, async (tk, ssId) => {
        await upsertSheetRowByKey(tk, ssId, SHEET_TABS.users, normalized.email, serializeUser(normalized));
        await appendSheetRows(tk, ssId, SHEET_TABS.activityLog, [serializeActivityLog(log)]);
      });
      if (ok) pushToast('success', 'User permissions saved', `${normalized.email} · ${normalized.role}`);
      return ok;
    },
    [isAdmin, makeAuditLog, enqueueAndRun, pushToast]
  );

  const syncReportsToGoogleSheets = useCallback(async () => {
    const today = selectedDate;
    const year = Number(today.slice(0, 4));
    const week = getWeeklyReportForDate(db, today);
    const months = Array.from({ length: 12 }, (_, i) => getMonthlyReport(db, year, i));
    const yearly = getYearlyReport(db, year);

    const toRow = (r: ReturnType<typeof getWeeklyReportForDate>) => [
      r.label, r.startDate, r.endDate, r.totalSales, r.cashSales, r.cardSales,
      r.pickMeSales, r.uberEatsSales, r.directBankTransferSales, r.otherIncome,
      r.totalExpenses, r.totalCommissions, r.netSales, r.operatingProfit, r.averageDailySales,
    ];

    const ok = await enqueueAndRun('Sync Report Tabs', async (tk, ssId) => {
      await syncReportTab(tk, ssId, SHEET_TABS.weeklyReports, [toRow(week)]);
      await syncReportTab(tk, ssId, SHEET_TABS.monthlyReports, months.map(toRow));
      await syncReportTab(tk, ssId, SHEET_TABS.yearlyReports, [[
        yearly.label, yearly.totalSales, yearly.cashSales, yearly.cardSales,
        yearly.pickMeSales, yearly.uberEatsSales, yearly.directBankTransferSales,
        yearly.otherIncome, yearly.totalExpenses, yearly.totalCommissions,
        yearly.netSales, yearly.operatingProfit, round2(yearly.totalSales / 12),
      ]]);
    });
    if (ok) pushToast('success', 'Google Sheets reports updated', 'Weekly, Monthly & Yearly tabs now match the dashboard.');
    return ok;
  }, [db, selectedDate, enqueueAndRun, pushToast]);

  const value: AccountingContextValue = {
    user,
    token,
    spreadsheet,
    db,
    loading,
    syncStatus,
    selectedDate,
    setSelectedDate,
    currentUserRecord,
    role,
    isAdmin,
    isBoss,
    canWrite,
    canCloseDay,
    isDateClosed,
    toasts,
    dismissToast,
    pushToast,
    refreshFromSheets,
    retryPendingSync,
    switchSpreadsheet: onChangeSpreadsheet,
    disconnectSpreadsheet: onDisconnectSpreadsheet,
    onAuthExpired,
    addDailySale,
    addIncome,
    addExpense,
    addCardSale,
    addPlatformSale,
    addPlatformSettlement,
    addBankTransaction,
    addBankSettlement,
    saveCashCount,
    addDailyNote,
    reverseRecord,
    closeDay,
    reopenDay,
    adjustOpeningCash,
    updateConfig,
    upsertUser,
    syncReportsToGoogleSheets,
  };

  return <AccountingContext.Provider value={value}>{children}</AccountingContext.Provider>;
}
