import React, { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useAccounting } from '../../context/AccountingContext';
import { computeDailyMetrics } from '../../lib/accounting';
import { BANKS, BankName, IncomeCategory } from '../../types/accounting';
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

const INCOME_CATEGORIES: IncomeCategory[] = [
  'Catering Deposit',
  'Event Booking',
  'Equipment Rental',
  'Merchandise',
  'Rebate / Refund',
  'Miscellaneous Income',
  'Other Income',
];

export function IncomeView() {
  const { db, selectedDate, canWrite, isDateClosed, addIncome, reverseRecord } = useAccounting();
  const closed = isDateClosed(selectedDate);

  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string>('Miscellaneous Income');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'Bank Transfer'>('Cash');
  const [bank, setBank] = useState<BankName>('Sampath Bank');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [reverseTarget, setReverseTarget] = useState<{ id: string; label: string } | null>(null);

  const metrics = useMemo(() => computeDailyMetrics(db, selectedDate), [db, selectedDate]);
  const dayIncome = useMemo(
    () => db.income.filter((i) => i.date === selectedDate).sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    [db.income, selectedDate]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) return;
    setSaving(true);
    try {
      const ok = await addIncome({
        date: selectedDate,
        description: description.trim() || category,
        category,
        amount: num,
        paymentMethod,
        bank: paymentMethod === 'Bank Transfer' ? bank : 'Cash',
        reference: reference.trim(),
        notes: notes.trim(),
      });
      if (ok) {
        setDescription('');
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
        title="Other Income"
        subtitle={`${formatDateDisplay(selectedDate)} · Non-sale income tracked separately from ordinary cafe sales`}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MetricTile label="Total Other Income" value={formatLKR(metrics.summary.totalOtherIncome)} tone="emerald" />
        <MetricTile label="Cash Income" value={formatLKR(metrics.summary.otherCashIncome)} subtext="Included in Expected Cash" />
        <MetricTile label="Bank Income" value={formatLKR(metrics.summary.otherBankIncome)} subtext="Updates bank balance directly" />
      </div>

      {canWrite && (
        <Panel title="Record Other Income">
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Income Description" required>
              <input
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Private catering deposit"
                className={inputCls}
                disabled={closed}
              />
            </Field>
            <Field label="Category" required>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className={selectCls} disabled={closed}>
                {INCOME_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Amount (LKR)" required>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className={inputCls}
                disabled={closed}
              />
            </Field>
            <Field label="Payment Method" required>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as 'Cash' | 'Bank Transfer')}
                className={selectCls}
                disabled={closed}
              >
                <option value="Cash">Cash Received</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
            </Field>
            {paymentMethod === 'Bank Transfer' && (
              <Field label="Receiving Bank" required>
                <select value={bank} onChange={(e) => setBank(e.target.value as BankName)} className={selectCls} disabled={closed}>
                  {BANKS.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </Field>
            )}
            <Field label="Reference Number">
              <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Receipt / Ref" className={inputCls} disabled={closed} />
            </Field>
            <div className="md:col-span-3">
              <Field label="Notes">
                <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional notes..." className={textareaCls} disabled={closed} />
              </Field>
            </div>
            <div className="md:col-span-3 flex justify-end">
              <button type="submit" disabled={saving || closed || !amount} className={btnPrimary}>
                {saving ? 'Saving...' : 'Save Income Entry'}
              </button>
            </div>
          </form>
        </Panel>
      )}

      <Panel title={`Income Entries · ${formatDateDisplay(selectedDate)}`} subtitle={`${dayIncome.length} record(s)`}>
        {dayIncome.length === 0 ? (
          <EmptyState title="No other income recorded" description="Multiple non-sale income records can be added for any open day." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#1F2D26] text-xs text-[#7D8F84]">
                  <th className="py-2.5 text-left font-medium">ID</th>
                  <th className="py-2.5 text-left font-medium">Description</th>
                  <th className="py-2.5 text-left font-medium">Category</th>
                  <th className="py-2.5 text-left font-medium">Method / Bank</th>
                  <th className="py-2.5 text-right font-medium">Amount</th>
                  <th className="py-2.5 text-left pl-4 font-medium">Status</th>
                  {canWrite && <th className="py-2.5 text-right font-medium">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2620]">
                {dayIncome.map((r) => (
                  <tr key={r.id} className="hover:bg-[#151E1A]">
                    <td className="py-2.5 font-mono text-[11px] text-[#8FA096] whitespace-nowrap">{r.id}</td>
                    <td className="py-2.5 text-[#E6ECE9]">{r.description}</td>
                    <td className="py-2.5 text-[#C6D2CB]">{r.category}</td>
                    <td className="py-2.5 text-xs text-[#8FA096]">{r.paymentMethod} · {r.bank}</td>
                    <td className={`py-2.5 text-right font-mono tabular-nums font-medium ${r.status === 'Reversed' ? 'line-through text-[#66786E]' : 'text-emerald-400'}`}>
                      {formatLKR(r.amount)}
                    </td>
                    <td className="py-2.5 pl-4"><StatusText status={r.status} /></td>
                    {canWrite && (
                      <td className="py-2.5 text-right">
                        {r.status === 'Active' && (
                          <button onClick={() => setReverseTarget({ id: r.id, label: `${r.description} (${formatLKR(r.amount)})` })} className={btnDanger}>
                            <RotateCcw className="w-3.5 h-3.5" /> Reverse
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <ConfirmModal
        open={!!reverseTarget}
        title="Reverse income record?"
        description={`Mark ${reverseTarget?.label ?? ''} as Reversed? Any linked bank receipt will also be reversed safely.`}
        confirmLabel="Confirm Reversal"
        destructive
        requireReason
        onCancel={() => setReverseTarget(null)}
        onConfirm={async (reason) => {
          if (reverseTarget) {
            await reverseRecord('Income', reverseTarget.id, reason);
            setReverseTarget(null);
          }
        }}
      />
    </div>
  );
}
