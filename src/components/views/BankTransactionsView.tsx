import React, { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useAccounting } from '../../context/AccountingContext';
import { computeBankBalances } from '../../lib/accounting';
import { BANKS, BankName, BankTransactionType } from '../../types/accounting';
import { formatLKR } from '../../lib/format';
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

const TX_TYPES: BankTransactionType[] = [
  'Direct Bank Transfer Received',
  'Card Settlement Received',
  'PickMe Settlement Received',
  'Uber Eats Settlement Received',
  'Bank Deposit',
  'Bank Withdrawal',
  'Bank Charges',
  'Internal Bank Transfer Out',
  'Internal Bank Transfer In',
  'Other Bank Transactions',
];

export function BankTransactionsView() {
  const { db, selectedDate, canWrite, isDateClosed, addBankTransaction, reverseRecord } = useAccounting();
  const closed = isDateClosed(selectedDate);

  const [bank, setBank] = useState<BankName>('Sampath Bank');
  const [transactionType, setTransactionType] = useState<BankTransactionType>('Bank Deposit');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [relatedId, setRelatedId] = useState('');
  const [notes, setNotes] = useState('');
  const [bankFilter, setBankFilter] = useState<string>('ALL');
  const [saving, setSaving] = useState(false);
  const [reverseTarget, setReverseTarget] = useState<{ id: string; label: string } | null>(null);

  const balances = useMemo(() => computeBankBalances(db), [db]);
  const totalBalance = useMemo(() => BANKS.reduce((acc, b) => acc + (balances[b] ?? 0), 0), [balances]);

  const filtered = useMemo(
    () =>
      db.bankTransactions
        .filter((t) => bankFilter === 'ALL' || t.bank === bankFilter)
        .sort((a, b) => b.date.localeCompare(a.date) || b.timestamp.localeCompare(a.timestamp)),
    [db.bankTransactions, bankFilter]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) return;
    setSaving(true);
    try {
      const ok = await addBankTransaction({
        date: selectedDate,
        bank,
        transactionType,
        description: description.trim() || transactionType,
        amount: num,
        reference: reference.trim(),
        relatedTransactionId: relatedId.trim(),
        notes: notes.trim(),
      });
      if (ok) {
        setDescription('');
        setAmount('');
        setReference('');
        setRelatedId('');
        setNotes('');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bank Transactions"
        subtitle="Calculated strictly from bank opening balances and recorded bank transactions · Card sales remain separate until settled"
      />

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <MetricTile label="Total Bank Balance" value={formatLKR(totalBalance)} tone="emerald" />
        {BANKS.map((b) => (
          <MetricTile
            key={b}
            label={b}
            value={formatLKR(balances[b] ?? 0)}
            subtext={`Opening: ${formatLKR(db.config.bankOpeningBalances[b] ?? 0)}`}
          />
        ))}
      </div>

      {canWrite && (
        <Panel
          title="Record Bank Transaction"
          subtitle="Bank Deposit automatically reduces today's Expected Cash without counting as an expense. Internal transfers do not affect operating expenses."
        >
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Bank" required>
              <select value={bank} onChange={(e) => setBank(e.target.value as BankName)} className={selectCls} disabled={closed}>
                {BANKS.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </Field>
            <Field label="Transaction Type" required>
              <select value={transactionType} onChange={(e) => setTransactionType(e.target.value as BankTransactionType)} className={selectCls} disabled={closed}>
                {TX_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </Field>
            <Field label="Amount (LKR)" required>
              <input type="number" step="0.01" min="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" className={inputCls} disabled={closed} />
            </Field>
            <Field label="Description" required>
              <input required value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Cash deposit to Sampath" className={inputCls} disabled={closed} />
            </Field>
            <Field label="Reference Number">
              <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Deposit slip / ref" className={inputCls} disabled={closed} />
            </Field>
            <Field label="Related Transaction ID" hint="Optional">
              <input value={relatedId} onChange={(e) => setRelatedId(e.target.value)} placeholder="TXN ID link" className={inputCls} disabled={closed} />
            </Field>
            <div className="md:col-span-3">
              <Field label="Notes">
                <textarea rows={1} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional details..." className={textareaCls} disabled={closed} />
              </Field>
            </div>
            <div className="md:col-span-3 flex justify-end">
              <button type="submit" disabled={saving || closed || !amount} className={btnPrimary}>
                {saving ? 'Saving...' : 'Save Bank Transaction'}
              </button>
            </div>
          </form>
        </Panel>
      )}

      <Panel
        title="Bank Ledger"
        subtitle={`${filtered.length} record(s)`}
        action={
          <select value={bankFilter} onChange={(e) => setBankFilter(e.target.value)} className="h-9 rounded-lg bg-[#0C120F] border border-[#1F2D26] px-2.5 text-xs text-[#E6ECE9]">
            <option value="ALL">All Banks</option>
            {BANKS.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        }
      >
        {filtered.length === 0 ? (
          <EmptyState title="No bank transactions yet" description="Settlements, direct transfers, and cash deposits will appear here automatically." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#1F2D26] text-[#7D8F84]">
                  <th className="py-2.5 text-left font-medium">Date</th>
                  <th className="py-2.5 text-left font-medium">Bank</th>
                  <th className="py-2.5 text-left font-medium">Type</th>
                  <th className="py-2.5 text-left font-medium">Description</th>
                  <th className="py-2.5 text-left font-medium">Ref / Link</th>
                  <th className="py-2.5 text-right font-medium">Amount</th>
                  <th className="py-2.5 text-left pl-3 font-medium">Status</th>
                  {canWrite && <th className="py-2.5 text-right font-medium">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2620]">
                {filtered.map((t) => {
                  const isOut =
                    t.transactionType === 'Bank Withdrawal' ||
                    t.transactionType === 'Bank Charges' ||
                    t.transactionType === 'Internal Bank Transfer Out';
                  return (
                    <tr key={t.id} className="hover:bg-[#151E1A]">
                      <td className="py-2.5 font-mono text-[#E6ECE9] whitespace-nowrap">{t.date}</td>
                      <td className="py-2.5 text-[#E6ECE9] whitespace-nowrap">{t.bank}</td>
                      <td className="py-2.5 text-[#C6D2CB]">{t.transactionType}</td>
                      <td className="py-2.5 text-[#C6D2CB] max-w-[200px] truncate">{t.description}</td>
                      <td className="py-2.5 text-[#7D8F84] font-mono text-[11px]">
                        {t.reference || t.relatedTransactionId || '—'}
                      </td>
                      <td className={`py-2.5 text-right font-mono tabular-nums font-medium ${t.status === 'Reversed' ? 'line-through text-[#66786E]' : isOut ? 'text-rose-400' : 'text-emerald-400'}`}>
                        {isOut ? '-' : '+'}{formatLKR(t.amount)}
                      </td>
                      <td className="py-2.5 pl-3"><StatusText status={t.status} /></td>
                      {canWrite && (
                        <td className="py-2.5 text-right">
                          {t.status === 'Active' && (
                            <button onClick={() => setReverseTarget({ id: t.id, label: `${t.bank} ${t.transactionType} (${formatLKR(t.amount)})` })} className={btnDanger}>
                              <RotateCcw className="w-3 h-3" /> Reverse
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
        title="Reverse bank transaction?"
        description={`Mark ${reverseTarget?.label ?? ''} as Reversed?`}
        confirmLabel="Confirm Reversal"
        destructive
        requireReason
        onCancel={() => setReverseTarget(null)}
        onConfirm={async (reason) => {
          if (reverseTarget) {
            await reverseRecord('Bank Transactions', reverseTarget.id, reason);
            setReverseTarget(null);
          }
        }}
      />
    </div>
  );
}
