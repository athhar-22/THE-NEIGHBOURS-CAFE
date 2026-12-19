import React, { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useAccounting } from '../../context/AccountingContext';
import { computeDailyMetrics, getMonthlyReport, getWeeklyReportForDate, getYearlyReport } from '../../lib/accounting';
import { BANKS, BankName, DEFAULT_EXPENSE_CATEGORIES } from '../../types/accounting';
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

export function ExpensesView() {
  const { db, selectedDate, canWrite, isDateClosed, addExpense, reverseRecord } = useAccounting();
  const closed = isDateClosed(selectedDate);

  const categoryGroups = useMemo(() => {
    const custom = db.config.customExpenseCategories;
    return custom && Object.keys(custom).length > 0 ? custom : DEFAULT_EXPENSE_CATEGORIES;
  }, [db.config.customExpenseCategories]);

  const groupKeys = Object.keys(categoryGroups);
  const [categoryGroup, setCategoryGroup] = useState<string>(groupKeys[0] ?? 'Food and Beverage Expenses');
  const [category, setCategory] = useState<string>(categoryGroups[groupKeys[0]]?.[0] ?? 'Coffee Beans');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | BankName>('Cash');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [reverseTarget, setReverseTarget] = useState<{ id: string; label: string } | null>(null);

  const metrics = useMemo(() => computeDailyMetrics(db, selectedDate), [db, selectedDate]);
  const year = Number(selectedDate.slice(0, 4));
  const monthIdx = Number(selectedDate.slice(5, 7)) - 1;
  const weekly = useMemo(() => getWeeklyReportForDate(db, selectedDate), [db, selectedDate]);
  const monthly = useMemo(() => getMonthlyReport(db, year, monthIdx), [db, year, monthIdx]);
  const yearly = useMemo(() => getYearlyReport(db, year), [db, year]);

  const dayExpenses = useMemo(
    () => db.expenses.filter((e) => e.date === selectedDate).sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    [db.expenses, selectedDate]
  );

  const handleGroupChange = (newGroup: string) => {
    setCategoryGroup(newGroup);
    const items = categoryGroups[newGroup] ?? [];
    if (items.length > 0) setCategory(items[0]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) return;
    setSaving(true);
    try {
      const ok = await addExpense({
        date: selectedDate,
        description: description.trim() || category,
        categoryGroup,
        category,
        amount: num,
        paymentMethod,
        bank: paymentMethod === 'Cash' ? 'Cash' : paymentMethod,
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
        title="Expenses"
        subtitle={`${formatDateDisplay(selectedDate)} · Coffee shop operating expenses (internal bank transfers excluded)`}
      />

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <MetricTile label="Daily Expenses" value={formatLKR(metrics.summary.totalExpenses)} tone="rose" />
        <MetricTile label="Cash Expenses" value={formatLKR(metrics.summary.cashExpenses)} subtext="Deducts from Expected Cash" />
        <MetricTile label="Bank Expenses" value={formatLKR(metrics.summary.bankExpenses)} subtext="Deducts from Bank Balance" />
        <MetricTile label="Weekly Expenses" value={formatLKR(weekly.totalExpenses)} subtext="Mon–Sun" />
        <MetricTile label="Monthly Expenses" value={formatLKR(monthly.totalExpenses)} subtext={monthly.label} />
        <MetricTile label="Yearly Expenses" value={formatLKR(yearly.totalExpenses)} subtext={String(year)} />
      </div>

      {canWrite && (
        <Panel title="Record Expense" subtitle="Admins can add custom expense categories in Settings.">
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Category Group" required>
              <select value={categoryGroup} onChange={(e) => handleGroupChange(e.target.value)} className={selectCls} disabled={closed}>
                {groupKeys.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </Field>

            <Field label="Category" required>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className={selectCls} disabled={closed}>
                {(categoryGroups[categoryGroup] ?? []).map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>

            <Field label="Amount (LKR)" required>
              <input type="number" step="0.01" min="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" className={inputCls} disabled={closed} />
            </Field>

            <Field label="Payment Method" required>
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as 'Cash' | BankName)} className={selectCls} disabled={closed}>
                <option value="Cash">Cash</option>
                {BANKS.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </Field>

            <Field label="Description" required>
              <input required value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. 5kg Arabica beans" className={inputCls} disabled={closed} />
            </Field>

            <Field label="Reference Number">
              <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Invoice / Bill no." className={inputCls} disabled={closed} />
            </Field>

            <div className="md:col-span-3">
              <Field label="Notes">
                <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Supplier or payment notes..." className={textareaCls} disabled={closed} />
              </Field>
            </div>

            <div className="md:col-span-3 flex justify-end">
              <button type="submit" disabled={saving || closed || !amount} className={btnPrimary}>
                {saving ? 'Saving...' : 'Save Expense'}
              </button>
            </div>
          </form>
        </Panel>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Panel title="Category-wise Breakdown (Today)" className="lg:col-span-1">
          {metrics.expensesByCategory.length === 0 ? (
            <p className="text-xs text-[#7D8F84] py-4">No expenses for {formatDateDisplay(selectedDate)}.</p>
          ) : (
            <ul className="divide-y divide-[#1A2620] text-sm">
              {metrics.expensesByCategory.map((item) => (
                <li key={`${item.group}-${item.category}`} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[#E6ECE9] truncate">{item.category}</div>
                    <div className="text-[11px] text-[#6E8075] truncate">{item.group}</div>
                  </div>
                  <span className="font-mono tabular-nums text-rose-400 shrink-0">{formatLKR(item.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title={`Expense Ledger · ${formatDateDisplay(selectedDate)}`} subtitle={`${dayExpenses.length} record(s)`} className="lg:col-span-2">
          {dayExpenses.length === 0 ? (
            <EmptyState title="No expenses recorded today" description="Select a coffee shop category and payment method above to record your first expense." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#1F2D26] text-xs text-[#7D8F84]">
                    <th className="py-2.5 text-left font-medium">Category</th>
                    <th className="py-2.5 text-left font-medium">Description</th>
                    <th className="py-2.5 text-left font-medium">Method</th>
                    <th className="py-2.5 text-right font-medium">Amount</th>
                    <th className="py-2.5 text-left pl-4 font-medium">Status</th>
                    {canWrite && <th className="py-2.5 text-right font-medium">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A2620]">
                  {dayExpenses.map((r) => (
                    <tr key={r.id} className="hover:bg-[#151E1A]">
                      <td className="py-2.5 text-[#E6ECE9]">{r.category}</td>
                      <td className="py-2.5 text-[#C6D2CB] max-w-[180px] truncate">{r.description}</td>
                      <td className="py-2.5 text-xs text-[#8FA096]">{r.paymentMethod}</td>
                      <td className={`py-2.5 text-right font-mono tabular-nums font-medium ${r.status === 'Reversed' ? 'line-through text-[#66786E]' : 'text-rose-400'}`}>
                        {formatLKR(r.amount)}
                      </td>
                      <td className="py-2.5 pl-4"><StatusText status={r.status} /></td>
                      {canWrite && (
                        <td className="py-2.5 text-right">
                          {r.status === 'Active' && (
                            <button onClick={() => setReverseTarget({ id: r.id, label: `${r.category}: ${r.description} (${formatLKR(r.amount)})` })} className={btnDanger}>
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
      </div>

      <ConfirmModal
        open={!!reverseTarget}
        title="Reverse expense entry?"
        description={`Mark ${reverseTarget?.label ?? ''} as Reversed? If paid via bank, the linked bank withdrawal will also be reversed safely.`}
        confirmLabel="Confirm Reversal"
        destructive
        requireReason
        onCancel={() => setReverseTarget(null)}
        onConfirm={async (reason) => {
          if (reverseTarget) {
            await reverseRecord('Expenses', reverseTarget.id, reason);
            setReverseTarget(null);
          }
        }}
      />
    </div>
  );
}
