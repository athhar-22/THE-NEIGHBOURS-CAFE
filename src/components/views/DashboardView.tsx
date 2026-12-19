import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Plus } from 'lucide-react';
import { useAccounting } from '../../context/AccountingContext';
import {
  computeDailyMetrics,
  getMonthlyReport,
  getWeeklyReportForDate,
  getYearlyReport,
} from '../../lib/accounting';
import { BANKS, NavSection } from '../../types/accounting';
import { formatDateDisplay, formatLKR, formatLKRShort } from '../../lib/format';
import { MetricTile, PageHeader, Panel, SkeletonRows, btnPrimary, btnSecondary } from '../ui/Primitives';

const CHART_COLORS = ['#10B981', '#059669', '#34D399', '#D97706', '#60A5FA', '#93A49A'];

const tooltipStyle = {
  backgroundColor: '#111815',
  border: '1px solid #26382F',
  borderRadius: '8px',
  color: '#F2F5F3',
  fontSize: '12px',
};

export function DashboardView({ onNavigate }: { onNavigate: (s: NavSection) => void }) {
  const { db, loading, selectedDate, isBoss } = useAccounting();
  const [trendTab, setTrendTab] = useState<'weekly' | 'monthly' | 'annual'>('weekly');

  const todayMetrics = useMemo(() => computeDailyMetrics(db, selectedDate), [db, selectedDate]);
  const year = Number(selectedDate.slice(0, 4));
  const monthIdx = Number(selectedDate.slice(5, 7)) - 1;

  const weeklyReport = useMemo(() => getWeeklyReportForDate(db, selectedDate), [db, selectedDate]);
  const monthlyReport = useMemo(() => getMonthlyReport(db, year, monthIdx), [db, year, monthIdx]);
  const yearlyReport = useMemo(() => getYearlyReport(db, year), [db, year]);

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Dashboard" subtitle="Loading live figures from Google Sheets..." />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-24 rounded-xl bg-[#111815] border border-[#1F2D26] animate-pulse" />
          ))}
        </div>
        <SkeletonRows count={5} />
      </div>
    );
  }

  const s = todayMetrics.summary;
  const activeTrend =
    trendTab === 'weekly'
      ? weeklyReport.dailySeries
      : trendTab === 'monthly'
      ? monthlyReport.dailySeries
      : yearlyReport.dailySeries;

  const todaySalesBars = [
    { name: 'Cash', amount: s.cashSales },
    { name: 'Card', amount: s.cardSales },
    { name: 'PickMe', amount: s.pickMeSales },
    { name: 'Uber Eats', amount: s.uberEatsSales },
    { name: 'Bank Transfer', amount: s.directBankTransferSales },
    { name: 'Other', amount: s.otherSales },
  ];

  const paymentData = [
    { name: 'Cash', value: s.cashSales },
    { name: 'Card', value: s.cardSales },
    { name: 'Bank Transfer', value: s.directBankTransferSales },
    { name: 'PickMe', value: s.pickMeSales },
    { name: 'Uber Eats', value: s.uberEatsSales },
    { name: 'Other', value: s.otherSales },
  ].filter((x) => x.value > 0);

  const channelData = [
    { name: 'Direct Shop', value: todayMetrics.directShopSales },
    { name: 'PickMe', value: s.pickMeSales },
    { name: 'Uber Eats', value: s.uberEatsSales },
    { name: 'Direct Online', value: todayMetrics.directOnlineSales },
    { name: 'Other Delivery', value: todayMetrics.otherDeliverySales },
  ].filter((x) => x.value > 0);

  const bankCardData = BANKS.map((bank) => ({
    bank: bank.replace(' Bank', ''),
    amount: todayMetrics.bankCardSales[bank] ?? 0,
  }));

  const platformCompareData = [
    {
      label: 'Today',
      PickMe: todayMetrics.pickMeGross,
      'Uber Eats': todayMetrics.uberEatsGross,
    },
    {
      label: 'This Week',
      PickMe: weeklyReport.pickMeSummary.gross,
      'Uber Eats': weeklyReport.uberEatsSummary.gross,
    },
    {
      label: 'This Month',
      PickMe: monthlyReport.pickMeSummary.gross,
      'Uber Eats': monthlyReport.uberEatsSummary.gross,
    },
  ];

  const cashDiffTone =
    !todayMetrics.latestCashCount && s.dayStatus !== 'Closed'
      ? 'neutral'
      : Math.abs(s.cashDifference) < 0.01
      ? 'emerald'
      : s.cashDifference < 0
      ? 'rose'
      : 'amber';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Dashboard"
        subtitle={`${formatDateDisplay(selectedDate)} · Live calculations from Google Sheets · Status: ${s.dayStatus}`}
        action={
          !isBoss && (
            <>
              <button onClick={() => onNavigate('daily-sales')} className={btnPrimary}>
                <Plus className="w-4 h-4" /> Record Sale
              </button>
              <button onClick={() => onNavigate('expenses')} className={btnSecondary}>
                Add Expense
              </button>
            </>
          )
        }
      />

      {todayMetrics.openingInfo.source === 'missing' && (
        <div className="rounded-xl bg-amber-950/35 border border-amber-800/60 px-4 py-3 text-xs text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span>
            No closing cash record found for {todayMetrics.openingInfo.previousDate}. Opening cash is currently Rs. 0.00.
            Set an opening cash balance in Cash Counting or Settings instead of guessing.
          </span>
          {!isBoss && (
            <button onClick={() => onNavigate('cash-counting')} className="text-amber-300 font-medium hover:underline whitespace-nowrap cursor-pointer">
              Open Cash Counting
            </button>
          )}
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <MetricTile
          label="Total Sales (Gross)"
          value={formatLKR(s.totalSales)}
          subtext={`Net Sales: ${formatLKR(s.netSales)}`}
          tone="emerald"
        />
        <MetricTile label="Cash Sales" value={formatLKR(s.cashSales)} subtext="Physical drawer sales" />
        <MetricTile label="Card Sales" value={formatLKR(s.cardSales)} subtext="Bank terminals total" />
        <MetricTile label="Direct Bank Transfers" value={formatLKR(s.directBankTransferSales)} subtext="Direct transfer sales" />
        <MetricTile label="PickMe Sales" value={formatLKR(s.pickMeSales)} subtext={`Comm.: ${formatLKRShort(todayMetrics.pickMeCommission)}`} />
        <MetricTile label="Uber Eats Sales" value={formatLKR(s.uberEatsSales)} subtext={`Comm.: ${formatLKRShort(todayMetrics.uberEatsCommission)}`} />
        <MetricTile label="Other Income" value={formatLKR(s.totalOtherIncome)} subtext={`Cash: ${formatLKRShort(s.otherCashIncome)} · Bank: ${formatLKRShort(s.otherBankIncome)}`} />
        <MetricTile label="Expenses" value={formatLKR(s.totalExpenses)} subtext={`Cash: ${formatLKRShort(s.cashExpenses)} · Bank: ${formatLKRShort(s.bankExpenses)}`} tone={s.totalExpenses > 0 ? 'rose' : 'neutral'} />
      </div>

      {/* Cash Drawer & Pending Settlements */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <MetricTile label="Expected Cash" value={formatLKR(s.expectedCash)} subtext={`Opening: ${formatLKRShort(s.openingCash)}`} />
        <MetricTile
          label="Actual Cash Count"
          value={todayMetrics.latestCashCount || s.dayStatus === 'Closed' ? formatLKR(s.actualCash) : 'Not counted'}
          subtext={todayMetrics.latestCashCount ? todayMetrics.latestCashCount.countStatus : 'Save count in Cash Counting'}
        />
        <MetricTile
          label="Cash Difference"
          value={todayMetrics.latestCashCount || s.dayStatus === 'Closed' ? formatLKR(s.cashDifference) : 'Rs. 0.00'}
          tone={cashDiffTone}
          subtext="Actual minus Expected"
        />
        <MetricTile
          label="Pending Card Settlements"
          value={formatLKR(s.pendingBankSettlements)}
          tone={s.pendingBankSettlements > 0 ? 'amber' : 'neutral'}
          subtext="All active unsettled batches"
        />
        <MetricTile
          label="Pending PickMe"
          value={formatLKR(s.pendingPickMeSettlements)}
          tone={s.pendingPickMeSettlements > 0 ? 'amber' : 'neutral'}
          subtext="Net settlement receivable"
        />
        <MetricTile
          label="Pending Uber Eats"
          value={formatLKR(s.pendingUberEatsSettlements)}
          tone={s.pendingUberEatsSettlements > 0 ? 'amber' : 'neutral'}
          subtext="Net settlement receivable"
        />
      </div>

      {/* Sales vs Expenses Trend (Weekly / Monthly / Annual switcher) */}
      <Panel
        title="Sales vs Expenses Trend"
        subtitle={
          trendTab === 'weekly'
            ? weeklyReport.label
            : trendTab === 'monthly'
            ? monthlyReport.label
            : yearlyReport.label
        }
        action={
          <div className="flex items-center gap-1 p-1 bg-[#0C120F] border border-[#1F2D26] rounded-lg">
            {(['weekly', 'monthly', 'annual'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setTrendTab(tab)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  trendTab === tab
                    ? 'bg-emerald-600 text-white'
                    : 'text-[#8FA096] hover:text-[#F2F5F3]'
                }`}
              >
                {tab === 'weekly' ? 'Weekly' : tab === 'monthly' ? 'Monthly' : 'Annual'}
              </button>
            ))}
          </div>
        }
      >
        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={activeTrend} margin={{ top: 8, right: 16, left: 4, bottom: 0 }}>
              <CartesianGrid stroke="#1A2620" strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ fill: '#7D8F84', fontSize: 11 }} axisLine={{ stroke: '#1F2D26' }} />
              <YAxis tick={{ fill: '#7D8F84', fontSize: 11 }} axisLine={{ stroke: '#1F2D26' }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
              <Tooltip contentStyle={tooltipStyle} formatter={(val) => formatLKR(Number(val))} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="sales" name="Sales" stroke="#10B981" strokeWidth={2.5} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="expenses" name="Expenses" stroke="#E11D48" strokeWidth={2} dot={{ r: 2.5 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      {/* Row 2: Today's Sales Bar + Payment Method & Channel Breakdowns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Panel title="Today's Sales Breakdown" subtitle={formatDateDisplay(selectedDate)}>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={todaySalesBars} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#1A2620" strokeDasharray="3 3" />
                <XAxis dataKey="name" tick={{ fill: '#7D8F84', fontSize: 10 }} axisLine={{ stroke: '#1F2D26' }} />
                <YAxis tick={{ fill: '#7D8F84', fontSize: 10 }} axisLine={{ stroke: '#1F2D26' }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                <Tooltip contentStyle={tooltipStyle} formatter={(val) => formatLKR(Number(val))} />
                <Bar dataKey="amount" fill="#10B981" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="Payment Method Share" subtitle="Today's sales by payment method">
          {paymentData.length === 0 ? (
            <div className="h-[240px] flex items-center justify-center text-xs text-[#6E8075]">
              No sales recorded for {formatDateDisplay(selectedDate)}.
            </div>
          ) : (
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={paymentData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={84} paddingAngle={2}>
                    {paymentData.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} formatter={(val) => formatLKR(Number(val))} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>

        <Panel title="Sales Channel Share" subtitle="Channels kept separate from payment methods">
          {channelData.length === 0 ? (
            <div className="h-[240px] flex items-center justify-center text-xs text-[#6E8075]">
              No channel activity recorded for {formatDateDisplay(selectedDate)}.
            </div>
          ) : (
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={channelData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={84} paddingAngle={2}>
                    {channelData.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} formatter={(val) => formatLKR(Number(val))} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
      </div>

      {/* Row 3: Bank-wise Card Sales & PickMe vs Uber Eats */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Panel title="Bank-wise Card Sales (Today)" subtitle="Terminal sales before bank settlement">
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bankCardData} margin={{ top: 6, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#1A2620" strokeDasharray="3 3" />
                <XAxis dataKey="bank" tick={{ fill: '#7D8F84', fontSize: 11 }} axisLine={{ stroke: '#1F2D26' }} />
                <YAxis tick={{ fill: '#7D8F84', fontSize: 11 }} axisLine={{ stroke: '#1F2D26' }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                <Tooltip contentStyle={tooltipStyle} formatter={(val) => formatLKR(Number(val))} />
                <Bar dataKey="amount" name="Card Sales" fill="#059669" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 pt-3 border-t border-[#1A2620] grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            {BANKS.map((bank) => (
              <div key={bank}>
                <div className="text-[#7D8F84] truncate">{bank.replace(' Bank', '')}</div>
                <div className="font-mono tabular-nums text-[#E6ECE9] font-medium mt-0.5">
                  {formatLKRShort(todayMetrics.bankCardSales[bank] ?? 0)}
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="PickMe vs Uber Eats Comparison" subtitle="Gross delivery sales across periods">
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={platformCompareData} margin={{ top: 6, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#1A2620" strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={{ fill: '#7D8F84', fontSize: 11 }} axisLine={{ stroke: '#1F2D26' }} />
                <YAxis tick={{ fill: '#7D8F84', fontSize: 11 }} axisLine={{ stroke: '#1F2D26' }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                <Tooltip contentStyle={tooltipStyle} formatter={(val) => formatLKR(Number(val))} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="PickMe" fill="#10B981" radius={[5, 5, 0, 0]} />
                <Bar dataKey="Uber Eats" fill="#3B82F6" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>
    </div>
  );
}
