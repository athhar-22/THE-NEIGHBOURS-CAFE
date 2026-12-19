export type UserRole = 'Admin' | 'Accounts Staff' | 'Boss';

export type RecordStatus = 'Active' | 'Reversed';

export type SettlementStatus = 'Pending' | 'Partially Settled' | 'Settled';

export type DayStatus = 'Open' | 'Closed';

export type CashCountStatus = 'Balanced' | 'Shortage' | 'Excess';

export type SalesChannel =
  | 'Direct Shop Sales'
  | 'PickMe'
  | 'Uber Eats'
  | 'Direct Online Orders'
  | 'Other Delivery Platforms'
  | 'Other Sales';

export type PaymentMethod =
  | 'Cash'
  | 'Card'
  | 'Bank Transfer'
  | 'Platform Settlement'
  | 'Other';

export type BankName =
  | 'Sampath Bank'
  | 'Commercial Bank'
  | 'Amana Bank'
  | 'Seylan Bank'
  | 'Other Bank';

export type IncomeCategory =
  | 'Catering Deposit'
  | 'Event Booking'
  | 'Equipment Rental'
  | 'Merchandise'
  | 'Rebate / Refund'
  | 'Miscellaneous Income'
  | 'Other Income';

export type BankTransactionType =
  | 'Direct Bank Transfer Received'
  | 'Card Settlement Received'
  | 'PickMe Settlement Received'
  | 'Uber Eats Settlement Received'
  | 'Bank Deposit'
  | 'Bank Withdrawal'
  | 'Bank Charges'
  | 'Internal Bank Transfer Out'
  | 'Internal Bank Transfer In'
  | 'Other Bank Transactions';

export type NoteCategory =
  | 'Carry Forward Information'
  | 'Pending Payments'
  | 'Bank Deposits'
  | 'Special Expenses'
  | 'Stock Payment Information'
  | 'Accounting Differences'
  | 'Other Important Notes';

export type NavSection =
  | 'dashboard'
  | 'boss-dashboard'
  | 'daily-sales'
  | 'income'
  | 'expenses'
  | 'card-sales'
  | 'pickme-sales'
  | 'uber-eats-sales'
  | 'bank-transactions'
  | 'bank-settlements'
  | 'cash-counting'
  | 'daily-summary'
  | 'previous-days'
  | 'reports'
  | 'settings';

export const BANKS: BankName[] = [
  'Sampath Bank',
  'Commercial Bank',
  'Amana Bank',
  'Seylan Bank',
  'Other Bank',
];

export const SALES_CHANNELS: SalesChannel[] = [
  'Direct Shop Sales',
  'PickMe',
  'Uber Eats',
  'Direct Online Orders',
  'Other Delivery Platforms',
  'Other Sales',
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'Cash',
  'Card',
  'Bank Transfer',
  'Platform Settlement',
  'Other',
];

export const LKR_DENOMINATIONS = [
  5000, 2000, 1000, 500, 100, 50, 20, 10, 5, 2, 1,
] as const;

export const DEFAULT_EXPENSE_CATEGORIES: Record<string, string[]> = {
  'Food and Beverage Expenses': [
    'Coffee Beans',
    'Milk',
    'Sugar',
    'Tea',
    'Chocolate',
    'Syrups',
    'Fresh Juice Ingredients',
    'Bakery Items',
    'Food Ingredients',
    'Bottled Water',
    'Other Ingredients',
  ],
  'Packaging Expenses': [
    'Coffee Cups',
    'Cup Lids',
    'Straws',
    'Takeaway Boxes',
    'Paper Bags',
    'Napkins',
    'Packaging Materials',
  ],
  'Staff Expenses': [
    'Staff Salary',
    'Staff Meals',
    'Staff Allowances',
    'Other Staff Expenses',
  ],
  'Operating Expenses': [
    'Electricity',
    'Water Bill',
    'Internet',
    'Gas',
    'Rent',
    'Cleaning Supplies',
    'Kitchen Supplies',
    'Equipment Maintenance',
    'Repairs',
    'Other Operating Expenses',
  ],
  'Delivery and Transport Expenses': [
    'PickMe Delivery Expenses',
    'Uber Eats Expenses',
    'Delivery Charges',
    'Transport',
    'Fuel',
  ],
  'Other Expenses': [
    'Marketing',
    'Advertising',
    'Bank Charges',
    'Miscellaneous',
    'Other Expenses',
  ],
};

export interface BaseAuditFields {
  id: string;
  date: string; // YYYY-MM-DD (Asia/Colombo)
  timestamp: string; // ISO or Colombo formatted timestamp
  enteredBy: string;
  status: RecordStatus;
  reversedBy?: string;
  reversedAt?: string;
  reversalReason?: string;
}

export interface DailySaleRecord extends BaseAuditFields {
  channel: SalesChannel;
  paymentMethod: PaymentMethod;
  description: string;
  amount: number;
  bank: string;
  reference: string;
  notes: string;
}

export interface IncomeRecord extends BaseAuditFields {
  description: string;
  category: string;
  amount: number;
  paymentMethod: 'Cash' | 'Bank Transfer';
  bank: string;
  reference: string;
  notes: string;
}

export interface ExpenseRecord extends BaseAuditFields {
  description: string;
  categoryGroup: string;
  category: string;
  amount: number;
  paymentMethod: 'Cash' | BankName;
  bank: string;
  reference: string;
  notes: string;
}

export interface CardSaleRecord extends BaseAuditFields {
  bank: BankName;
  channel: SalesChannel;
  amount: number;
  reference: string;
  notes: string;
}

export interface PlatformSaleRecord extends BaseAuditFields {
  platform: 'PickMe' | 'Uber Eats';
  orderCount: number;
  grossSales: number;
  discounts: number;
  refunds: number;
  commission: number;
  otherDeductions: number;
  netSettlement: number;
  notes: string;
}

export interface PlatformSettlementRecord extends BaseAuditFields {
  platform: 'PickMe' | 'Uber Eats';
  relatedSaleId: string;
  relatedSaleDate: string;
  settlementDate: string;
  amountReceived: number;
  receivingBank: BankName;
  reference: string;
  notes: string;
}

export interface BankTransactionRecord extends BaseAuditFields {
  bank: BankName;
  transactionType: BankTransactionType;
  description: string;
  amount: number;
  reference: string;
  relatedTransactionId: string;
  notes: string;
}

export interface BankSettlementRecord extends BaseAuditFields {
  bank: BankName;
  relatedCardSaleId: string;
  relatedCardSaleDate: string;
  cardSalesAmount: number;
  actualSettlementAmount: number;
  settlementDate: string;
  pendingAmount: number;
  reference: string;
  settlementStatus: SettlementStatus;
  notes: string;
}

export interface CashCountRecord extends BaseAuditFields {
  denominations: Record<string, number>;
  totalNotesAndCoins: number;
  physicalCashCount: number;
  expectedCash: number;
  cashDifference: number;
  countStatus: CashCountStatus;
  notes: string;
}

export interface DailySummaryRecord {
  date: string;
  openingCash: number;
  cashSales: number;
  cardSales: number;
  pickMeSales: number;
  uberEatsSales: number;
  directBankTransferSales: number;
  otherSales: number;
  totalSales: number;
  discountsAndRefunds: number;
  netSales: number;
  platformCommissions: number;
  otherCashIncome: number;
  otherBankIncome: number;
  totalOtherIncome: number;
  cashExpenses: number;
  bankExpenses: number;
  totalExpenses: number;
  cashDeposits: number;
  expectedCash: number;
  actualCash: number;
  cashDifference: number;
  closingCash: number;
  pendingBankSettlements: number;
  pendingPickMeSettlements: number;
  pendingUberEatsSettlements: number;
  dayStatus: DayStatus;
  closedBy: string;
  closedAt: string;
  reopenedBy?: string;
  reopenedAt?: string;
  reopenReason?: string;
  openingCashAdjusted?: boolean;
  openingCashAdjustReason?: string;
}

export interface DailyNoteRecord extends BaseAuditFields {
  category: NoteCategory;
  content: string;
}

export interface TransactionHistoryRecord {
  id: string;
  date: string;
  timestamp: string;
  module: string;
  description: string;
  amount: number;
  paymentMethod: string;
  bank: string;
  enteredBy: string;
  status: RecordStatus;
}

export interface ActivityLogRecord {
  id: string;
  date: string;
  timestamp: string;
  username: string;
  action: string;
  transactionId: string;
  previousValue: string;
  newValue: string;
  reason: string;
}

export interface UserRecord {
  email: string;
  name: string;
  role: UserRole;
  canCloseDay: boolean;
  active: boolean;
  addedAt: string;
  addedBy: string;
}

export interface ConfigSettings {
  cafeName: string;
  initialCashOpening: number;
  initialCashOpeningDate: string;
  bankOpeningBalances: Record<BankName, number>;
  customExpenseCategories: Record<string, string[]>;
  appsScriptUrl: string;
  syncMode: 'direct-api' | 'apps-script';
  autoPollSeconds: number;
  manualOpeningOverrides: Record<string, { amount: number; reason: string; by: string; at: string }>;
}

export interface CafeDatabase {
  dailySales: DailySaleRecord[];
  income: IncomeRecord[];
  expenses: ExpenseRecord[];
  cardSales: CardSaleRecord[];
  pickMeSales: PlatformSaleRecord[];
  uberEatsSales: PlatformSaleRecord[];
  platformSettlements: PlatformSettlementRecord[];
  bankTransactions: BankTransactionRecord[];
  bankSettlements: BankSettlementRecord[];
  cashCounting: CashCountRecord[];
  dailySummaries: DailySummaryRecord[];
  dailyNotes: DailyNoteRecord[];
  transactionHistory: TransactionHistoryRecord[];
  activityLog: ActivityLogRecord[];
  users: UserRecord[];
  config: ConfigSettings;
}

export interface SpreadsheetInfo {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
  ownerEmail?: string;
}

export interface SyncStatusState {
  status: 'idle' | 'syncing' | 'synced' | 'error' | 'offline';
  lastSyncedAt: string | null;
  pendingCount: number;
  lastError: string | null;
}

export interface PeriodReport {
  label: string;
  startDate: string;
  endDate: string;
  daysCount: number;
  totalSales: number;
  grossSales: number;
  discountsAndRefunds: number;
  netSales: number;
  cashSales: number;
  cardSales: number;
  pickMeSales: number;
  uberEatsSales: number;
  directBankTransferSales: number;
  directOnlineSales: number;
  otherSales: number;
  otherIncome: number;
  cashIncome: number;
  bankIncome: number;
  totalExpenses: number;
  cashExpenses: number;
  bankExpenses: number;
  expenseByCategory: Array<{ category: string; group: string; amount: number }>;
  channelBreakdown: Array<{ name: string; amount: number }>;
  paymentBreakdown: Array<{ name: string; amount: number }>;
  bankCardSales: Record<BankName, number>;
  pickMeSummary: {
    orders: number;
    gross: number;
    discounts: number;
    refunds: number;
    commission: number;
    otherDeductions: number;
    netSettlement: number;
    received: number;
    pending: number;
  };
  uberEatsSummary: {
    orders: number;
    gross: number;
    discounts: number;
    refunds: number;
    commission: number;
    otherDeductions: number;
    netSettlement: number;
    received: number;
    pending: number;
  };
  totalCommissions: number;
  operatingProfit: number;
  averageDailySales: number;
  highestDay: { date: string; amount: number } | null;
  lowestDay: { date: string; amount: number } | null;
  dailySeries: Array<{
    date: string;
    label: string;
    sales: number;
    expenses: number;
    cash: number;
    card: number;
    pickMe: number;
    uberEats: number;
    bankTransfer: number;
    income: number;
  }>;
}
