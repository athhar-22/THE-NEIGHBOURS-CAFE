import React, { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { RotateCcw } from 'lucide-react';
import { useAccounting } from '../../context/AccountingContext';
import { computeDailyMetrics, getCardSaleSettlementTotals, getMonthlyReport, getWeeklyReportForDate, getYearlyReport } from '../../lib/accounting';
import { BANKS, BankName, SalesChannel } from '../../types/accounting';
import { formatDateDisplay, formatLKR } from '../../lib/format';
import {
  ConfirmModal,
  EmptyState,
  Field,
  MetricTile,
  PageHeader,
  Panel,
  StatusText,
  btnDanger,
  btnPrimary,
  inputCls,
  selectCls,
  textareaCls,
} from '../ui/Primitives';

export function CardSalesView() {
  const { db, selectedDate, canWrite, isDateClosed, addCardSale, reverseRecord } = useAccounting();
  const closed = isDateClosed(selectedDate);

  const [bank, setBank] = useState<BankName>('Sampath Bank');
  const [channel, setChannel] = useState<SalesChannel>('Direct Shop Sales');
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [comparePeriod, setComparePeriod] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('daily');
  const [saving, setSaving] = useState(false);
  const [reverseTarget, setReverseTarget] = useState<{ id: string; label: string } | null>(null);

  const daily = useMemo(() => computeDailyMetrics(db, selectedDate), [db, selectedDate]);
  const year = Number(selectedDate.slice(0, 4));
  const monthIdx = Number(selectedDate.slice(5, 7)) - 1;
  const weekly = useMemo(() => getWeeklyReportForDate(db, selectedDate), [db, selectedDate]);
  const monthly = useMemo(() => getMonthlyReport(db, year, monthIdx), [db, year, monthIdx]);
  const yearly = useMemo(() => getYearlyReport(db, year), [db, year]);

  const activeBankMap =
    comparePeriod === 'daily'
      ? daily.bankCardSales
      : comparePeriod === 'weekly'
      ? weekly.bankCardSales
      : comparePeriod === 'monthly'
      ? monthly.bankCardSales
      : yearly.bankCardSales;

  const chartData = BANKS.map((b) => ({ bank: b.replace(' Bank', ''), amount: activeBankMap[b] ?? 0 }));
  const dayCards = useMemo(
    () => db.cardSales.filter((c) => c.date === selectedDate).sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    [db.cardSales, selectedDate]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) return;
    setSaving(true);
    try {
      const ok = await addCardSale({
        date: selectedDate,
        bank,
        channel,
        amount: num,
        reference: reference.trim(),
        notes: notes.trim(),
      });
      if (ok) {
        setAmount('');
        setReference('');
        setNotes('');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Card Sales"
        subtitle={`${formatDateDisplay(selectedDate)} · Card terminal sales tracked separately from actual bank settlements`}
      />

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <MetricTile label="Total Card Sales" value={formatLKR(daily.summary.cardSales)} tone="emerald" />
        {BANKS.map((b) => (
          <MetricTile key={b} label={b.replace(' Bank', ' Card')} value={formatLKR(daily.bankCardSales[b] ?? 0)} />
        ))}
      </div>

      {canWrite && (
        <Panel
          title="Record Card Terminal Sale"
          subtitle="Automatically included in Total Sales once — never double-counted when settled in Bank Settlements."
        >
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Field label="Bank" required>
              <select value={bank} onChange={(e) => setBank(e.target.value as BankName)} className={selectCls} disabled={closed}>
                {BANKS.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </Field>
            <Field label="Sales Channel" required>
              <select value={channel} onChange={(e) => setChannel(e.target.value as SalesChannel)} className={selectCls} disabled={closed}>
                <option value="Direct Shop Sales">Direct Shop Sales</option>
                <option value="Direct Online Orders">Direct Online Orders</option>
                <option value="Other Sales">Other Sales</option>
              </select>
            </Field>
            <Field label="Card Sales Amount (LKR)" required>
              <input type="number" step="0.01" min="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" className={inputCls} disabled={closed} />
            </Field>
            <Field label="Transaction Reference">
              <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="POS batch / slip no." className={inputCls} disabled={closed} />
            </Field>
            <div className="md:col-span-4">
              <Field label="Notes">
                <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Terminal batch details..." className={textareaCls} disabled={closed} />
              </Field>
            </div>
            <div className="md:col-span-4 flex justify-end">
              <button type="submit" disabled={saving || closed || !amount} className={btnPrimary}>
                {saving ? 'Saving...' : 'Save Card Sale'}
              </button>
            </div>
          </form>
        </Panel>
      )}

      <Panel
        title="Bank-wise Card Sales Comparison"
        subtitle={comparePeriod === 'daily' ? formatDateDisplay(selectedDate) : comparePeriod === 'weekly' ? weekly.label : comparePeriod === 'monthly' ? monthly.label : yearly.label}
        action={
          <div className="flex items-center gap-1 p-1 bg-[#0C120F] border border-[#1F2D26] rounded-lg">
            {(['daily', 'weekly', 'monthly', 'yearly'] as const).map((p) => (
              <button
                key={p}
                onClick={() => setComparePeriod(p)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize cursor-pointer ${
                  comparePeriod === p ? 'bg-emerald-600 text-white' : 'text-[#8FA096] hover:text-white'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        }
      >
        <div className="h-[240px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid stroke="#1A2620" strokeDasharray="3 3" />
              <XAxis dataKey="bank" tick={{ fill: '#7D8F84', fontSize: 11 }} axisLine={{ stroke: '#1F2D26' }} />
              <YAxis tick={{ fill: '#7D8F84', fontSize: 11 }} axisLine={{ stroke: '#1F2D26' }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
              <Tooltip
                contentStyle={{ backgroundColor: '#111815', border: '1px solid #26382F', borderRadius: 8, color: '#F2F5F3', fontSize: 12 }}
                formatter={(v) => formatLKR(Number(v))}
              />
              <Bar dataKey="amount" name="Card Sales" fill="#10B981" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      <Panel title={`Card Sales Ledger · ${formatDateDisplay(selectedDate)}`} subtitle={`${dayCards.length} record(s)`}>
        {dayCards.length === 0 ? (
          <EmptyState title="No card sales logged today" description="Record POS terminal totals per bank above to track pending settlements accurately." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#1F2D26] text-xs text-[#7D8F84]">
                  <th className="py-2.5 text-left font-medium">ID</th>
                  <th className="py-2.5 text-left font-medium">Bank</th>
                  <th className="py-2.5 text-left font-medium">Reference</th>
                  <th className="py-2.5 text-right font-medium">Card Amount</th>
                  <th className="py-2.5 text-right font-medium">Settled</th>
                  <th className="py-2.5 text-right font-medium">Pending</th>
                  <th className="py-2.5 text-left pl-4 font-medium">Settlement</th>
                  {canWrite && <th className="py-2.5 text-right font-medium">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2620]">
                {dayCards.map((c) => {
                  const st = getCardSaleSettlementTotals(db, c.id);
                  return (
                    <tr key={c.id} className="hover:bg-[#151E1A]">
                      <td className="py-2.5 font-mono text-[11px] text-[#8FA096] whitespace-nowrap">{c.id}</td>
                      <td className="py-2.5 text-[#E6ECE9]">{c.bank}</td>
                      <td className="py-2.5 text-xs text-[#8FA096]">{c.reference || '—'}</td>
                      <td className={`py-2.5 text-right font-mono tabular-nums font-medium ${c.status === 'Reversed' ? 'line-through text-[#66786E]' : 'text-emerald-400'}`}>
                        {formatLKR(c.amount)}
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-[#C6D2CB]">{c.status === 'Active' ? formatLKR(st.received) : '—'}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-amber-400">{c.status === 'Active' ? formatLKR(st.pending) : '—'}</td>
                      <td className="py-2.5 pl-4"><StatusText status={c.status === 'Reversed' ? 'Reversed' : st.status} /></td>
                      {canWrite && (
                        <td className="py-2.5 text-right">
                          {c.status === 'Active' && st.received === 0 && (
                            <button onClick={() => setReverseTarget({ id: c.id, label: `${c.bank} (${formatLKR(c.amount)})` })} className={btnDanger}>
                              <RotateCcw className="w-3.5 h-3.5" /> Reverse
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <ConfirmModal
        open={!!reverseTarget}
        title="Reverse card sale?"
        description={`Mark ${reverseTarget?.label ?? ''} as Reversed? Settled batches must have settlements reversed first.`}
        confirmLabel="Confirm Reversal"
        destructive
        requireReason
        onCancel={() => setReverseTarget(null)}
        onConfirm={async (reason) => {
          if (reverseTarget) {
            await reverseRecord('Card Sales', reverseTarget.id, reason);
            setReverseTarget(null);
          }
        }}
      />
    </div>
  );
}
