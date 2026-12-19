import {
  ActivityLogRecord,
  BANKS,
  BankName,
  BankSettlementRecord,
  BankTransactionRecord,
  CafeDatabase,
  CardSaleRecord,
  CashCountRecord,
  ConfigSettings,
  DEFAULT_EXPENSE_CATEGORIES,
  DailyNoteRecord,
  DailySaleRecord,
  DailySummaryRecord,
  ExpenseRecord,
  IncomeRecord,
  PlatformSaleRecord,
  PlatformSettlementRecord,
  SpreadsheetInfo,
  TransactionHistoryRecord,
  UserRecord,
} from '../types/accounting';
import { getColomboToday, round2, safeNumber } from './format';

export const MASTER_WORKBOOK_NAME = 'THE NEIGHBOURS CAFE – ACCOUNTS MANAGEMENT';

export const SHEET_TABS = {
  dashboard: 'Dashboard',
  dailySales: 'Daily Sales',
  income: 'Income',
  expenses: 'Expenses',
  cardSales: 'Card Sales',
  bankTransactions: 'Bank Transactions',
  pickMeSales: 'PickMe Sales',
  uberEatsSales: 'Uber Eats Sales',
  bankSettlements: 'Bank Settlements',
  platformSettlements: 'Platform Settlements',
  cashCounting: 'Cash Counting',
  dailySummary: 'Daily Summary',
  weeklyReports: 'Weekly Reports',
  monthlyReports: 'Monthly Reports',
  yearlyReports: 'Yearly Reports',
  transactionHistory: 'Transaction History',
  activityLog: 'Activity Log',
  users: 'Users',
  dailyNotes: 'Daily Notes',
  config: 'Config',
} as const;

export const HEADERS: Record<string, string[]> = {
  [SHEET_TABS.dailySales]: [
    'Transaction ID', 'Date', 'Timestamp', 'Sales Channel', 'Payment Method',
    'Description', 'Amount (LKR)', 'Bank', 'Reference Number', 'Notes',
    'Entered By', 'Status', 'Reversed By', 'Reversed At', 'Reversal Reason',
  ],
  [SHEET_TABS.income]: [
    'Transaction ID', 'Date', 'Timestamp', 'Description', 'Category',
    'Amount (LKR)', 'Payment Method', 'Bank', 'Reference Number', 'Notes',
    'Entered By', 'Status', 'Reversed By', 'Reversed At', 'Reversal Reason',
  ],
  [SHEET_TABS.expenses]: [
    'Transaction ID', 'Date', 'Timestamp', 'Description', 'Category Group',
    'Category', 'Amount (LKR)', 'Payment Method', 'Bank', 'Reference Number',
    'Notes', 'Entered By', 'Status', 'Reversed By', 'Reversed At', 'Reversal Reason',
  ],
  [SHEET_TABS.cardSales]: [
    'Transaction ID', 'Date', 'Timestamp', 'Bank', 'Sales Channel',
    'Card Sales Amount (LKR)', 'Reference Number', 'Notes', 'Entered By',
    'Status', 'Reversed By', 'Reversed At', 'Reversal Reason',
  ],
  [SHEET_TABS.bankTransactions]: [
    'Transaction ID', 'Date', 'Timestamp', 'Bank', 'Transaction Type',
    'Description', 'Amount (LKR)', 'Reference Number', 'Related Transaction ID',
    'Notes', 'Entered By', 'Status', 'Reversed By', 'Reversed At', 'Reversal Reason',
  ],
  [SHEET_TABS.pickMeSales]: [
    'Transaction ID', 'Date', 'Timestamp', 'Orders', 'Gross Sales (LKR)',
    'Discounts (LKR)', 'Refunds (LKR)', 'Commission (LKR)', 'Other Deductions (LKR)',
    'Net Settlement (LKR)', 'Notes', 'Entered By', 'Status', 'Reversed By', 'Reversed At', 'Reversal Reason',
  ],
  [SHEET_TABS.uberEatsSales]: [
    'Transaction ID', 'Date', 'Timestamp', 'Orders', 'Gross Sales (LKR)',
    'Discounts (LKR)', 'Refunds (LKR)', 'Commission (LKR)', 'Other Deductions (LKR)',
    'Net Settlement (LKR)', 'Notes', 'Entered By', 'Status', 'Reversed By', 'Reversed At', 'Reversal Reason',
  ],
  [SHEET_TABS.bankSettlements]: [
    'Settlement ID', 'Date', 'Timestamp', 'Bank', 'Related Card Sale ID',
    'Card Sales Date', 'Card Sales Amount (LKR)', 'Actual Settlement Amount (LKR)',
    'Settlement Date', 'Pending Amount (LKR)', 'Reference Number', 'Settlement Status',
    'Notes', 'Entered By', 'Status', 'Reversed By', 'Reversed At', 'Reversal Reason',
  ],
  [SHEET_TABS.platformSettlements]: [
    'Settlement ID', 'Date', 'Timestamp', 'Platform', 'Related Sale ID',
    'Sale Date', 'Settlement Date', 'Amount Received (LKR)', 'Receiving Bank',
    'Reference Number', 'Notes', 'Entered By', 'Status', 'Reversed By', 'Reversed At', 'Reversal Reason',
  ],
  [SHEET_TABS.cashCounting]: [
    'Count ID', 'Date', 'Timestamp', 'Denominations JSON', 'Total Notes & Coins',
    'Physical Cash Count (LKR)', 'Expected Cash (LKR)', 'Cash Difference (LKR)',
    'Count Status', 'Notes', 'Entered By', 'Status', 'Reversed By', 'Reversed At', 'Reversal Reason',
  ],
  [SHEET_TABS.dailySummary]: [
    'Date', 'Opening Cash', 'Cash Sales', 'Card Sales', 'PickMe Sales',
    'Uber Eats Sales', 'Direct Bank Transfer Sales', 'Other Sales', 'Total Sales',
    'Discounts & Refunds', 'Net Sales', 'Platform Commissions', 'Other Cash Income',
    'Other Bank Income', 'Total Other Income', 'Cash Expenses', 'Bank Expenses',
    'Total Expenses', 'Cash Deposits', 'Expected Cash', 'Actual Cash',
    'Cash Difference', 'Closing Cash', 'Pending Bank Settlements',
    'Pending PickMe Settlements', 'Pending Uber Eats Settlements',
    'Day Status', 'Closed By', 'Closed At', 'Reopened By', 'Reopened At', 'Reopen Reason',
  ],
  [SHEET_TABS.weeklyReports]: [
    'Week Label', 'Start Date (Mon)', 'End Date (Sun)', 'Total Sales (LKR)',
    'Cash Sales', 'Card Sales', 'PickMe Sales', 'Uber Eats Sales',
    'Bank Transfer Sales', 'Other Income', 'Total Expenses', 'Platform Commissions',
    'Net Sales', 'Operating Profit', 'Average Daily Sales',
  ],
  [SHEET_TABS.monthlyReports]: [
    'Month', 'Start Date', 'End Date', 'Total Sales (LKR)',
    'Cash Sales', 'Card Sales', 'PickMe Sales', 'Uber Eats Sales',
    'Bank Transfer Sales', 'Other Income', 'Total Expenses', 'Platform Commissions',
    'Net Sales', 'Operating Profit', 'Average Daily Sales',
  ],
  [SHEET_TABS.yearlyReports]: [
    'Year', 'Total Sales (LKR)', 'Cash Sales', 'Card Sales', 'PickMe Sales',
    'Uber Eats Sales', 'Bank Transfer Sales', 'Other Income', 'Total Expenses',
    'Platform Commissions', 'Net Sales', 'Operating Profit', 'Average Monthly Sales',
  ],
  [SHEET_TABS.transactionHistory]: [
    'Transaction ID', 'Date', 'Timestamp', 'Module', 'Description',
    'Amount (LKR)', 'Payment Method', 'Bank', 'Entered By', 'Status',
  ],
  [SHEET_TABS.activityLog]: [
    'Log ID', 'Date', 'Timestamp', 'Username', 'Action',
    'Transaction ID', 'Previous Value', 'New Value', 'Reason',
  ],
  [SHEET_TABS.users]: [
    'Email', 'Name', 'Role', 'Can Close Day', 'Active', 'Added At', 'Added By',
  ],
  [SHEET_TABS.dailyNotes]: [
    'Note ID', 'Date', 'Timestamp', 'Category', 'Note Content',
    'Entered By', 'Status', 'Reversed By', 'Reversed At', 'Reversal Reason',
  ],
  [SHEET_TABS.config]: ['Key', 'Value'],
};

const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';
const DRIVE_API = 'https://www.googleapis.com/drive/v3/files';

export class GoogleApiAuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = 'GoogleApiAuthError';
    this.status = status;
  }
}

async function googleFetch(url: string, token: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  if (res.status === 401) {
    throw new GoogleApiAuthError('Your Google session expired. Please sign in again.', 401);
  }
  return res;
}

/**
 * Lists spreadsheets visible in the connected user's Google Drive.
 */
export async function listDriveSpreadsheets(token: string): Promise<SpreadsheetInfo[]> {
  const query = encodeURIComponent(
    "mimeType='application/vnd.google-apps.spreadsheet' and trashed=false"
  );
  const fields = encodeURIComponent('files(id,name,modifiedTime,webViewLink,owners(emailAddress))');
  const res = await googleFetch(
    `${DRIVE_API}?q=${query}&pageSize=40&orderBy=modifiedTime desc&fields=${fields}`,
    token
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to browse Google Drive spreadsheets (${res.status}): ${errText}`);
  }
  const data = (await res.json()) as {
    files?: Array<{
      id: string;
      name: string;
      modifiedTime?: string;
      webViewLink?: string;
      owners?: Array<{ emailAddress?: string }>;
    }>;
  };
  return (data.files ?? []).map((f) => ({
    id: f.id,
    name: f.name,
    modifiedTime: f.modifiedTime,
    webViewLink: f.webViewLink,
    ownerEmail: f.owners?.[0]?.emailAddress,
  }));
}

/**
 * Verifies spreadsheet accessibility, permissions, and existing tabs.
 */
export async function verifySpreadsheet(
  token: string,
  spreadsheetId: string
): Promise<{ id: string; name: string; sheetTitles: string[]; timeZone?: string }> {
  const res = await googleFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}?fields=spreadsheetId,properties(title,timeZone),sheets.properties(title,sheetId)`,
    token
  );
  if (!res.ok) {
    if (res.status === 403) {
      throw new Error('Permission denied: this Google account cannot access the selected spreadsheet.');
    }
    if (res.status === 404) {
      throw new Error('Spreadsheet not found. Please check the spreadsheet ID or pick another file.');
    }
    throw new Error(`Unable to verify spreadsheet (${res.status}).`);
  }
  const meta = (await res.json()) as {
    spreadsheetId: string;
    properties?: { title?: string; timeZone?: string };
    sheets?: Array<{ properties?: { title?: string; sheetId?: number } }>;
  };
  return {
    id: meta.spreadsheetId,
    name: meta.properties?.title ?? 'Untitled Spreadsheet',
    timeZone: meta.properties?.timeZone,
    sheetTitles: (meta.sheets ?? []).map((s) => s.properties?.title ?? '').filter(Boolean),
  };
}

/**
 * Creates a brand-new master workbook with all 18 requested tabs (+ Daily Notes & Config),
 * frozen dark emerald headers, filters, LKR currency formatting, conditional formatting,
 * live formulas on Dashboard, and embedded Google Sheets charts.
 */
export async function createMasterWorkbook(
  token: string,
  adminEmail: string,
  adminName: string
): Promise<SpreadsheetInfo> {
  const tabList = Object.values(SHEET_TABS);

  const createRes = await googleFetch(SHEETS_API, token, {
    method: 'POST',
    body: JSON.stringify({
      properties: {
        title: MASTER_WORKBOOK_NAME,
        locale: 'en_US',
        timeZone: 'Asia/Colombo',
      },
      sheets: tabList.map((title, idx) => ({
        properties: {
          sheetId: idx + 1,
          title,
          gridProperties: {
            rowCount: title === SHEET_TABS.dashboard ? 60 : 500,
            columnCount: Math.max(12, (HEADERS[title]?.length ?? 12) + 2),
            frozenRowCount: title === SHEET_TABS.dashboard ? 2 : 1,
          },
          tabColorStyle: {
            rgbColor:
              title === SHEET_TABS.dashboard
                ? { red: 0.06, green: 0.72, blue: 0.51 }
                : { red: 0.07, green: 0.14, blue: 0.11 },
          },
        },
      })),
    }),
  });

  if (!createRes.ok) {
    const txt = await createRes.text();
    throw new Error(`Could not create master spreadsheet (${createRes.status}): ${txt}`);
  }

  const created = (await createRes.json()) as {
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
  };
  const spreadsheetId = created.spreadsheetId;

  await ensureWorkbookHeadersAndFormatting(token, spreadsheetId, adminEmail, adminName, true);

  return {
    id: spreadsheetId,
    name: created.properties?.title ?? MASTER_WORKBOOK_NAME,
    webViewLink: created.spreadsheetUrl ?? `https://docs.google.com/spreadsheets/d/${spreadsheetId}`,
    ownerEmail: adminEmail,
  };
}

/**
 * Ensures all required tabs and headers exist on an existing spreadsheet (safe migration: never deletes existing rows!).
 */
export async function ensureWorkbookHeadersAndFormatting(
  token: string,
  spreadsheetId: string,
  adminEmail: string,
  adminName: string,
  isNewWorkbook = false
): Promise<void> {
  const metaRes = await googleFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties(sheetId,title)`,
    token
  );
  if (!metaRes.ok) throw new Error('Failed to load spreadsheet structure.');
  const meta = (await metaRes.json()) as {
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  };

  const existingMap = new Map<string, number>();
  let maxSheetId = 10;
  for (const s of meta.sheets ?? []) {
    if (s.properties?.title && typeof s.properties.sheetId === 'number') {
      existingMap.set(s.properties.title, s.properties.sheetId);
      maxSheetId = Math.max(maxSheetId, s.properties.sheetId);
    }
  }

  const addSheetRequests: Array<Record<string, unknown>> = [];
  for (const title of Object.values(SHEET_TABS)) {
    if (!existingMap.has(title)) {
      maxSheetId += 1;
      existingMap.set(title, maxSheetId);
      addSheetRequests.push({
        addSheet: {
          properties: {
            sheetId: maxSheetId,
            title,
            gridProperties: {
              rowCount: title === SHEET_TABS.dashboard ? 60 : 500,
              columnCount: Math.max(12, (HEADERS[title]?.length ?? 12) + 2),
              frozenRowCount: title === SHEET_TABS.dashboard ? 2 : 1,
            },
          },
        },
      });
    }
  }

  if (addSheetRequests.length > 0) {
    await googleFetch(`${SHEETS_API}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, token, {
      method: 'POST',
      body: JSON.stringify({ requests: addSheetRequests }),
    });
  }

  // Write headers only where blank (preserving any existing accounting data!)
  const valueUpdates: Array<{ range: string; values: unknown[][] }> = [];

  for (const [title, cols] of Object.entries(HEADERS)) {
    if (isNewWorkbook) {
      valueUpdates.push({ range: `'${title}'!A1`, values: [cols] });
    } else {
      const checkRes = await googleFetch(
        `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`'${title}'!A1:Z1`)}`,
        token
      );
      const checkData = checkRes.ok ? ((await checkRes.json()) as { values?: unknown[][] }) : {};
      if (!checkData.values || checkData.values.length === 0 || checkData.values[0].length === 0) {
        valueUpdates.push({ range: `'${title}'!A1`, values: [cols] });
      }
    }
  }

  if (isNewWorkbook) {
    // Seed initial Dashboard formulas (live dynamic metrics pulling from sheets)
    valueUpdates.push({
      range: `'${SHEET_TABS.dashboard}'!A1:F28`,
      values: buildDashboardFormulaGrid(),
    });
    // Seed initial Admin user row
    valueUpdates.push({
      range: `'${SHEET_TABS.users}'!A2:G2`,
      values: [[adminEmail, adminName || 'Admin', 'Admin', true, true, getColomboToday(), 'System']],
    });
    // Seed default Config rows
    const defaults = [
      ['cafeName', 'THE NEIGHBOURS CAFE'],
      ['initialCashOpening', '0'],
      ['initialCashOpeningDate', getColomboToday()],
      ['bankOpeningBalances', JSON.stringify({
        'Sampath Bank': 0,
        'Commercial Bank': 0,
        'Amana Bank': 0,
        'Seylan Bank': 0,
        'Other Bank': 0,
      })],
      ['customExpenseCategories', JSON.stringify(DEFAULT_EXPENSE_CATEGORIES)],
      ['appsScriptUrl', ''],
      ['syncMode', 'direct-api'],
      ['autoPollSeconds', '60'],
      ['manualOpeningOverrides', '{}'],
    ];
    valueUpdates.push({ range: `'${SHEET_TABS.config}'!A2:B10`, values: defaults });
  }

  if (valueUpdates.length > 0) {
    await googleFetch(
      `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
      token,
      {
        method: 'POST',
        body: JSON.stringify({
          valueInputOption: 'USER_ENTERED',
          data: valueUpdates,
        }),
      }
    );
  }

  // Apply luxury header styling, filters, currency formats, conditional formatting & Dashboard charts
  const styleRequests: Array<Record<string, unknown>> = [];
  for (const [title, cols] of Object.entries(HEADERS)) {
    const sheetId = existingMap.get(title);
    if (sheetId === undefined) continue;

    // Header row formatting
    styleRequests.push({
      repeatCell: {
        range: { sheetId, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: cols.length },
        cell: {
          userEnteredFormat: {
            backgroundColor: { red: 0.04, green: 0.14, blue: 0.10 },
            textFormat: {
              foregroundColor: { red: 0.95, green: 0.97, blue: 0.96 },
              bold: true,
              fontSize: 10,
            },
            verticalAlignment: 'MIDDLE',
          },
        },
        fields: 'userEnteredFormat(backgroundColor,textFormat,verticalAlignment)',
      },
    });

    // Basic filter
    if (title !== SHEET_TABS.config) {
      styleRequests.push({
        setBasicFilter: {
          filter: {
            range: { sheetId, startRowIndex: 0, startColumnIndex: 0, endColumnIndex: cols.length },
          },
        },
      });
    }

    // LKR currency format for columns containing (LKR)
    cols.forEach((colName, cIdx) => {
      if (colName.includes('(LKR)') || ['Opening Cash', 'Cash Sales', 'Card Sales', 'Total Sales', 'Net Sales', 'Total Expenses', 'Closing Cash', 'Expected Cash', 'Actual Cash'].some((k) => colName.includes(k))) {
        styleRequests.push({
          repeatCell: {
            range: { sheetId, startRowIndex: 1, endRowIndex: 500, startColumnIndex: cIdx, endColumnIndex: cIdx + 1 },
            cell: {
              userEnteredFormat: {
                numberFormat: { type: 'CURRENCY', pattern: '"Rs. "#,##0.00' },
              },
            },
            fields: 'userEnteredFormat.numberFormat',
          },
        });
      }
      if (colName === 'Date' || colName.endsWith(' Date')) {
        styleRequests.push({
          repeatCell: {
            range: { sheetId, startRowIndex: 1, endRowIndex: 500, startColumnIndex: cIdx, endColumnIndex: cIdx + 1 },
            cell: {
              userEnteredFormat: {
                numberFormat: { type: 'DATE', pattern: 'yyyy-mm-dd' },
              },
            },
            fields: 'userEnteredFormat.numberFormat',
          },
        });
      }
    });

    // Conditional formatting for Status column
    const statusIdx = cols.indexOf('Status');
    if (statusIdx !== -1) {
      styleRequests.push({
        addConditionalFormatRule: {
          rule: {
            ranges: [{ sheetId, startRowIndex: 1, endRowIndex: 500, startColumnIndex: statusIdx, endColumnIndex: statusIdx + 1 }],
            booleanRule: {
              condition: { type: 'TEXT_EQ', values: [{ userEnteredValue: 'Reversed' }] },
              format: {
                backgroundColor: { red: 0.98, green: 0.87, blue: 0.89 },
                textFormat: { foregroundColor: { red: 0.65, green: 0.08, blue: 0.18 }, bold: true },
              },
            },
          },
          index: 0,
        },
      });
    }
  }

  // Add Dashboard styling & embedded charts only when creating a fresh workbook
  if (isNewWorkbook) {
    const dashId = existingMap.get(SHEET_TABS.dashboard);
    if (dashId !== undefined) {
      styleRequests.push(
        {
          mergeCells: {
            range: { sheetId: dashId, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: 6 },
            mergeType: 'MERGE_ALL',
          },
        },
        {
          repeatCell: {
            range: { sheetId: dashId, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: 6 },
            cell: {
              userEnteredFormat: {
                backgroundColor: { red: 0.04, green: 0.14, blue: 0.10 },
                textFormat: {
                  foregroundColor: { red: 0.96, green: 0.98, blue: 0.97 },
                  bold: true,
                  fontSize: 15,
                },
                horizontalAlignment: 'LEFT',
                verticalAlignment: 'MIDDLE',
              },
            },
            fields: 'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment)',
          },
        },
        {
          repeatCell: {
            range: { sheetId: dashId, startRowIndex: 4, endRowIndex: 28, startColumnIndex: 1, endColumnIndex: 2 },
            cell: {
              userEnteredFormat: {
                numberFormat: { type: 'CURRENCY', pattern: '"Rs. "#,##0.00' },
                textFormat: { bold: true },
              },
            },
            fields: 'userEnteredFormat(numberFormat,textFormat)',
          },
        },
        {
          repeatCell: {
            range: { sheetId: dashId, startRowIndex: 4, endRowIndex: 12, startColumnIndex: 4, endColumnIndex: 5 },
            cell: {
              userEnteredFormat: {
                numberFormat: { type: 'CURRENCY', pattern: '"Rs. "#,##0.00' },
                textFormat: { bold: true },
              },
            },
            fields: 'userEnteredFormat(numberFormat,textFormat)',
          },
        },
        // Chart 1: Bank-wise Card Sales Bar Chart
        {
          addChart: {
            chart: {
              spec: {
                title: 'Bank-wise Card Sales (LKR)',
                basicChart: {
                  chartType: 'COLUMN',
                  legendPosition: 'NO_LEGEND',
                  domains: [{ domain: { sourceRange: { sources: [{ sheetId: dashId, startRowIndex: 14, endRowIndex: 20, startColumnIndex: 0, endColumnIndex: 1 }] } } }],
                  series: [{
                    series: { sourceRange: { sources: [{ sheetId: dashId, startRowIndex: 14, endRowIndex: 20, startColumnIndex: 1, endColumnIndex: 2 }] } },
                    color: { red: 0.06, green: 0.72, blue: 0.51 },
                  }],
                  headerCount: 1,
                },
              },
              position: {
                overlayPosition: {
                  anchorCell: { sheetId: dashId, rowIndex: 3, columnIndex: 6 },
                  widthPixels: 500,
                  heightPixels: 290,
                },
              },
            },
          },
        },
        // Chart 2: Cash vs Card vs Platforms Breakdown
        {
          addChart: {
            chart: {
              spec: {
                title: 'Sales Breakdown by Channel / Method',
                basicChart: {
                  chartType: 'BAR',
                  legendPosition: 'NO_LEGEND',
                  domains: [{ domain: { sourceRange: { sources: [{ sheetId: dashId, startRowIndex: 4, endRowIndex: 10, startColumnIndex: 3, endColumnIndex: 4 }] } } }],
                  series: [{
                    series: { sourceRange: { sources: [{ sheetId: dashId, startRowIndex: 4, endRowIndex: 10, startColumnIndex: 4, endColumnIndex: 5 }] } },
                    color: { red: 0.02, green: 0.59, blue: 0.41 },
                  }],
                  headerCount: 1,
                },
              },
              position: {
                overlayPosition: {
                  anchorCell: { sheetId: dashId, rowIndex: 19, columnIndex: 6 },
                  widthPixels: 500,
                  heightPixels: 290,
                },
              },
            },
          },
        }
      );
    }
  }

  if (styleRequests.length > 0) {
    // Batch safely
    const res = await googleFetch(`${SHEETS_API}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, token, {
      method: 'POST',
      body: JSON.stringify({ requests: styleRequests }),
    });
    if (!res.ok) {
      // Non-fatal formatting warning (data headers already created)
      console.warn('Partial formatting warning:', await res.text());
    }
  }
}

function buildDashboardFormulaGrid(): (string | number)[][] {
  return [
    ['THE NEIGHBOURS CAFE – FINANCIAL DASHBOARD', '', '', '', '', ''],
    ['Timezone: Asia/Colombo  |  Currency: LKR (Rs.)', '', '', 'All formulas pull live from ledger tabs', '', ''],
    ['', '', '', '', '', ''],
    ['KEY FINANCIAL METRIC', 'AMOUNT (LKR)', '', 'SALES BREAKDOWN (ACTIVE)', 'AMOUNT (LKR)', ''],
    ['Total Sales (All Time)', '=SUMIFS(\'Daily Sales\'!G2:G,\'Daily Sales\'!L2:L,"Active")+SUMIFS(\'Card Sales\'!F2:F,\'Card Sales\'!J2:J,"Active")+SUMIFS(\'PickMe Sales\'!E2:E,\'PickMe Sales\'!M2:M,"Active")+SUMIFS(\'Uber Eats Sales\'!E2:E,\'Uber Eats Sales\'!M2:M,"Active")', '', 'Cash Sales', '=SUMIFS(\'Daily Sales\'!G2:G,\'Daily Sales\'!E2:E,"Cash",\'Daily Sales\'!L2:L,"Active")', ''],
    ['Total Other Income', '=SUMIFS(Income!F2:F,Income!L2:L,"Active")', '', 'Card Sales', '=SUMIFS(\'Card Sales\'!F2:F,\'Card Sales\'!J2:J,"Active")', ''],
    ['Total Expenses', '=SUMIFS(Expenses!G2:G,Expenses!M2:M,"Active")', '', 'Direct Bank Transfer Sales', '=SUMIFS(\'Daily Sales\'!G2:G,\'Daily Sales\'!E2:E,"Bank Transfer",\'Daily Sales\'!L2:L,"Active")', ''],
    ['PickMe Gross Sales', '=SUMIFS(\'PickMe Sales\'!E2:E,\'PickMe Sales\'!M2:M,"Active")', '', 'PickMe Gross Sales', '=SUMIFS(\'PickMe Sales\'!E2:E,\'PickMe Sales\'!M2:M,"Active")', ''],
    ['Uber Eats Gross Sales', '=SUMIFS(\'Uber Eats Sales\'!E2:E,\'Uber Eats Sales\'!M2:M,"Active")', '', 'Uber Eats Gross Sales', '=SUMIFS(\'Uber Eats Sales\'!E2:E,\'Uber Eats Sales\'!M2:M,"Active")', ''],
    ['Total Platform Commissions', '=SUMIFS(\'PickMe Sales\'!H2:H,\'PickMe Sales\'!M2:M,"Active")+SUMIFS(\'Uber Eats Sales\'!H2:H,\'Uber Eats Sales\'!M2:M,"Active")', '', 'Other Sales', '=SUMIFS(\'Daily Sales\'!G2:G,\'Daily Sales\'!E2:E,"Other",\'Daily Sales\'!L2:L,"Active")', ''],
    ['Net Sales (After Disc./Ref.)', '=B5-(SUMIFS(\'PickMe Sales\'!F2:F,\'PickMe Sales\'!M2:M,"Active")+SUMIFS(\'PickMe Sales\'!G2:G,\'PickMe Sales\'!M2:M,"Active")+SUMIFS(\'Uber Eats Sales\'!F2:F,\'Uber Eats Sales\'!M2:M,"Active")+SUMIFS(\'Uber Eats Sales\'!G2:G,\'Uber Eats Sales\'!M2:M,"Active"))', '', '', '', ''],
    ['Operating Profit Estimate', '=B11-B10+B6-B7', '', '', '', ''],
    ['', '', '', '', '', ''],
    ['', '', '', '', '', ''],
    ['BANK-WISE CARD SALES', 'AMOUNT (LKR)', '', 'SETTLEMENT SUMMARY', 'AMOUNT (LKR)', ''],
    ['Sampath Bank', '=SUMIFS(\'Card Sales\'!F2:F,\'Card Sales\'!D2:D,"Sampath Bank",\'Card Sales\'!J2:J,"Active")', '', 'Card Settlements Received', '=SUMIFS(\'Bank Settlements\'!H2:H,\'Bank Settlements\'!O2:O,"Active")', ''],
    ['Commercial Bank', '=SUMIFS(\'Card Sales\'!F2:F,\'Card Sales\'!D2:D,"Commercial Bank",\'Card Sales\'!J2:J,"Active")', '', 'PickMe Settlements Received', '=SUMIFS(\'Platform Settlements\'!H2:H,\'Platform Settlements\'!D2:D,"PickMe",\'Platform Settlements\'!M2:M,"Active")', ''],
    ['Amana Bank', '=SUMIFS(\'Card Sales\'!F2:F,\'Card Sales\'!D2:D,"Amana Bank",\'Card Sales\'!J2:J,"Active")', '', 'Uber Eats Settlements Received', '=SUMIFS(\'Platform Settlements\'!H2:H,\'Platform Settlements\'!D2:D,"Uber Eats",\'Platform Settlements\'!M2:M,"Active")', ''],
    ['Seylan Bank', '=SUMIFS(\'Card Sales\'!F2:F,\'Card Sales\'!D2:D,"Seylan Bank",\'Card Sales\'!J2:J,"Active")', '', 'Pending Card Settlements', '=MAX(0,E6-E16)', ''],
    ['Other Bank', '=SUMIFS(\'Card Sales\'!F2:F,\'Card Sales\'!D2:D,"Other Bank",\'Card Sales\'!J2:J,"Active")', '', 'Pending PickMe Settlements', '=MAX(0,SUMIFS(\'PickMe Sales\'!J2:J,\'PickMe Sales\'!M2:M,"Active")-E17)', ''],
    ['', '', '', 'Pending Uber Eats Settlements', '=MAX(0,SUMIFS(\'Uber Eats Sales\'!J2:J,\'Uber Eats Sales\'!M2:M,"Active")-E18)', ''],
  ];
}

// ===========================================================================
// ROW SERIALIZERS / DESERIALIZERS
// ===========================================================================

const toStr = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim());
const toBool = (v: unknown) => v === true || String(v).toUpperCase() === 'TRUE';
const toDateStr = (v: unknown) => {
  const s = toStr(v);
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : s;
};
const toStatus = (v: unknown) => (toStr(v) === 'Reversed' ? 'Reversed' : 'Active');

export const serializeDailySale = (r: DailySaleRecord) => [
  r.id, r.date, r.timestamp, r.channel, r.paymentMethod, r.description,
  round2(r.amount), r.bank, r.reference, r.notes, r.enteredBy, r.status,
  r.reversedBy ?? '', r.reversedAt ?? '', r.reversalReason ?? '',
];

export const serializeIncome = (r: IncomeRecord) => [
  r.id, r.date, r.timestamp, r.description, r.category, round2(r.amount),
  r.paymentMethod, r.bank, r.reference, r.notes, r.enteredBy, r.status,
  r.reversedBy ?? '', r.reversedAt ?? '', r.reversalReason ?? '',
];

export const serializeExpense = (r: ExpenseRecord) => [
  r.id, r.date, r.timestamp, r.description, r.categoryGroup, r.category,
  round2(r.amount), r.paymentMethod, r.bank, r.reference, r.notes, r.enteredBy,
  r.status, r.reversedBy ?? '', r.reversedAt ?? '', r.reversalReason ?? '',
];

export const serializeCardSale = (r: CardSaleRecord) => [
  r.id, r.date, r.timestamp, r.bank, r.channel, round2(r.amount),
  r.reference, r.notes, r.enteredBy, r.status,
  r.reversedBy ?? '', r.reversedAt ?? '', r.reversalReason ?? '',
];

export const serializeBankTx = (r: BankTransactionRecord) => [
  r.id, r.date, r.timestamp, r.bank, r.transactionType, r.description,
  round2(r.amount), r.reference, r.relatedTransactionId, r.notes, r.enteredBy,
  r.status, r.reversedBy ?? '', r.reversedAt ?? '', r.reversalReason ?? '',
];

export const serializePlatformSale = (r: PlatformSaleRecord) => [
  r.id, r.date, r.timestamp, r.orderCount, round2(r.grossSales),
  round2(r.discounts), round2(r.refunds), round2(r.commission),
  round2(r.otherDeductions), round2(r.netSettlement), r.notes, r.enteredBy,
  r.status, r.reversedBy ?? '', r.reversedAt ?? '', r.reversalReason ?? '',
];

export const serializeBankSettlement = (r: BankSettlementRecord) => [
  r.id, r.date, r.timestamp, r.bank, r.relatedCardSaleId, r.relatedCardSaleDate,
  round2(r.cardSalesAmount), round2(r.actualSettlementAmount), r.settlementDate,
  round2(r.pendingAmount), r.reference, r.settlementStatus, r.notes, r.enteredBy,
  r.status, r.reversedBy ?? '', r.reversedAt ?? '', r.reversalReason ?? '',
];

export const serializePlatformSettlement = (r: PlatformSettlementRecord) => [
  r.id, r.date, r.timestamp, r.platform, r.relatedSaleId, r.relatedSaleDate,
  r.settlementDate, round2(r.amountReceived), r.receivingBank, r.reference,
  r.notes, r.enteredBy, r.status, r.reversedBy ?? '', r.reversedAt ?? '', r.reversalReason ?? '',
];

export const serializeCashCount = (r: CashCountRecord) => [
  r.id, r.date, r.timestamp, JSON.stringify(r.denominations), r.totalNotesAndCoins,
  round2(r.physicalCashCount), round2(r.expectedCash), round2(r.cashDifference),
  r.countStatus, r.notes, r.enteredBy, r.status,
  r.reversedBy ?? '', r.reversedAt ?? '', r.reversalReason ?? '',
];

export const serializeDailySummary = (r: DailySummaryRecord) => [
  r.date, round2(r.openingCash), round2(r.cashSales), round2(r.cardSales),
  round2(r.pickMeSales), round2(r.uberEatsSales), round2(r.directBankTransferSales),
  round2(r.otherSales), round2(r.totalSales), round2(r.discountsAndRefunds),
  round2(r.netSales), round2(r.platformCommissions), round2(r.otherCashIncome),
  round2(r.otherBankIncome), round2(r.totalOtherIncome), round2(r.cashExpenses),
  round2(r.bankExpenses), round2(r.totalExpenses), round2(r.cashDeposits),
  round2(r.expectedCash), round2(r.actualCash), round2(r.cashDifference),
  round2(r.closingCash), round2(r.pendingBankSettlements),
  round2(r.pendingPickMeSettlements), round2(r.pendingUberEatsSettlements),
  r.dayStatus, r.closedBy, r.closedAt, r.reopenedBy ?? '', r.reopenedAt ?? '', r.reopenReason ?? '',
];

export const serializeDailyNote = (r: DailyNoteRecord) => [
  r.id, r.date, r.timestamp, r.category, r.content, r.enteredBy, r.status,
  r.reversedBy ?? '', r.reversedAt ?? '', r.reversalReason ?? '',
];

export const serializeTxHistory = (r: TransactionHistoryRecord) => [
  r.id, r.date, r.timestamp, r.module, r.description, round2(r.amount),
  r.paymentMethod, r.bank, r.enteredBy, r.status,
];

export const serializeActivityLog = (r: ActivityLogRecord) => [
  r.id, r.date, r.timestamp, r.username, r.action, r.transactionId,
  r.previousValue, r.newValue, r.reason,
];

export const serializeUser = (r: UserRecord) => [
  r.email, r.name, r.role, r.canCloseDay, r.active, r.addedAt, r.addedBy,
];

/**
 * Loads the ENTIRE accounting database from Google Sheets in a single batchGet call.
 */
export async function loadDatabaseFromSheets(
  token: string,
  spreadsheetId: string
): Promise<CafeDatabase> {
  const tabsToRead = [
    SHEET_TABS.dailySales,
    SHEET_TABS.income,
    SHEET_TABS.expenses,
    SHEET_TABS.cardSales,
    SHEET_TABS.bankTransactions,
    SHEET_TABS.pickMeSales,
    SHEET_TABS.uberEatsSales,
    SHEET_TABS.bankSettlements,
    SHEET_TABS.platformSettlements,
    SHEET_TABS.cashCounting,
    SHEET_TABS.dailySummary,
    SHEET_TABS.dailyNotes,
    SHEET_TABS.transactionHistory,
    SHEET_TABS.activityLog,
    SHEET_TABS.users,
    SHEET_TABS.config,
  ];

  const query = tabsToRead
    .map((t) => `ranges=${encodeURIComponent(`'${t}'!A2:AF`)}`)
    .join('&');

  const res = await googleFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchGet?${query}&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING`,
    token
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to read Google Sheets data (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as {
    valueRanges?: Array<{ range?: string; values?: unknown[][] }>;
  };
  const vr = data.valueRanges ?? [];
  const rows = (idx: number): unknown[][] => (vr[idx]?.values ?? []).filter((r) => r && r.length > 0 && toStr(r[0]) !== '');

  const dailySales: DailySaleRecord[] = rows(0).map((r) => ({
    id: toStr(r[0]),
    date: toDateStr(r[1]),
    timestamp: toStr(r[2]),
    channel: (toStr(r[3]) || 'Direct Shop Sales') as DailySaleRecord['channel'],
    paymentMethod: (toStr(r[4]) || 'Cash') as DailySaleRecord['paymentMethod'],
    description: toStr(r[5]),
    amount: safeNumber(r[6]),
    bank: toStr(r[7]),
    reference: toStr(r[8]),
    notes: toStr(r[9]),
    enteredBy: toStr(r[10]),
    status: toStatus(r[11]),
    reversedBy: toStr(r[12]) || undefined,
    reversedAt: toStr(r[13]) || undefined,
    reversalReason: toStr(r[14]) || undefined,
  }));

  const income: IncomeRecord[] = rows(1).map((r) => ({
    id: toStr(r[0]),
    date: toDateStr(r[1]),
    timestamp: toStr(r[2]),
    description: toStr(r[3]),
    category: toStr(r[4]),
    amount: safeNumber(r[5]),
    paymentMethod: toStr(r[6]) === 'Bank Transfer' ? 'Bank Transfer' : 'Cash',
    bank: toStr(r[7]),
    reference: toStr(r[8]),
    notes: toStr(r[9]),
    enteredBy: toStr(r[10]),
    status: toStatus(r[11]),
    reversedBy: toStr(r[12]) || undefined,
    reversedAt: toStr(r[13]) || undefined,
    reversalReason: toStr(r[14]) || undefined,
  }));

  const expenses: ExpenseRecord[] = rows(2).map((r) => ({
    id: toStr(r[0]),
    date: toDateStr(r[1]),
    timestamp: toStr(r[2]),
    description: toStr(r[3]),
    categoryGroup: toStr(r[4]),
    category: toStr(r[5]),
    amount: safeNumber(r[6]),
    paymentMethod: (toStr(r[7]) || 'Cash') as ExpenseRecord['paymentMethod'],
    bank: toStr(r[8]),
    reference: toStr(r[9]),
    notes: toStr(r[10]),
    enteredBy: toStr(r[11]),
    status: toStatus(r[12]),
    reversedBy: toStr(r[13]) || undefined,
    reversedAt: toStr(r[14]) || undefined,
    reversalReason: toStr(r[15]) || undefined,
  }));

  const cardSales: CardSaleRecord[] = rows(3).map((r) => ({
    id: toStr(r[0]),
    date: toDateStr(r[1]),
    timestamp: toStr(r[2]),
    bank: (BANKS.includes(toStr(r[3]) as BankName) ? toStr(r[3]) : 'Other Bank') as BankName,
    channel: (toStr(r[4]) || 'Direct Shop Sales') as CardSaleRecord['channel'],
    amount: safeNumber(r[5]),
    reference: toStr(r[6]),
    notes: toStr(r[7]),
    enteredBy: toStr(r[8]),
    status: toStatus(r[9]),
    reversedBy: toStr(r[10]) || undefined,
    reversedAt: toStr(r[11]) || undefined,
    reversalReason: toStr(r[12]) || undefined,
  }));

  const bankTransactions: BankTransactionRecord[] = rows(4).map((r) => ({
    id: toStr(r[0]),
    date: toDateStr(r[1]),
    timestamp: toStr(r[2]),
    bank: (BANKS.includes(toStr(r[3]) as BankName) ? toStr(r[3]) : 'Other Bank') as BankName,
    transactionType: toStr(r[4]) as BankTransactionRecord['transactionType'],
    description: toStr(r[5]),
    amount: safeNumber(r[6]),
    reference: toStr(r[7]),
    relatedTransactionId: toStr(r[8]),
    notes: toStr(r[9]),
    enteredBy: toStr(r[10]),
    status: toStatus(r[11]),
    reversedBy: toStr(r[12]) || undefined,
    reversedAt: toStr(r[13]) || undefined,
    reversalReason: toStr(r[14]) || undefined,
  }));

  const mapPlatform = (list: unknown[][], platform: 'PickMe' | 'Uber Eats'): PlatformSaleRecord[] =>
    list.map((r) => ({
      id: toStr(r[0]),
      date: toDateStr(r[1]),
      timestamp: toStr(r[2]),
      platform,
      orderCount: Math.round(safeNumber(r[3])),
      grossSales: safeNumber(r[4]),
      discounts: safeNumber(r[5]),
      refunds: safeNumber(r[6]),
      commission: safeNumber(r[7]),
      otherDeductions: safeNumber(r[8]),
      netSettlement: safeNumber(r[9]),
      notes: toStr(r[10]),
      enteredBy: toStr(r[11]),
      status: toStatus(r[12]),
      reversedBy: toStr(r[13]) || undefined,
      reversedAt: toStr(r[14]) || undefined,
      reversalReason: toStr(r[15]) || undefined,
    }));

  const pickMeSales = mapPlatform(rows(5), 'PickMe');
  const uberEatsSales = mapPlatform(rows(6), 'Uber Eats');

  const bankSettlements: BankSettlementRecord[] = rows(7).map((r) => ({
    id: toStr(r[0]),
    date: toDateStr(r[1]),
    timestamp: toStr(r[2]),
    bank: (BANKS.includes(toStr(r[3]) as BankName) ? toStr(r[3]) : 'Other Bank') as BankName,
    relatedCardSaleId: toStr(r[4]),
    relatedCardSaleDate: toDateStr(r[5]),
    cardSalesAmount: safeNumber(r[6]),
    actualSettlementAmount: safeNumber(r[7]),
    settlementDate: toDateStr(r[8]),
    pendingAmount: safeNumber(r[9]),
    reference: toStr(r[10]),
    settlementStatus: (toStr(r[11]) || 'Pending') as BankSettlementRecord['settlementStatus'],
    notes: toStr(r[12]),
    enteredBy: toStr(r[13]),
    status: toStatus(r[14]),
    reversedBy: toStr(r[15]) || undefined,
    reversedAt: toStr(r[16]) || undefined,
    reversalReason: toStr(r[17]) || undefined,
  }));

  const platformSettlements: PlatformSettlementRecord[] = rows(8).map((r) => ({
    id: toStr(r[0]),
    date: toDateStr(r[1]),
    timestamp: toStr(r[2]),
    platform: toStr(r[3]) === 'Uber Eats' ? 'Uber Eats' : 'PickMe',
    relatedSaleId: toStr(r[4]),
    relatedSaleDate: toDateStr(r[5]),
    settlementDate: toDateStr(r[6]),
    amountReceived: safeNumber(r[7]),
    receivingBank: (BANKS.includes(toStr(r[8]) as BankName) ? toStr(r[8]) : 'Other Bank') as BankName,
    reference: toStr(r[9]),
    notes: toStr(r[10]),
    enteredBy: toStr(r[11]),
    status: toStatus(r[12]),
    reversedBy: toStr(r[13]) || undefined,
    reversedAt: toStr(r[14]) || undefined,
    reversalReason: toStr(r[15]) || undefined,
  }));

  const cashCounting: CashCountRecord[] = rows(9).map((r) => {
    let denominations: Record<string, number> = {};
    try {
      denominations = JSON.parse(toStr(r[3]) || '{}');
    } catch {
      denominations = {};
    }
    return {
      id: toStr(r[0]),
      date: toDateStr(r[1]),
      timestamp: toStr(r[2]),
      denominations,
      totalNotesAndCoins: Math.round(safeNumber(r[4])),
      physicalCashCount: safeNumber(r[5]),
      expectedCash: safeNumber(r[6]),
      cashDifference: safeNumber(r[7]),
      countStatus: (toStr(r[8]) || 'Balanced') as CashCountRecord['countStatus'],
      notes: toStr(r[9]),
      enteredBy: toStr(r[10]),
      status: toStatus(r[11]),
      reversedBy: toStr(r[12]) || undefined,
      reversedAt: toStr(r[13]) || undefined,
      reversalReason: toStr(r[14]) || undefined,
    };
  });

  const dailySummaries: DailySummaryRecord[] = rows(10).map((r) => ({
    date: toDateStr(r[0]),
    openingCash: safeNumber(r[1]),
    cashSales: safeNumber(r[2]),
    cardSales: safeNumber(r[3]),
    pickMeSales: safeNumber(r[4]),
    uberEatsSales: safeNumber(r[5]),
    directBankTransferSales: safeNumber(r[6]),
    otherSales: safeNumber(r[7]),
    totalSales: safeNumber(r[8]),
    discountsAndRefunds: safeNumber(r[9]),
    netSales: safeNumber(r[10]),
    platformCommissions: safeNumber(r[11]),
    otherCashIncome: safeNumber(r[12]),
    otherBankIncome: safeNumber(r[13]),
    totalOtherIncome: safeNumber(r[14]),
    cashExpenses: safeNumber(r[15]),
    bankExpenses: safeNumber(r[16]),
    totalExpenses: safeNumber(r[17]),
    cashDeposits: safeNumber(r[18]),
    expectedCash: safeNumber(r[19]),
    actualCash: safeNumber(r[20]),
    cashDifference: safeNumber(r[21]),
    closingCash: safeNumber(r[22]),
    pendingBankSettlements: safeNumber(r[23]),
    pendingPickMeSettlements: safeNumber(r[24]),
    pendingUberEatsSettlements: safeNumber(r[25]),
    dayStatus: toStr(r[26]) === 'Closed' ? 'Closed' : 'Open',
    closedBy: toStr(r[27]),
    closedAt: toStr(r[28]),
    reopenedBy: toStr(r[29]) || undefined,
    reopenedAt: toStr(r[30]) || undefined,
    reopenReason: toStr(r[31]) || undefined,
  }));

  const dailyNotes: DailyNoteRecord[] = rows(11).map((r) => ({
    id: toStr(r[0]),
    date: toDateStr(r[1]),
    timestamp: toStr(r[2]),
    category: (toStr(r[3]) || 'Other Important Notes') as DailyNoteRecord['category'],
    content: toStr(r[4]),
    enteredBy: toStr(r[5]),
    status: toStatus(r[6]),
    reversedBy: toStr(r[7]) || undefined,
    reversedAt: toStr(r[8]) || undefined,
    reversalReason: toStr(r[9]) || undefined,
  }));

  const transactionHistory: TransactionHistoryRecord[] = rows(12).map((r) => ({
    id: toStr(r[0]),
    date: toDateStr(r[1]),
    timestamp: toStr(r[2]),
    module: toStr(r[3]),
    description: toStr(r[4]),
    amount: safeNumber(r[5]),
    paymentMethod: toStr(r[6]),
    bank: toStr(r[7]),
    enteredBy: toStr(r[8]),
    status: toStatus(r[9]),
  }));

  const activityLog: ActivityLogRecord[] = rows(13).map((r) => ({
    id: toStr(r[0]),
    date: toDateStr(r[1]),
    timestamp: toStr(r[2]),
    username: toStr(r[3]),
    action: toStr(r[4]),
    transactionId: toStr(r[5]),
    previousValue: toStr(r[6]),
    newValue: toStr(r[7]),
    reason: toStr(r[8]),
  }));

  const users: UserRecord[] = rows(14).map((r) => ({
    email: toStr(r[0]).toLowerCase(),
    name: toStr(r[1]),
    role: (['Admin', 'Accounts Staff', 'Boss'].includes(toStr(r[2])) ? toStr(r[2]) : 'Accounts Staff') as UserRecord['role'],
    canCloseDay: toBool(r[3]),
    active: r[4] === '' || r[4] === undefined ? true : toBool(r[4]),
    addedAt: toStr(r[5]),
    addedBy: toStr(r[6]),
  }));

  const cfgMap = new Map<string, string>();
  for (const r of rows(15)) {
    cfgMap.set(toStr(r[0]), toStr(r[1]));
  }

  const parseJson = <T,>(raw: string | undefined, fallback: T): T => {
    if (!raw) return fallback;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  };

  const config: ConfigSettings = {
    cafeName: cfgMap.get('cafeName') || 'THE NEIGHBOURS CAFE',
    initialCashOpening: safeNumber(cfgMap.get('initialCashOpening')),
    initialCashOpeningDate: cfgMap.get('initialCashOpeningDate') || getColomboToday(),
    bankOpeningBalances: parseJson(cfgMap.get('bankOpeningBalances'), {
      'Sampath Bank': 0,
      'Commercial Bank': 0,
      'Amana Bank': 0,
      'Seylan Bank': 0,
      'Other Bank': 0,
    }),
    customExpenseCategories: parseJson(
      cfgMap.get('customExpenseCategories'),
      structuredClone(DEFAULT_EXPENSE_CATEGORIES)
    ),
    appsScriptUrl: cfgMap.get('appsScriptUrl') || '',
    syncMode: cfgMap.get('syncMode') === 'apps-script' ? 'apps-script' : 'direct-api',
    autoPollSeconds: Math.max(15, safeNumber(cfgMap.get('autoPollSeconds')) || 60),
    manualOpeningOverrides: parseJson(cfgMap.get('manualOpeningOverrides'), {}),
  };

  return {
    dailySales,
    income,
    expenses,
    cardSales,
    pickMeSales,
    uberEatsSales,
    platformSettlements,
    bankTransactions,
    bankSettlements,
    cashCounting,
    dailySummaries,
    dailyNotes,
    transactionHistory,
    activityLog,
    users,
    config,
  };
}

/**
 * Appends rows to a specific sheet tab.
 */
export async function appendSheetRows(
  token: string,
  spreadsheetId: string,
  sheetTitle: string,
  rows: unknown[][]
): Promise<void> {
  if (rows.length === 0) return;
  const res = await googleFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`'${sheetTitle}'!A:A`)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({ values: rows }),
    }
  );
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Failed saving to '${sheetTitle}' (${res.status}): ${txt}`);
  }
}

/**
 * Finds a row by Column A value (ID or Date) and updates it in place. If not found, appends it.
 */
export async function upsertSheetRowByKey(
  token: string,
  spreadsheetId: string,
  sheetTitle: string,
  key: string,
  row: unknown[]
): Promise<void> {
  const colRes = await googleFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`'${sheetTitle}'!A1:A1000`)}`,
    token
  );
  if (!colRes.ok) {
    throw new Error(`Could not scan '${sheetTitle}' for record ${key}.`);
  }
  const colData = (await colRes.json()) as { values?: unknown[][] };
  const values = colData.values ?? [];
  let rowIndex = -1;
  for (let i = 1; i < values.length; i++) {
    if (toStr(values[i]?.[0]).toLowerCase() === key.toLowerCase()) {
      rowIndex = i + 1;
      break;
    }
  }

  if (rowIndex === -1) {
    await appendSheetRows(token, spreadsheetId, sheetTitle, [row]);
    return;
  }

  const updRes = await googleFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`'${sheetTitle}'!A${rowIndex}`)}?valueInputOption=USER_ENTERED`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({ values: [row] }),
    }
  );
  if (!updRes.ok) {
    throw new Error(`Failed updating row ${rowIndex} in '${sheetTitle}'.`);
  }
}

/**
 * Saves the Config tab cleanly.
 */
export async function saveConfigToSheet(
  token: string,
  spreadsheetId: string,
  config: ConfigSettings
): Promise<void> {
  const rows: [string, string][] = [
    ['cafeName', config.cafeName],
    ['initialCashOpening', String(config.initialCashOpening)],
    ['initialCashOpeningDate', config.initialCashOpeningDate],
    ['bankOpeningBalances', JSON.stringify(config.bankOpeningBalances)],
    ['customExpenseCategories', JSON.stringify(config.customExpenseCategories)],
    ['appsScriptUrl', config.appsScriptUrl],
    ['syncMode', config.syncMode],
    ['autoPollSeconds', String(config.autoPollSeconds)],
    ['manualOpeningOverrides', JSON.stringify(config.manualOpeningOverrides)],
  ];
  const res = await googleFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`'${SHEET_TABS.config}'!A2:B${rows.length + 1}`)}?valueInputOption=RAW`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({ values: rows }),
    }
  );
  if (!res.ok) {
    throw new Error('Failed saving Config tab to Google Sheets.');
  }
}

/**
 * Overwrites computed report tabs (Weekly Reports, Monthly Reports, Yearly Reports) so Google Sheets matches the website identically.
 */
export async function syncReportTab(
  token: string,
  spreadsheetId: string,
  sheetTitle: string,
  rows: (string | number)[][]
): Promise<void> {
  await googleFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`'${sheetTitle}'!A2:Z500`)}:clear`,
    token,
    { method: 'POST', body: JSON.stringify({}) }
  );
  if (rows.length === 0) return;
  const res = await googleFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`'${sheetTitle}'!A2`)}?valueInputOption=USER_ENTERED`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({ values: rows }),
    }
  );
  if (!res.ok) {
    throw new Error(`Failed syncing '${sheetTitle}'.`);
  }
}
