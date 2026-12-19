import {
  BANKS,
  BankName,
  CafeDatabase,
  DEFAULT_EXPENSE_CATEGORIES,
  DailySummaryRecord,
  PeriodReport,
  SettlementStatus,
} from '../types/accounting';
import {
  formatDateDisplay,
  getColomboToday,
  getDatesInRange,
  getMonthBounds,
  getPreviousDate,
  getWeekBoundsMondaySunday,
  MONTH_NAMES,
  MONTH_SHORT,
  round2,
} from './format';

export function createEmptyDatabase(): CafeDatabase {
  return {
    dailySales: [],
    income: [],
    expenses: [],
    cardSales: [],
    pickMeSales: [],
    uberEatsSales: [],
    platformSettlements: [],
    bankTransactions: [],
    bankSettlements: [],
    cashCounting: [],
    dailySummaries: [],
    dailyNotes: [],
    transactionHistory: [],
    activityLog: [],
    users: [],
    config: {
      cafeName: 'THE NEIGHBOURS CAFE',
      initialCashOpening: 0,
      initialCashOpeningDate: getColomboToday(),
      bankOpeningBalances: {
        'Sampath Bank': 0,
        'Commercial Bank': 0,
        'Amana Bank': 0,
        'Seylan Bank': 0,
        'Other Bank': 0,
      },
      customExpenseCategories: structuredClone(DEFAULT_EXPENSE_CATEGORIES),
      appsScriptUrl: '',
      syncMode: 'direct-api',
      autoPollSeconds: 60,
      manualOpeningOverrides: {},
    },
  };
}

/**
 * Returns the opening cash info for `date`, checking:
 * 1. Explicit manual override in config
 * 2. Previous day's saved/closed closing cash
 * 3. Initial cash opening if `date` matches initialCashOpeningDate
 * 4. Otherwise flags unavailable (never invents an opening balance!)
 */
export function resolveOpeningCash(
  db: CafeDatabase,
  date: string
): {
  amount: number;
  source: 'manual' | 'previous-closing' | 'initial' | 'missing';
  previousDate: string;
  previousClosingAvailable: boolean;
  previousClosingAmount: number | null;
  reason?: string;
} {
  const prevDate = getPreviousDate(date);
  const prevSummary = db.dailySummaries.find((s) => s.date === prevDate);
  const prevCashCount = [...db.cashCounting]
    .filter((c) => c.status === 'Active' && c.date === prevDate)
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0];

  const previousClosingAmount = prevSummary
    ? prevSummary.closingCash
    : prevCashCount
    ? prevCashCount.physicalCashCount
    : null;
  const previousClosingAvailable = previousClosingAmount !== null;

  const manual = db.config.manualOpeningOverrides[date];
  if (manual) {
    return {
      amount: round2(manual.amount),
      source: 'manual',
      previousDate: prevDate,
      previousClosingAvailable,
      previousClosingAmount,
      reason: manual.reason,
    };
  }

  if (prevSummary) {
    return {
      amount: round2(prevSummary.closingCash),
      source: 'previous-closing',
      previousDate: prevDate,
      previousClosingAvailable: true,
      previousClosingAmount: prevSummary.closingCash,
    };
  }

  if (
    db.config.initialCashOpeningDate &&
    date === db.config.initialCashOpeningDate &&
    db.config.initialCashOpening > 0
  ) {
    return {
      amount: round2(db.config.initialCashOpening),
      source: 'initial',
      previousDate: prevDate,
      previousClosingAvailable,
      previousClosingAmount,
    };
  }

  return {
    amount: 0,
    source: 'missing',
    previousDate: prevDate,
    previousClosingAvailable,
    previousClosingAmount,
  };
}

/**
 * Computes settlement totals per PickMe / Uber Eats sale record (supporting partial settlements).
 */
export function getPlatformSaleSettlementTotals(
  db: CafeDatabase,
  saleId: string
): { received: number; pending: number; status: SettlementStatus } {
  const sale =
    db.pickMeSales.find((s) => s.id === saleId && s.status === 'Active') ??
    db.uberEatsSales.find((s) => s.id === saleId && s.status === 'Active');
  if (!sale) return { received: 0, pending: 0, status: 'Pending' };

  const received = round2(
    db.platformSettlements
      .filter((ps) => ps.status === 'Active' && ps.relatedSaleId === saleId)
      .reduce((acc, ps) => acc + ps.amountReceived, 0)
  );
  const net = round2(
    sale.grossSales - sale.discounts - sale.refunds - sale.commission - sale.otherDeductions
  );
  const pending = round2(Math.max(0, net - received));
  const status: SettlementStatus =
    received <= 0 ? 'Pending' : pending <= 0.01 ? 'Settled' : 'Partially Settled';
  return { received, pending, status };
}

/**
 * Computes settlement totals per Card Sale record (supporting partial settlements).
 */
export function getCardSaleSettlementTotals(
  db: CafeDatabase,
  cardSaleId: string
): { received: number; pending: number; status: SettlementStatus } {
  const card = db.cardSales.find((c) => c.id === cardSaleId && c.status === 'Active');
  if (!card) return { received: 0, pending: 0, status: 'Pending' };

  const received = round2(
    db.bankSettlements
      .filter((bs) => bs.status === 'Active' && bs.relatedCardSaleId === cardSaleId)
      .reduce((acc, bs) => acc + bs.actualSettlementAmount, 0)
  );
  const pending = round2(Math.max(0, card.amount - received));
  const status: SettlementStatus =
    received <= 0 ? 'Pending' : pending <= 0.01 ? 'Settled' : 'Partially Settled';
  return { received, pending, status };
}

/**
 * Computes live outstanding pending settlements across ALL active historical records.
 */
export function computeOutstandingSettlements(db: CafeDatabase): {
  pendingBankSettlements: number;
  pendingBankByBank: Record<BankName, number>;
  pendingPickMeSettlements: number;
  pendingUberEatsSettlements: number;
} {
  const pendingBankByBank: Record<BankName, number> = {
    'Sampath Bank': 0,
    'Commercial Bank': 0,
    'Amana Bank': 0,
    'Seylan Bank': 0,
    'Other Bank': 0,
  };
  let pendingBankSettlements = 0;

  for (const card of db.cardSales) {
    if (card.status !== 'Active') continue;
    const { pending } = getCardSaleSettlementTotals(db, card.id);
    pendingBankByBank[card.bank] = round2((pendingBankByBank[card.bank] ?? 0) + pending);
    pendingBankSettlements += pending;
  }

  let pendingPickMeSettlements = 0;
  for (const sale of db.pickMeSales) {
    if (sale.status !== 'Active') continue;
    pendingPickMeSettlements += getPlatformSaleSettlementTotals(db, sale.id).pending;
  }

  let pendingUberEatsSettlements = 0;
  for (const sale of db.uberEatsSales) {
    if (sale.status !== 'Active') continue;
    pendingUberEatsSettlements += getPlatformSaleSettlementTotals(db, sale.id).pending;
  }

  return {
    pendingBankSettlements: round2(pendingBankSettlements),
    pendingBankByBank,
    pendingPickMeSettlements: round2(pendingPickMeSettlements),
    pendingUberEatsSettlements: round2(pendingUberEatsSettlements),
  };
}

/**
 * Computes bank balances strictly from Opening Balances + Active Bank Transactions.
 * Note: Card sales themselves DO NOT increase bank balances until settled in Bank Transactions.
 */
export function computeBankBalances(db: CafeDatabase): Record<BankName, number> {
  const balances: Record<BankName, number> = {
    'Sampath Bank': round2(db.config.bankOpeningBalances['Sampath Bank'] ?? 0),
    'Commercial Bank': round2(db.config.bankOpeningBalances['Commercial Bank'] ?? 0),
    'Amana Bank': round2(db.config.bankOpeningBalances['Amana Bank'] ?? 0),
    'Seylan Bank': round2(db.config.bankOpeningBalances['Seylan Bank'] ?? 0),
    'Other Bank': round2(db.config.bankOpeningBalances['Other Bank'] ?? 0),
  };

  for (const tx of db.bankTransactions) {
    if (tx.status !== 'Active') continue;
    const b = tx.bank;
    if (!(b in balances)) continue;
    switch (tx.transactionType) {
      case 'Direct Bank Transfer Received':
      case 'Card Settlement Received':
      case 'PickMe Settlement Received':
      case 'Uber Eats Settlement Received':
      case 'Bank Deposit':
      case 'Internal Bank Transfer In':
        balances[b] = round2(balances[b] + tx.amount);
        break;
      case 'Bank Withdrawal':
      case 'Bank Charges':
      case 'Internal Bank Transfer Out':
        balances[b] = round2(balances[b] - tx.amount);
        break;
      case 'Other Bank Transactions':
        balances[b] = round2(balances[b] + tx.amount);
        break;
    }
  }

  return balances;
}

/**
 * Computes complete single-day accounting metrics with ZERO double counting.
 *
 * Single-source-of-truth rules:
 * - Cash, Direct Bank Transfer, Online, and Other non-card/non-platform sales live in `dailySales`.
 * - Card sales live in `cardSales` (counted once in Total Sales AND Card Sales AND Bank-wise Card Sales).
 * - PickMe sales live in `pickMeSales` (Gross counted once in Total Sales; Discounts/Refunds/Commission deducted accurately).
 * - Uber Eats sales live in `uberEatsSales`.
 * - Settlements received NEVER count as new sales.
 * - Internal bank transfers NEVER count as operating expenses.
 */
export function computeDailyMetrics(db: CafeDatabase, date: string): {
  summary: DailySummaryRecord;
  directShopSales: number;
  directOnlineSales: number;
  otherDeliverySales: number;
  bankCardSales: Record<BankName, number>;
  pickMeGross: number;
  pickMeDiscounts: number;
  pickMeRefunds: number;
  pickMeCommission: number;
  pickMeOtherDeductions: number;
  pickMeNetSettlement: number;
  pickMeReceivedOnDate: number;
  uberEatsGross: number;
  uberEatsDiscounts: number;
  uberEatsRefunds: number;
  uberEatsCommission: number;
  uberEatsOtherDeductions: number;
  uberEatsNetSettlement: number;
  uberEatsReceivedOnDate: number;
  cardSettlementsReceivedOnDate: number;
  bankDepositsOnDate: number;
  bankWithdrawalsOnDate: number;
  bankChargesOnDate: number;
  directBankTransfersOnDate: number;
  expensesByCategory: Array<{ category: string; group: string; amount: number }>;
  latestCashCount: CafeDatabase['cashCounting'][number] | null;
  openingInfo: ReturnType<typeof resolveOpeningCash>;
} {
  const existingSummary = db.dailySummaries.find((s) => s.date === date);
  const openingInfo = resolveOpeningCash(db, date);

  const daySales = db.dailySales.filter((s) => s.status === 'Active' && s.date === date);
  const dayCards = db.cardSales.filter((c) => c.status === 'Active' && c.date === date);
  const dayPickMe = db.pickMeSales.filter((p) => p.status === 'Active' && p.date === date);
  const dayUber = db.uberEatsSales.filter((u) => u.status === 'Active' && u.date === date);
  const dayIncome = db.income.filter((i) => i.status === 'Active' && i.date === date);
  const dayExpenses = db.expenses.filter((e) => e.status === 'Active' && e.date === date);
  const dayBankTx = db.bankTransactions.filter((t) => t.status === 'Active' && t.date === date);
  const dayPlatSettlements = db.platformSettlements.filter(
    (ps) => ps.status === 'Active' && ps.settlementDate === date
  );
  const dayCardSettlements = db.bankSettlements.filter(
    (bs) => bs.status === 'Active' && bs.settlementDate === date
  );

  // Payment method totals from dailySales (excluding linked Card/PickMe/Uber rows if any slipped in)
  const cashSales = round2(
    daySales
      .filter((s) => s.paymentMethod === 'Cash')
      .reduce((acc, s) => acc + s.amount, 0)
  );
  const directBankTransferSales = round2(
    daySales
      .filter((s) => s.paymentMethod === 'Bank Transfer')
      .reduce((acc, s) => acc + s.amount, 0)
  );
  const otherPaymentSales = round2(
    daySales
      .filter(
        (s) =>
          s.paymentMethod !== 'Cash' &&
          s.paymentMethod !== 'Bank Transfer' &&
          s.paymentMethod !== 'Card' &&
          s.paymentMethod !== 'Platform Settlement'
      )
      .reduce((acc, s) => acc + s.amount, 0)
  );

  // Card sales strictly from cardSales sheet
  const bankCardSales: Record<BankName, number> = {
    'Sampath Bank': 0,
    'Commercial Bank': 0,
    'Amana Bank': 0,
    'Seylan Bank': 0,
    'Other Bank': 0,
  };
  for (const c of dayCards) {
    bankCardSales[c.bank] = round2((bankCardSales[c.bank] ?? 0) + c.amount);
  }
  const cardSales = round2(dayCards.reduce((acc, c) => acc + c.amount, 0));

  // Platform sales
  const pickMeGross = round2(dayPickMe.reduce((acc, p) => acc + p.grossSales, 0));
  const pickMeDiscounts = round2(dayPickMe.reduce((acc, p) => acc + p.discounts, 0));
  const pickMeRefunds = round2(dayPickMe.reduce((acc, p) => acc + p.refunds, 0));
  const pickMeCommission = round2(dayPickMe.reduce((acc, p) => acc + p.commission, 0));
  const pickMeOtherDeductions = round2(dayPickMe.reduce((acc, p) => acc + p.otherDeductions, 0));
  const pickMeNetSettlement = round2(
    pickMeGross - pickMeDiscounts - pickMeRefunds - pickMeCommission - pickMeOtherDeductions
  );

  const uberEatsGross = round2(dayUber.reduce((acc, u) => acc + u.grossSales, 0));
  const uberEatsDiscounts = round2(dayUber.reduce((acc, u) => acc + u.discounts, 0));
  const uberEatsRefunds = round2(dayUber.reduce((acc, u) => acc + u.refunds, 0));
  const uberEatsCommission = round2(dayUber.reduce((acc, u) => acc + u.commission, 0));
  const uberEatsOtherDeductions = round2(dayUber.reduce((acc, u) => acc + u.otherDeductions, 0));
  const uberEatsNetSettlement = round2(
    uberEatsGross -
      uberEatsDiscounts -
      uberEatsRefunds -
      uberEatsCommission -
      uberEatsOtherDeductions
  );

  // Channel totals (consistent with single-source-of-truth)
  const directShopSales = round2(
    daySales
      .filter((s) => s.channel === 'Direct Shop Sales')
      .reduce((acc, s) => acc + s.amount, 0) +
      dayCards
        .filter((c) => !c.channel || c.channel === 'Direct Shop Sales')
        .reduce((acc, c) => acc + c.amount, 0)
  );
  const directOnlineSales = round2(
    daySales
      .filter((s) => s.channel === 'Direct Online Orders')
      .reduce((acc, s) => acc + s.amount, 0) +
      dayCards
        .filter((c) => c.channel === 'Direct Online Orders')
        .reduce((acc, c) => acc + c.amount, 0)
  );
  const otherDeliverySales = round2(
    daySales
      .filter((s) => s.channel === 'Other Delivery Platforms')
      .reduce((acc, s) => acc + s.amount, 0)
  );
  const otherSales = round2(
    daySales
      .filter((s) => s.channel === 'Other Sales')
      .reduce((acc, s) => acc + s.amount, 0) + otherPaymentSales
  );

  const totalSales = round2(
    cashSales + directBankTransferSales + otherPaymentSales + cardSales + pickMeGross + uberEatsGross
  );
  const discountsAndRefunds = round2(
    pickMeDiscounts + pickMeRefunds + uberEatsDiscounts + uberEatsRefunds
  );
  const netSales = round2(totalSales - discountsAndRefunds);
  const platformCommissions = round2(
    pickMeCommission + pickMeOtherDeductions + uberEatsCommission + uberEatsOtherDeductions
  );

  // Other Income
  const otherCashIncome = round2(
    dayIncome
      .filter((i) => i.paymentMethod === 'Cash')
      .reduce((acc, i) => acc + i.amount, 0)
  );
  const otherBankIncome = round2(
    dayIncome
      .filter((i) => i.paymentMethod === 'Bank Transfer')
      .reduce((acc, i) => acc + i.amount, 0)
  );
  const totalOtherIncome = round2(otherCashIncome + otherBankIncome);

  // Expenses
  const cashExpenses = round2(
    dayExpenses
      .filter((e) => e.paymentMethod === 'Cash')
      .reduce((acc, e) => acc + e.amount, 0)
  );
  const bankExpenses = round2(
    dayExpenses
      .filter((e) => e.paymentMethod !== 'Cash')
      .reduce((acc, e) => acc + e.amount, 0)
  );
  const totalExpenses = round2(cashExpenses + bankExpenses);

  const catMap = new Map<string, { category: string; group: string; amount: number }>();
  for (const e of dayExpenses) {
    const key = `${e.categoryGroup}||${e.category}`;
    const prev = catMap.get(key) ?? { category: e.category, group: e.categoryGroup, amount: 0 };
    prev.amount = round2(prev.amount + e.amount);
    catMap.set(key, prev);
  }
  const expensesByCategory = [...catMap.values()].sort((a, b) => b.amount - a.amount);

  // Bank movements on this date (for summary reporting only — never added to Sales!)
  const bankDepositsOnDate = round2(
    dayBankTx
      .filter((t) => t.transactionType === 'Bank Deposit')
      .reduce((acc, t) => acc + t.amount, 0)
  );
  const bankWithdrawalsOnDate = round2(
    dayBankTx
      .filter((t) => t.transactionType === 'Bank Withdrawal')
      .reduce((acc, t) => acc + t.amount, 0)
  );
  const bankChargesOnDate = round2(
    dayBankTx
      .filter((t) => t.transactionType === 'Bank Charges')
      .reduce((acc, t) => acc + t.amount, 0)
  );
  const directBankTransfersOnDate = round2(
    dayBankTx
      .filter((t) => t.transactionType === 'Direct Bank Transfer Received')
      .reduce((acc, t) => acc + t.amount, 0)
  );

  const cardSettlementsReceivedOnDate = round2(
    dayCardSettlements.reduce((acc, bs) => acc + bs.actualSettlementAmount, 0)
  );
  const pickMeReceivedOnDate = round2(
    dayPlatSettlements
      .filter((ps) => ps.platform === 'PickMe')
      .reduce((acc, ps) => acc + ps.amountReceived, 0)
  );
  const uberEatsReceivedOnDate = round2(
    dayPlatSettlements
      .filter((ps) => ps.platform === 'Uber Eats')
      .reduce((acc, ps) => acc + ps.amountReceived, 0)
  );

  // Expected Physical Cash (strictly cash drawer movements)
  const openingCash = openingInfo.amount;
  const expectedCash = round2(
    openingCash + cashSales + otherCashIncome - cashExpenses - bankDepositsOnDate
  );

  // Latest saved cash count for this date
  const latestCashCount =
    [...db.cashCounting]
      .filter((c) => c.status === 'Active' && c.date === date)
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0] ?? null;

  const actualCash = latestCashCount
    ? round2(latestCashCount.physicalCashCount)
    : existingSummary && existingSummary.dayStatus === 'Closed'
    ? round2(existingSummary.actualCash)
    : 0;
  const cashDifference =
    latestCashCount || (existingSummary && existingSummary.dayStatus === 'Closed')
      ? round2(actualCash - expectedCash)
      : 0;
  const closingCash =
    latestCashCount
      ? round2(latestCashCount.physicalCashCount)
      : existingSummary && existingSummary.dayStatus === 'Closed'
      ? round2(existingSummary.closingCash)
      : expectedCash;

  const outstanding = computeOutstandingSettlements(db);

  const summary: DailySummaryRecord = {
    date,
    openingCash,
    cashSales,
    cardSales,
    pickMeSales: pickMeGross,
    uberEatsSales: uberEatsGross,
    directBankTransferSales,
    otherSales,
    totalSales,
    discountsAndRefunds,
    netSales,
    platformCommissions,
    otherCashIncome,
    otherBankIncome,
    totalOtherIncome,
    cashExpenses,
    bankExpenses,
    totalExpenses,
    cashDeposits: bankDepositsOnDate,
    expectedCash,
    actualCash,
    cashDifference,
    closingCash,
    pendingBankSettlements: outstanding.pendingBankSettlements,
    pendingPickMeSettlements: outstanding.pendingPickMeSettlements,
    pendingUberEatsSettlements: outstanding.pendingUberEatsSettlements,
    dayStatus: existingSummary?.dayStatus ?? 'Open',
    closedBy: existingSummary?.closedBy ?? '',
    closedAt: existingSummary?.closedAt ?? '',
    reopenedBy: existingSummary?.reopenedBy,
    reopenedAt: existingSummary?.reopenedAt,
    reopenReason: existingSummary?.reopenReason,
    openingCashAdjusted: openingInfo.source === 'manual',
    openingCashAdjustReason: openingInfo.reason,
  };

  return {
    summary,
    directShopSales,
    directOnlineSales,
    otherDeliverySales,
    bankCardSales,
    pickMeGross,
    pickMeDiscounts,
    pickMeRefunds,
    pickMeCommission,
    pickMeOtherDeductions,
    pickMeNetSettlement,
    pickMeReceivedOnDate,
    uberEatsGross,
    uberEatsDiscounts,
    uberEatsRefunds,
    uberEatsCommission,
    uberEatsOtherDeductions,
    uberEatsNetSettlement,
    uberEatsReceivedOnDate,
    cardSettlementsReceivedOnDate,
    bankDepositsOnDate,
    bankWithdrawalsOnDate,
    bankChargesOnDate,
    directBankTransfersOnDate,
    expensesByCategory,
    latestCashCount,
    openingInfo,
  };
}

/**
 * Computes a complete aggregated report for any date range (Daily, Weekly Mon–Sun, Monthly, Yearly).
 */
export function computePeriodReport(
  db: CafeDatabase,
  label: string,
  startDate: string,
  endDate: string,
  groupByMonth = false
): PeriodReport {
  const dates = getDatesInRange(startDate, endDate);
  let grossSales = 0;
  let discountsAndRefunds = 0;
  let cashSales = 0;
  let cardSales = 0;
  let pickMeSales = 0;
  let uberEatsSales = 0;
  let directBankTransferSales = 0;
  let directOnlineSales = 0;
  let otherSales = 0;
  let cashIncome = 0;
  let bankIncome = 0;
  let cashExpenses = 0;
  let bankExpenses = 0;
  let directShopTotal = 0;
  let otherDeliveryTotal = 0;

  const bankCardSales: Record<BankName, number> = {
    'Sampath Bank': 0,
    'Commercial Bank': 0,
    'Amana Bank': 0,
    'Seylan Bank': 0,
    'Other Bank': 0,
  };

  const expenseMap = new Map<string, { category: string; group: string; amount: number }>();

  const dailySeriesRaw: PeriodReport['dailySeries'] = [];
  const daysWithSales: Array<{ date: string; amount: number }> = [];

  for (const dt of dates) {
    const m = computeDailyMetrics(db, dt);
    grossSales += m.summary.totalSales;
    discountsAndRefunds += m.summary.discountsAndRefunds;
    cashSales += m.summary.cashSales;
    cardSales += m.summary.cardSales;
    pickMeSales += m.pickMeGross;
    uberEatsSales += m.uberEatsGross;
    directBankTransferSales += m.summary.directBankTransferSales;
    directOnlineSales += m.directOnlineSales;
    otherSales += m.summary.otherSales;
    directShopTotal += m.directShopSales;
    otherDeliveryTotal += m.otherDeliverySales;

    cashIncome += m.summary.otherCashIncome;
    bankIncome += m.summary.otherBankIncome;
    cashExpenses += m.summary.cashExpenses;
    bankExpenses += m.summary.bankExpenses;

    for (const b of BANKS) {
      bankCardSales[b] = round2(bankCardSales[b] + m.bankCardSales[b]);
    }
    for (const ec of m.expensesByCategory) {
      const k = `${ec.group}||${ec.category}`;
      const existing = expenseMap.get(k) ?? { ...ec, amount: 0 };
      existing.amount = round2(existing.amount + ec.amount);
      expenseMap.set(k, existing);
    }

    if (m.summary.totalSales > 0) {
      daysWithSales.push({ date: dt, amount: m.summary.totalSales });
    }

    dailySeriesRaw.push({
      date: dt,
      label: formatDateDisplay(dt).slice(0, 6),
      sales: m.summary.totalSales,
      expenses: m.summary.totalExpenses,
      cash: m.summary.cashSales,
      card: m.summary.cardSales,
      pickMe: m.pickMeGross,
      uberEats: m.uberEatsGross,
      bankTransfer: m.summary.directBankTransferSales,
      income: m.summary.totalOtherIncome,
    });
  }

  // Platform totals strictly for sales dated within range
  const buildPlatform = (platform: 'PickMe' | 'Uber Eats') => {
    const list = (platform === 'PickMe' ? db.pickMeSales : db.uberEatsSales).filter(
      (p) => p.status === 'Active' && p.date >= startDate && p.date <= endDate
    );
    let orders = 0;
    let gross = 0;
    let discounts = 0;
    let refunds = 0;
    let commission = 0;
    let otherDeductions = 0;
    let received = 0;
    let pending = 0;
    for (const p of list) {
      orders += p.orderCount;
      gross += p.grossSales;
      discounts += p.discounts;
      refunds += p.refunds;
      commission += p.commission;
      otherDeductions += p.otherDeductions;
      const tot = getPlatformSaleSettlementTotals(db, p.id);
      received += tot.received;
      pending += tot.pending;
    }
    return {
      orders,
      gross: round2(gross),
      discounts: round2(discounts),
      refunds: round2(refunds),
      commission: round2(commission),
      otherDeductions: round2(otherDeductions),
      netSettlement: round2(gross - discounts - refunds - commission - otherDeductions),
      received: round2(received),
      pending: round2(pending),
    };
  };

  const pickMeSummary = buildPlatform('PickMe');
  const uberEatsSummary = buildPlatform('Uber Eats');
  const totalCommissions = round2(
    pickMeSummary.commission +
      pickMeSummary.otherDeductions +
      uberEatsSummary.commission +
      uberEatsSummary.otherDeductions
  );

  // If yearly report, group series by month
  let dailySeries = dailySeriesRaw;
  if (groupByMonth) {
    const monthBuckets = new Map<string, PeriodReport['dailySeries'][number]>();
    for (let i = 0; i < 12; i++) {
      const mStr = String(i + 1).padStart(2, '0');
      const key = `${startDate.slice(0, 4)}-${mStr}`;
      monthBuckets.set(key, {
        date: key,
        label: MONTH_SHORT[i],
        sales: 0,
        expenses: 0,
        cash: 0,
        card: 0,
        pickMe: 0,
        uberEats: 0,
        bankTransfer: 0,
        income: 0,
      });
    }
    for (const row of dailySeriesRaw) {
      const key = row.date.slice(0, 7);
      const bucket = monthBuckets.get(key);
      if (!bucket) continue;
      bucket.sales = round2(bucket.sales + row.sales);
      bucket.expenses = round2(bucket.expenses + row.expenses);
      bucket.cash = round2(bucket.cash + row.cash);
      bucket.card = round2(bucket.card + row.card);
      bucket.pickMe = round2(bucket.pickMe + row.pickMe);
      bucket.uberEats = round2(bucket.uberEats + row.uberEats);
      bucket.bankTransfer = round2(bucket.bankTransfer + row.bankTransfer);
      bucket.income = round2(bucket.income + row.income);
    }
    dailySeries = [...monthBuckets.values()];
  }

  const netSales = round2(grossSales - discountsAndRefunds);
  const otherIncome = round2(cashIncome + bankIncome);
  const totalExpenses = round2(cashExpenses + bankExpenses);
  const operatingProfit = round2(netSales - totalCommissions + otherIncome - totalExpenses);

  const avgBase = daysWithSales.length > 0 ? daysWithSales.length : Math.max(1, dates.length);
  const averageDailySales = round2(grossSales / avgBase);

  const sortedDays = [...daysWithSales].sort((a, b) => b.amount - a.amount);
  const highestDay = sortedDays.length > 0 ? sortedDays[0] : null;
  const lowestDay = sortedDays.length > 0 ? sortedDays[sortedDays.length - 1] : null;

  return {
    label,
    startDate,
    endDate,
    daysCount: dates.length,
    totalSales: round2(grossSales),
    grossSales: round2(grossSales),
    discountsAndRefunds: round2(discountsAndRefunds),
    netSales,
    cashSales: round2(cashSales),
    cardSales: round2(cardSales),
    pickMeSales: round2(pickMeSales),
    uberEatsSales: round2(uberEatsSales),
    directBankTransferSales: round2(directBankTransferSales),
    directOnlineSales: round2(directOnlineSales),
    otherSales: round2(otherSales),
    otherIncome,
    cashIncome: round2(cashIncome),
    bankIncome: round2(bankIncome),
    totalExpenses,
    cashExpenses: round2(cashExpenses),
    bankExpenses: round2(bankExpenses),
    expenseByCategory: [...expenseMap.values()].sort((a, b) => b.amount - a.amount),
    channelBreakdown: [
      { name: 'Direct Shop Sales', amount: round2(directShopTotal) },
      { name: 'PickMe', amount: round2(pickMeSales) },
      { name: 'Uber Eats', amount: round2(uberEatsSales) },
      { name: 'Direct Online Orders', amount: round2(directOnlineSales) },
      { name: 'Other Delivery', amount: round2(otherDeliveryTotal) },
      { name: 'Other Sales', amount: round2(otherSales) },
    ].filter((c) => c.amount > 0),
    paymentBreakdown: [
      { name: 'Cash', amount: round2(cashSales) },
      { name: 'Card', amount: round2(cardSales) },
      { name: 'Bank Transfer', amount: round2(directBankTransferSales) },
      { name: 'PickMe Gross', amount: round2(pickMeSales) },
      { name: 'Uber Eats Gross', amount: round2(uberEatsSales) },
      { name: 'Other', amount: round2(Math.max(0, grossSales - cashSales - cardSales - directBankTransferSales - pickMeSales - uberEatsSales)) },
    ].filter((p) => p.amount > 0),
    bankCardSales,
    pickMeSummary,
    uberEatsSummary,
    totalCommissions,
    operatingProfit,
    averageDailySales,
    highestDay,
    lowestDay,
    dailySeries,
  };
}

export function getWeeklyReportForDate(db: CafeDatabase, date: string): PeriodReport {
  const { start, end } = getWeekBoundsMondaySunday(date);
  return computePeriodReport(db, `Week (${start} to ${end})`, start, end, false);
}

export function getMonthlyReport(db: CafeDatabase, year: number, monthIndex0: number): PeriodReport {
  const { start, end } = getMonthBounds(year, monthIndex0);
  return computePeriodReport(db, `${MONTH_NAMES[monthIndex0]} ${year}`, start, end, false);
}

export function getYearlyReport(db: CafeDatabase, year: number): PeriodReport {
  return computePeriodReport(db, `Year ${year}`, `${year}-01-01`, `${year}-12-31`, true);
}

export function getAllTransactionIds(db: CafeDatabase): string[] {
  return [
    ...db.dailySales.map((r) => r.id),
    ...db.income.map((r) => r.id),
    ...db.expenses.map((r) => r.id),
    ...db.cardSales.map((r) => r.id),
    ...db.pickMeSales.map((r) => r.id),
    ...db.uberEatsSales.map((r) => r.id),
    ...db.platformSettlements.map((r) => r.id),
    ...db.bankTransactions.map((r) => r.id),
    ...db.bankSettlements.map((r) => r.id),
    ...db.cashCounting.map((r) => r.id),
    ...db.dailyNotes.map((r) => r.id),
  ];
}

export function getClosedDates(db: CafeDatabase): string[] {
  return db.dailySummaries.filter((s) => s.dayStatus === 'Closed').map((s) => s.date);
}
