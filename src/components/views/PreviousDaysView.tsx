import { useMemo, useState } from 'react';
import { Calendar, Search, Unlock } from 'lucide-react';
import { useAccounting } from '../../context/AccountingContext';
import { computeDailyMetrics } from '../../lib/accounting';
import { NavSection } from '../../types/accounting';
import { formatLKR } from '../../lib/format';
import { ConfirmModal, EmptyState, PageHeader, Panel, StatusText, btnSecondary, inputCls } from '../ui/Primitives';

export function PreviousDaysView({ onNavigate }: { onNavigate: (s: NavSection) => void }) {
  const { db, setSelectedDate, isAdmin, reopenDay } = useAccounting();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Open' | 'Closed'>('ALL');
  const [reopenDate, setReopenDate] = useState<string | null>(null);

  const allDates = useMemo(() => {
    const set = new Set<string>();
    db.dailySales.forEach((r) => set.add(r.date));
    db.income.forEach((r) => set.add(r.date));
    db.expenses.forEach((r) => set.add(r.date));
    db.cardSales.forEach((r) => set.add(r.date));
    db.pickMeSales.forEach((r) => set.add(r.date));
    db.uberEatsSales.forEach((r) => set.add(r.date));
    db.bankTransactions.forEach((r) => set.add(r.date));
    db.cashCounting.forEach((r) => set.add(r.date));
    db.dailySummaries.forEach((r) => set.add(r.date));
    db.dailyNotes.forEach((r) => set.add(r.date));
    return [...set].filter(Boolean).sort((a, b) => b.localeCompare(a));
  }, [db]);

  const rows = useMemo(
    () =>
      allDates
        .map((date) => {
          const metrics = computeDailyMetrics(db, date);
          const notesCount = db.dailyNotes.filter((n) => n.status === 'Active' && n.date === date).length;
          return { date, summary: metrics.summary, notesCount };
        })
        .filter((r) => {
          if (statusFilter !== 'ALL' && r.summary.dayStatus !== statusFilter) return false;
          if (search.trim() && !r.date.includes(search.trim()) && !r.summary.closedBy.toLowerCase().includes(search.trim().toLowerCase())) {
            return false;
          }
          return true;
        }),
    [allDates, db, statusFilter, search]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Previous Days"
        subtitle="Inspect any historical date, jump directly to its Daily Summary, or reopen closed days (Admin only)"
      />

      <Panel>
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#6E8075] absolute left-3 top-3" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by date (YYYY-MM-DD) or closer email..."
              className={`${inputCls} pl-9`}
            />
          </div>
          <div className="flex items-center gap-1 p-1 bg-[#0C120F] border border-[#1F2D26] rounded-lg shrink-0">
            {(['ALL', 'Open', 'Closed'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  statusFilter === s ? 'bg-emerald-600 text-white' : 'text-[#8FA096] hover:text-white'
                }`}
              >
                {s === 'ALL' ? 'All Days' : s}
              </button>
            ))}
          </div>
        </div>

        {rows.length === 0 ? (
          <EmptyState
            title="No historical dates recorded yet"
            description="As soon as you enter sales, expenses, cash counts, or close a day, every date appears here automatically."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#1F2D26] text-[#7D8F84]">
                  <th className="py-2.5 text-left font-medium">Date</th>
                  <th className="py-2.5 text-right font-medium">Total Sales</th>
                  <th className="py-2.5 text-right font-medium">Income</th>
                  <th className="py-2.5 text-right font-medium">Expenses</th>
                  <th className="py-2.5 text-right font-medium">Opening Cash</th>
                  <th className="py-2.5 text-right font-medium">Closing Cash</th>
                  <th className="py-2.5 text-right font-medium">Cash Diff</th>
                  <th className="py-2.5 text-center font-medium">Notes</th>
                  <th className="py-2.5 text-left pl-3 font-medium">Status</th>
                  <th className="py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2620]">
                {rows.map(({ date, summary, notesCount }) => (
                  <tr key={date} className="hover:bg-[#151E1A]">
                    <td className="py-2.5 font-mono text-[#E6ECE9] whitespace-nowrap">{date}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-emerald-400">{formatLKR(summary.totalSales)}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-[#C6D2CB]">{formatLKR(summary.totalOtherIncome)}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-rose-400">{formatLKR(summary.totalExpenses)}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-[#8FA096]">{formatLKR(summary.openingCash)}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-[#F2F5F3] font-medium">{formatLKR(summary.closingCash)}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-[#C6D2CB]">{formatLKR(summary.cashDifference)}</td>
                    <td className="py-2.5 text-center font-mono text-[#8FA096]">{notesCount}</td>
                    <td className="py-2.5 pl-3"><StatusText status={summary.dayStatus} /></td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          onClick={() => {
                            setSelectedDate(date);
                            onNavigate('daily-summary');
                          }}
                          className={btnSecondary}
                        >
                          <Calendar className="w-3.5 h-3.5" /> Inspect
                        </button>
                        {summary.dayStatus === 'Closed' && isAdmin && (
                          <button onClick={() => setReopenDate(date)} className={btnSecondary}>
                            <Unlock className="w-3.5 h-3.5" /> Reopen
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <ConfirmModal
        open={!!reopenDate}
        title={`Reopen ${reopenDate}?`}
        description="Reopening allows authorized edits to this closed day. Your reason will be permanently logged in Activity Log."
        confirmLabel="Reopen Day"
        requireReason
        onCancel={() => setReopenDate(null)}
        onConfirm={async (reason) => {
          if (reopenDate) {
            await reopenDay(reopenDate, reason);
            setReopenDate(null);
          }
        }}
      />
    </div>
  );
}
