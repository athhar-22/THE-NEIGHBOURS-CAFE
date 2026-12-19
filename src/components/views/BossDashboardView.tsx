import { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download, ExternalLink } from 'lucide-react';
import { useAccounting } from '../../context/AccountingContext';
import {
  computeBankBalances,
  computeDailyMetrics,
  getMonthlyReport,
  getWeeklyReportForDate,
  getYearlyReport,
} from '../../lib/accounting';
import { BANKS, NavSection } from '../../types/accounting';
import { formatDateDisplay, formatLKR, formatLKRShort } from '../../lib/format';
import { exportReportToExcel, exportReportToPDF } from '../../lib/exports';
import { MetricTile, PageHeader, Panel, StatusText, btnSecondary } from '../ui/Primitives';

export function BossDashboardView({ onNavigate }: { onNavigate: (s: NavSection) => void }) {
  const { db, selectedDate, spreadsheet } = useAccounting();

  const daily = useMemo(() => computeDailyMetrics(db, selectedDate), [db, selectedDate]);
  const bankBalances = useMemo(() => computeBankBalances(db), [db]);
  const year = Number(selectedDate.slice(0, 4));
  const monthIdx = Number(selectedDate.slice(5, 7)) - 1;
  const weekly = useMemo(() => getWeeklyReportForDate(db, selectedDate), [db, selectedDate]);
  const monthly = useMemo(() => getMonthlyReport(db, year, monthIdx), [db, year, monthIdx]);
  const yearly = useMemo(() => getYearlyReport(db, year), [db, year]);

  const s = daily.summary;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Boss Executive Overview"
        subtitle={`Read-only monitoring · ${formatDateDisplay(selectedDate)} · Day Status: ${s.dayStatus}`}
        action={
          <>
            <button onClick={() => exportReportToExcel(monthly, 'NeighborsCafe_Monthly')} className={btnSecondary}>
              <Download className="w-4 h-4" /> Monthly Excel
            </button>
            <button onClick={() => exportReportToPDF(monthly, 'NeighborsCafe_Monthly')} className={btnSecondary}>
              <Download className="w-4 h-4" /> Monthly PDF
            </button>
            {spreadsheet.webViewLink && (
              <a
                href={spreadsheet.webViewLink}
                target="_blank"
                rel="noopener noreferrer"
                className={btnSecondary}
              >
                <ExternalLink className="w-4 h-4" /> View Sheet
              </a>
            )}
          </>
        }
      />

      {/* Core Daily Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <MetricTile label="Today's Total Sales" value={formatLKR(s.totalSales)} tone="emerald" subtext={`Net: ${formatLKR(s.netSales)}`} />
        <MetricTile label="Today's Expenses" value={formatLKR(s.totalExpenses)} tone={s.totalExpenses > 0 ? 'rose' : 'neutral'} subtext={`Cash: ${formatLKRShort(s.cashExpenses)}`} />
        <MetricTile label="Other Income" value={formatLKR(s.totalOtherIncome)} subtext="Non-sale receipts" />
        <MetricTile label="Cash Drawer Balance" value={formatLKR(s.closingCash)} subtext={`Diff: ${formatLKR(s.cashDifference)}`} tone={Math.abs(s.cashDifference) < 0.01 ? 'emerald' : s.cashDifference < 0 ? 'rose' : 'amber'} />
        <MetricTile label="Card Sales (Today)" value={formatLKR(s.cardSales)} subtext={`Pending: ${formatLKRShort(s.pendingBankSettlements)}`} />
        <MetricTile label="PickMe Sales (Today)" value={formatLKR(s.pickMeSales)} subtext={`Pending: ${formatLKRShort(s.pendingPickMeSettlements)}`} />
        <MetricTile label="Uber Eats Sales (Today)" value={formatLKR(s.uberEatsSales)} subtext={`Pending: ${formatLKRShort(s.pendingUberEatsSettlements)}`} />
        <MetricTile label="Daily Closing Status" value={s.dayStatus} subtext={s.closedBy ? `By ${s.closedBy}` : 'Not closed yet'} tone={s.dayStatus === 'Closed' ? 'emerald' : 'amber'} />
      </div>

      {/* Period Performance Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {[
          { title: 'Weekly (Mon–Sun)', report: weekly },
          { title: `Monthly (${monthly.label})`, report: monthly },
          { title: `Yearly (${year})`, report: yearly },
        ].map(({ title, report }) => (
          <Panel key={title} title={title} subtitle={`${report.startDate} to ${report.endDate}`}>
            <dl className="divide-y divide-[#1A2620] text-sm">
              <div className="flex justify-between py-2">
                <dt className="text-[#8FA096]">Total Sales</dt>
                <dd className="font-mono tabular-nums font-medium text-emerald-400">{formatLKR(report.totalSales)}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-[#8FA096]">Other Income</dt>
                <dd className="font-mono tabular-nums text-[#E6ECE9]">{formatLKR(report.otherIncome)}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-[#8FA096]">Expenses</dt>
                <dd className="font-mono tabular-nums text-rose-400">{formatLKR(report.totalExpenses)}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-[#8FA096]">Commissions</dt>
                <dd className="font-mono tabular-nums text-amber-400">{formatLKR(report.totalCommissions)}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-[#C6D2CB] font-medium">Operating Profit</dt>
                <dd className="font-mono tabular-nums font-semibold text-[#F2F5F3]">{formatLKR(report.operatingProfit)}</dd>
              </div>
            </dl>
          </Panel>
        ))}
      </div>

      {/* Bank-wise Card Sales & Balances */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Panel title="Bank Balances & Card Sales" subtitle="Calculated from opening balances and recorded bank transactions">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#1F2D26] text-xs text-[#7D8F84]">
                  <th className="py-2 text-left font-medium">Bank</th>
                  <th className="py-2 text-right font-medium">Today Card Sales</th>
                  <th className="py-2 text-right font-medium">Current Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2620]">
                {BANKS.map((bank) => (
                  <tr key={bank} className="hover:bg-[#151E1A]">
                    <td className="py-2.5 text-[#E6ECE9]">{bank}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-[#C6D2CB]">
                      {formatLKR(daily.bankCardSales[bank] ?? 0)}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-emerald-400 font-medium">
                      {formatLKR(bankBalances[bank] ?? 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="Monthly Sales vs Expenses" subtitle={yearly.label}>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={yearly.dailySeries}>
                <CartesianGrid stroke="#1A2620" strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={{ fill: '#7D8F84', fontSize: 11 }} axisLine={{ stroke: '#1F2D26' }} />
                <YAxis tick={{ fill: '#7D8F84', fontSize: 11 }} axisLine={{ stroke: '#1F2D26' }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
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
      </div>

      {/* Recent Closed Days History */}
      <Panel
        title="Recent Daily Closing Log"
        subtitle="Audit-locked end-of-day summaries"
        action={
          <button onClick={() => onNavigate('previous-days')} className="text-xs text-emerald-400 hover:underline cursor-pointer">
            View all days
          </button>
        }
      >
        {db.dailySummaries.length === 0 ? (
          <p className="text-xs text-[#7D8F84] py-4">No days have been closed yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#1F2D26] text-xs text-[#7D8F84]">
                  <th className="py-2 text-left font-medium">Date</th>
                  <th className="py-2 text-right font-medium">Total Sales</th>
                  <th className="py-2 text-right font-medium">Expenses</th>
                  <th className="py-2 text-right font-medium">Closing Cash</th>
                  <th className="py-2 text-right font-medium">Cash Diff</th>
                  <th className="py-2 text-left pl-4 font-medium">Status</th>
                  <th className="py-2 text-left font-medium">Closed By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2620]">
                {[...db.dailySummaries]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .slice(0, 10)
                  .map((ds) => (
                    <tr key={ds.date} className="hover:bg-[#151E1A]">
                      <td className="py-2.5 font-mono text-xs text-[#E6ECE9]">{ds.date}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-emerald-400">{formatLKR(ds.totalSales)}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-rose-400">{formatLKR(ds.totalExpenses)}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-[#E6ECE9]">{formatLKR(ds.closingCash)}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-[#C6D2CB]">{formatLKR(ds.cashDifference)}</td>
                      <td className="py-2.5 pl-4"><StatusText status={ds.dayStatus} /></td>
                      <td className="py-2.5 text-xs text-[#8FA096]">{ds.closedBy || '—'}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
