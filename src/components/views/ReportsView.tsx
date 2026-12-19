import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download, RefreshCw } from 'lucide-react';
import { useAccounting } from '../../context/AccountingContext';
import { computePeriodReport, getMonthlyReport, getWeeklyReportForDate, getYearlyReport } from '../../lib/accounting';
import { BANKS } from '../../types/accounting';
import { MONTH_NAMES, formatLKR } from '../../lib/format';
import { exportReportToExcel, exportReportToPDF } from '../../lib/exports';
import { MetricTile, PageHeader, Panel, btnPrimary, btnSecondary } from '../ui/Primitives';

type ReportMode = 'daily' | 'weekly' | 'monthly' | 'yearly';

export function ReportsView() {
  const { db, selectedDate, syncReportsToGoogleSheets } = useAccounting();
  const [mode, setMode] = useState<ReportMode>('monthly');
  const [dailyDate, setDailyDate] = useState(selectedDate);
  const [weekRefDate, setWeekRefDate] = useState(selectedDate);
  const [monthYear, setMonthYear] = useState(Number(selectedDate.slice(0, 4)));
  const [monthIdx, setMonthIdx] = useState(Number(selectedDate.slice(5, 7)) - 1);
  const [yearlyYear, setYearlyYear] = useState(Number(selectedDate.slice(0, 4)));
  const [syncingSheets, setSyncingSheets] = useState(false);

  const report = useMemo(() => {
    if (mode === 'daily') return computePeriodReport(db, `Daily Report (${dailyDate})`, dailyDate, dailyDate);
    if (mode === 'weekly') return getWeeklyReportForDate(db, weekRefDate);
    if (mode === 'monthly') return getMonthlyReport(db, monthYear, monthIdx);
    return getYearlyReport(db, yearlyYear);
  }, [db, mode, dailyDate, weekRefDate, monthYear, monthIdx, yearlyYear]);

  const handleSyncTabs = async () => {
    setSyncingSheets(true);
    try {
      await syncReportsToGoogleSheets();
    } finally {
      setSyncingSheets(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Reports & Exports"
        subtitle="Automatic Daily, Weekly (Mon–Sun), Monthly, and Yearly reports matching Google Sheets totals"
        action={
          <>
            <button onClick={handleSyncTabs} disabled={syncingSheets} className={btnSecondary}>
              <RefreshCw className={`w-4 h-4 ${syncingSheets ? 'animate-spin' : ''}`} />
              Sync to Sheets Tabs
            </button>
            <button onClick={() => exportReportToExcel(report, `NeighborsCafe_${mode}`)} className={btnSecondary}>
              <Download className="w-4 h-4" /> Excel (.xlsx)
            </button>
            <button onClick={() => exportReportToPDF(report, `NeighborsCafe_${mode}`)} className={btnPrimary}>
              <Download className="w-4 h-4" /> PDF Report
            </button>
          </>
        }
      />

      {/* Mode Switcher & Period Selector */}
      <Panel>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-[#0C120F] border border-[#1F2D26] rounded-lg w-fit">
            {(['daily', 'weekly', 'monthly', 'yearly'] as ReportMode[]).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer whitespace-nowrap ${
                  mode === m ? 'bg-emerald-600 text-white' : 'text-[#8FA096] hover:text-white'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {mode === 'daily' && (
              <input type="date" value={dailyDate} onChange={(e) => setDailyDate(e.target.value)} className="h-9 rounded-lg bg-[#0C120F] border border-[#1F2D26] px-3 text-xs font-mono text-[#E6ECE9]" />
            )}
            {mode === 'weekly' && (
              <div className="flex items-center gap-2 text-xs text-[#8FA096]">
                <span>Any day in week (Mon–Sun):</span>
                <input type="date" value={weekRefDate} onChange={(e) => setWeekRefDate(e.target.value)} className="h-9 rounded-lg bg-[#0C120F] border border-[#1F2D26] px-3 text-xs font-mono text-[#E6ECE9]" />
              </div>
            )}
            {mode === 'monthly' && (
              <>
                <select value={monthIdx} onChange={(e) => setMonthIdx(Number(e.target.value))} className="h-9 rounded-lg bg-[#0C120F] border border-[#1F2D26] px-3 text-xs text-[#E6ECE9]">
                  {MONTH_NAMES.map((name, i) => <option key={name} value={i}>{name}</option>)}
                </select>
                <input type="number" value={monthYear} onChange={(e) => setMonthYear(Number(e.target.value))} className="h-9 w-24 rounded-lg bg-[#0C120F] border border-[#1F2D26] px-3 text-xs font-mono text-[#E6ECE9]" />
              </>
            )}
            {mode === 'yearly' && (
              <input type="number" value={yearlyYear} onChange={(e) => setYearlyYear(Number(e.target.value))} className="h-9 w-28 rounded-lg bg-[#0C120F] border border-[#1F2D26] px-3 text-xs font-mono text-[#E6ECE9]" />
            )}
          </div>
        </div>
      </Panel>

      {/* Headline Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <MetricTile label="Gross Total Sales" value={formatLKR(report.grossSales)} tone="emerald" subtext={`${report.startDate} to ${report.endDate}`} />
        <MetricTile label="Net Sales" value={formatLKR(report.netSales)} subtext={`Disc./Ref.: ${formatLKR(report.discountsAndRefunds)}`} />
        <MetricTile label="Total Other Income" value={formatLKR(report.otherIncome)} subtext={`Cash: ${formatLKR(report.cashIncome)}`} />
        <MetricTile label="Total Expenses" value={formatLKR(report.totalExpenses)} tone="rose" subtext={`Comm.: ${formatLKR(report.totalCommissions)}`} />
        <MetricTile label="Operating Profit" value={formatLKR(report.operatingProfit)} tone={report.operatingProfit >= 0 ? 'emerald' : 'rose'} subtext="Net − Comm. + Income − Exp." />
        <MetricTile label={mode === 'yearly' ? 'Average Monthly Sales' : 'Average Daily Sales'} value={formatLKR(mode === 'yearly' ? report.totalSales / 12 : report.averageDailySales)} />
        <MetricTile label="Highest Sales Day" value={report.highestDay ? formatLKR(report.highestDay.amount) : '—'} subtext={report.highestDay?.date ?? 'No sales'} />
        <MetricTile label="Lowest Sales Day" value={report.lowestDay ? formatLKR(report.lowestDay.amount) : '—'} subtext={report.lowestDay?.date ?? 'No sales'} />
      </div>

      {/* Period Chart */}
      <Panel title={`Sales vs Expenses · ${report.label}`}>
        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={report.dailySeries}>
              <CartesianGrid stroke="#1A2620" strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ fill: '#7D8F84', fontSize: 10 }} axisLine={{ stroke: '#1F2D26' }} />
              <YAxis tick={{ fill: '#7D8F84', fontSize: 10 }} axisLine={{ stroke: '#1F2D26' }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
              <Tooltip
                contentStyle={{ backgroundColor: '#111815', border: '1px solid #26382F', borderRadius: 8, color: '#F2F5F3', fontSize: 12 }}
                formatter={(v) => formatLKR(Number(v))}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="sales" name="Sales" fill="#10B981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="expenses" name="Expenses" fill="#E11D48" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Channel & Payment Breakdown */}
        <Panel title="Channel & Payment Breakdown">
          <div className="space-y-4">
            <div>
              <div className="text-xs font-medium text-[#7D8F84] mb-1.5">By Payment Method</div>
              <dl className="divide-y divide-[#1A2620] text-xs">
                <div className="flex justify-between py-1.5"><dt className="text-[#9CB0A5]">Cash Sales</dt><dd className="font-mono tabular-nums text-[#E6ECE9]">{formatLKR(report.cashSales)}</dd></div>
                <div className="flex justify-between py-1.5"><dt className="text-[#9CB0A5]">Card Sales</dt><dd className="font-mono tabular-nums text-[#E6ECE9]">{formatLKR(report.cardSales)}</dd></div>
                <div className="flex justify-between py-1.5"><dt className="text-[#9CB0A5]">Direct Bank Transfer</dt><dd className="font-mono tabular-nums text-[#E6ECE9]">{formatLKR(report.directBankTransferSales)}</dd></div>
                <div className="flex justify-between py-1.5"><dt className="text-[#9CB0A5]">PickMe Gross</dt><dd className="font-mono tabular-nums text-[#E6ECE9]">{formatLKR(report.pickMeSales)}</dd></div>
                <div className="flex justify-between py-1.5"><dt className="text-[#9CB0A5]">Uber Eats Gross</dt><dd className="font-mono tabular-nums text-[#E6ECE9]">{formatLKR(report.uberEatsSales)}</dd></div>
              </dl>
            </div>
            <div>
              <div className="text-xs font-medium text-[#7D8F84] mb-1.5">Card Sales by Bank</div>
              <dl className="divide-y divide-[#1A2620] text-xs">
                {BANKS.map((b) => (
                  <div key={b} className="flex justify-between py-1.5">
                    <dt className="text-[#9CB0A5]">{b}</dt>
                    <dd className="font-mono tabular-nums text-[#E6ECE9]">{formatLKR(report.bankCardSales[b] ?? 0)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </Panel>

        {/* Platform Performance */}
        <Panel title="Delivery Platform Performance">
          <div className="space-y-4">
            {[
              { name: 'PickMe', stat: report.pickMeSummary },
              { name: 'Uber Eats', stat: report.uberEatsSummary },
            ].map(({ name, stat }) => (
              <dl key={name} className="divide-y divide-[#1A2620] text-xs">
                <div className="pb-1.5 font-semibold text-[#F2F5F3]">{name} ({stat.orders} orders)</div>
                <div className="flex justify-between py-1.5"><dt className="text-[#8FA096]">Gross Sales</dt><dd className="font-mono tabular-nums text-emerald-400">{formatLKR(stat.gross)}</dd></div>
                <div className="flex justify-between py-1.5"><dt className="text-[#8FA096]">Discounts / Refunds</dt><dd className="font-mono tabular-nums text-rose-400">{formatLKR(stat.discounts + stat.refunds)}</dd></div>
                <div className="flex justify-between py-1.5"><dt className="text-[#8FA096]">Commission &amp; Deductions</dt><dd className="font-mono tabular-nums text-rose-400">{formatLKR(stat.commission + stat.otherDeductions)}</dd></div>
                <div className="flex justify-between py-1.5"><dt className="text-[#8FA096]">Net Settlement</dt><dd className="font-mono tabular-nums text-[#F2F5F3] font-medium">{formatLKR(stat.netSettlement)}</dd></div>
                <div className="flex justify-between py-1.5"><dt className="text-[#8FA096]">Received / Pending</dt><dd className="font-mono tabular-nums text-amber-400">{formatLKR(stat.received)} / {formatLKR(stat.pending)}</dd></div>
              </dl>
            ))}
          </div>
        </Panel>

        {/* Expense Categories */}
        <Panel title="Expense Breakdown" subtitle={`${report.expenseByCategory.length} active category(ies)`}>
          {report.expenseByCategory.length === 0 ? (
            <p className="text-xs text-[#7D8F84] py-4">No expenses recorded in this period.</p>
          ) : (
            <ul className="divide-y divide-[#1A2620] text-xs max-h-72 overflow-y-auto">
              {report.expenseByCategory.map((e) => (
                <li key={`${e.group}-${e.category}`} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[#E6ECE9] truncate">{e.category}</div>
                    <div className="text-[10px] text-[#6E8075] truncate">{e.group}</div>
                  </div>
                  <span className="font-mono tabular-nums text-rose-400 shrink-0">{formatLKR(e.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
