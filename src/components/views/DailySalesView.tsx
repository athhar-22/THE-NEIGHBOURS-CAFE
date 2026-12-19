import React, { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useAccounting } from '../../context/AccountingContext';
import { computeDailyMetrics } from '../../lib/accounting';
import { BANKS, BankName, PaymentMethod, SalesChannel } from '../../types/accounting';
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

const DIRECT_CHANNELS: SalesChannel[] = [
  'Direct Shop Sales',
  'Direct Online Orders',
  'Other Delivery Platforms',
  'Other Sales',
];

export function DailySalesView() {
  const { db, selectedDate, canWrite, isDateClosed, addDailySale, reverseRecord } = useAccounting();
  const closed = isDateClosed(selectedDate);

  const [channel, setChannel] = useState<SalesChannel>('Direct Shop Sales');
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'Bank Transfer' | 'Other'>('Cash');
  const [bank, setBank] = useState<BankName>('Sampath Bank');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [reverseTarget, setReverseTarget] = useState<{ id: string; label: string } | null>(null);

  const metrics = useMemo(() => computeDailyMetrics(db, selectedDate), [db, selectedDate]);
  const dayRecords = useMemo(
    () =>
      db.dailySales
        .filter((s) => s.date === selectedDate)
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    [db.dailySales, selectedDate]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) return;
    setSaving(true);
    try {
      const ok = await addDailySale({
        date: selectedDate,
        channel,
        paymentMethod: paymentMethod as PaymentMethod,
        description: description.trim() || `${channel} (${paymentMethod})`,
        amount: num,
        bank: paymentMethod === 'Bank Transfer' ? bank : paymentMethod === 'Cash' ? 'Cash' : '',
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
        title="Daily Sales"
        subtitle={`${formatDateDisplay(selectedDate)} · Sales channels & payment methods tracked separately with zero double-counting`}
      />

      {/* Combined single-source-of-truth daily sales snapshot */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <MetricTile label="Total Sales (All)" value={formatLKR(metrics.summary.totalSales)} tone="emerald" />
        <MetricTile label="Cash Sales" value={formatLKR(metrics.summary.cashSales)} />
        <MetricTile label="Card Sales (Linked)" value={formatLKR(metrics.summary.cardSales)} subtext="From Card Sales tab" />
        <MetricTile label="PickMe (Linked)" value={formatLKR(metrics.summary.pickMeSales)} subtext="From PickMe tab" />
        <MetricTile label="Uber Eats (Linked)" value={formatLKR(metrics.summary.uberEatsSales)} subtext="From Uber Eats tab" />
        <MetricTile label="Bank Transfers" value={formatLKR(metrics.summary.directBankTransferSales)} subtext="Separate from card" />
      </div>

      {/* Entry Form */}
      {canWrite && (
        <Panel
          title="Record Cash, Direct Bank Transfer, or Online Sale"
          subtitle="To prevent double-counting, enter Card terminal sales in Card Sales, and delivery app sales in PickMe Sales / Uber Eats Sales."
        >
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Sales Channel" required>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value as SalesChannel)}
                className={selectCls}
                disabled={closed}
              >
                {DIRECT_CHANNELS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </Field>

            <Field label="Payment Method" required>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as 'Cash' | 'Bank Transfer' | 'Other')}
                className={selectCls}
                disabled={closed}
              >
                <option value="Cash">Cash</option>
                <option value="Bank Transfer">Bank Transfer (Direct)</option>
                <option value="Other">Other</option>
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
                placeholder="e.g. 25000"
                className={inputCls}
                disabled={closed}
              />
            </Field>

            {paymentMethod === 'Bank Transfer' && (
              <Field label="Receiving Bank" required>
                <select
                  value={bank}
                  onChange={(e) => setBank(e.target.value as BankName)}
                  className={selectCls}
                  disabled={closed}
                >
                  {BANKS.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </Field>
            )}

            <Field label="Description" required>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={paymentMethod === 'Cash' ? 'Morning/Evening Cash Counter' : 'Direct customer transfer'}
                className={inputCls}
                disabled={closed}
              />
            </Field>

            <Field label="Reference Number">
              <input
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="Receipt / Bank transfer ref"
                className={inputCls}
                disabled={closed}
              />
            </Field>

            <div className="md:col-span-3">
              <Field label="Notes">
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional details..."
                  className={textareaCls}
                  disabled={closed}
                />
              </Field>
            </div>

            <div className="md:col-span-3 flex items-center justify-between gap-3">
              <span className="text-xs text-[#7D8F84]">
                {closed
                  ? 'This day is closed. Reopen it from Previous Days (Admin only) to add entries.'
                  : paymentMethod === 'Bank Transfer'
                  ? 'Automatically records a linked receipt in Bank Transactions without double-counting sales.'
                  : 'Included in today’s Expected Cash calculation.'}
              </span>
              <button type="submit" disabled={saving || closed || !amount} className={btnPrimary}>
                {saving ? 'Saving...' : 'Save Sale Entry'}
              </button>
            </div>
          </form>
        </Panel>
      )}

      {/* Records Table */}
      <Panel title={`Daily Sales Ledger · ${formatDateDisplay(selectedDate)}`} subtitle={`${dayRecords.length} direct entry record(s)`}>
        {dayRecords.length === 0 ? (
          <EmptyState
            title="No direct sales logged for this date"
            description="Add Cash, Direct Bank Transfer, or Online sales above. Card, PickMe, and Uber Eats totals sync automatically from their dedicated tabs."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#1F2D26] text-xs text-[#7D8F84]">
                  <th className="py-2.5 text-left font-medium">ID</th>
                  <th className="py-2.5 text-left font-medium">Channel</th>
                  <th className="py-2.5 text-left font-medium">Payment</th>
                  <th className="py-2.5 text-left font-medium">Description</th>
                  <th className="py-2.5 text-left font-medium">Bank / Ref</th>
                  <th className="py-2.5 text-right font-medium">Amount</th>
                  <th className="py-2.5 text-left pl-4 font-medium">Status</th>
                  {canWrite && <th className="py-2.5 text-right font-medium">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2620]">
                {dayRecords.map((r) => (
                  <tr key={r.id} className="hover:bg-[#151E1A]">
                    <td className="py-2.5 font-mono text-[11px] text-[#8FA096] whitespace-nowrap">{r.id}</td>
                    <td className="py-2.5 text-[#E6ECE9]">{r.channel}</td>
                    <td className="py-2.5 text-[#C6D2CB]">{r.paymentMethod}</td>
                    <td className="py-2.5 text-[#E6ECE9] max-w-[220px] truncate">{r.description}</td>
                    <td className="py-2.5 text-xs text-[#8FA096]">
                      {r.bank || '—'} {r.reference ? `· ${r.reference}` : ''}
                    </td>
                    <td className={`py-2.5 text-right font-mono tabular-nums font-medium ${r.status === 'Reversed' ? 'line-through text-[#66786E]' : 'text-emerald-400'}`}>
                      {formatLKR(r.amount)}
                    </td>
                    <td className="py-2.5 pl-4"><StatusText status={r.status} /></td>
                    {canWrite && (
                      <td className="py-2.5 text-right">
                        {r.status === 'Active' && (
                          <button
                            onClick={() => setReverseTarget({ id: r.id, label: `${r.description} (${formatLKR(r.amount)})` })}
                            className={btnDanger}
                          >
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
        title="Reverse sale entry?"
        description={`This will mark ${reverseTarget?.label ?? ''} as Reversed (audit-safe soft deletion) and log the action in Activity Log. Historical records are never permanently erased.`}
        confirmLabel="Confirm Reversal"
        destructive
        requireReason
        onCancel={() => setReverseTarget(null)}
        onConfirm={async (reason) => {
          if (reverseTarget) {
            await reverseRecord('Daily Sales', reverseTarget.id, reason);
            setReverseTarget(null);
          }
        }}
      />
    </div>
  );
}
