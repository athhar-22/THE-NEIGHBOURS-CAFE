import React, { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useAccounting } from '../../context/AccountingContext';
import { computeOutstandingSettlements, getCardSaleSettlementTotals } from '../../lib/accounting';
import { BANKS, BankName } from '../../types/accounting';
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
} from '../ui/Primitives';

export function BankSettlementsView() {
  const { db, selectedDate, canWrite, addBankSettlement, reverseRecord } = useAccounting();

  const [selectedCardId, setSelectedCardId] = useState('');
  const [settlementAmount, setSettlementAmount] = useState('');
  const [settlementDate, setSettlementDate] = useState(selectedDate);
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [reverseTarget, setReverseTarget] = useState<{ id: string; label: string } | null>(null);

  const outstanding = useMemo(() => computeOutstandingSettlements(db), [db]);

  const cardBatches = useMemo(
    () =>
      db.cardSales
        .filter((c) => c.status === 'Active')
        .map((c) => ({ card: c, totals: getCardSaleSettlementTotals(db, c.id) }))
        .sort((a, b) => a.card.date.localeCompare(b.card.date)),
    [db]
  );

  const pendingBatches = cardBatches.filter((x) => x.totals.pending > 0.01);
  const pickedBatch = pendingBatches.find((x) => x.card.id === selectedCardId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickedBatch) return;
    setSaving(true);
    try {
      const ok = await addBankSettlement({
        bank: pickedBatch.card.bank,
        relatedCardSaleId: pickedBatch.card.id,
        settlementDate,
        actualSettlementAmount: Number(settlementAmount) || 0,
        reference: reference.trim(),
        notes: notes.trim(),
      });
      if (ok) {
        setSelectedCardId('');
        setSettlementAmount('');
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
        title="Bank Settlements"
        subtitle="Reconcile card sales with actual bank payouts · Supports multiple partial settlements · Never counts as new sales"
      />

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <MetricTile
          label="Total Pending"
          value={formatLKR(outstanding.pendingBankSettlements)}
          tone={outstanding.pendingBankSettlements > 0 ? 'amber' : 'emerald'}
        />
        {BANKS.map((b: BankName) => (
          <MetricTile
            key={b}
            label={`${b.replace(' Bank', '')} Pending`}
            value={formatLKR(outstanding.pendingBankByBank[b] ?? 0)}
          />
        ))}
      </div>

      {canWrite && (
        <Panel title="Record Bank Card Settlement" subtitle="Select an unsettled or partially settled card batch below.">
          {pendingBatches.length === 0 ? (
            <p className="text-xs text-[#7D8F84] py-2">All active card sales are fully settled — nothing pending.</p>
          ) : (
            <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
              <div className="md:col-span-2">
                <Field label="Unsettled Card Sale Batch" required>
                  <select
                    required
                    value={selectedCardId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setSelectedCardId(id);
                      const found = pendingBatches.find((x) => x.card.id === id);
                      if (found) setSettlementAmount(String(found.totals.pending));
                    }}
                    className={selectCls}
                  >
                    <option value="">Choose card batch...</option>
                    {pendingBatches.map(({ card, totals }) => (
                      <option key={card.id} value={card.id}>
                        {card.date} · {card.bank} · Pending {formatLKR(totals.pending)} (of {formatLKR(card.amount)})
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field label="Settlement Date" required>
                <input type="date" required value={settlementDate} onChange={(e) => setSettlementDate(e.target.value)} className={inputCls} />
              </Field>
              <Field label="Settlement Amount (LKR)" required>
                <input type="number" step="0.01" min="0.01" required value={settlementAmount} onChange={(e) => setSettlementAmount(e.target.value)} className={inputCls} />
              </Field>
              <Field label="Reference Number">
                <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Bank credit ref" className={inputCls} />
              </Field>
              <div className="md:col-span-2">
                <Field label="Notes">
                  <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Partial payout / fee difference note" className={inputCls} />
                </Field>
              </div>
              <button type="submit" disabled={saving || !pickedBatch} className={btnPrimary}>
                {saving ? 'Saving...' : 'Confirm Settlement'}
              </button>
            </form>
          )}
        </Panel>
      )}

      {/* Outstanding Batches */}
      <Panel title="Card Sales Settlement Tracker" subtitle={`${cardBatches.length} active card sale batch(es)`}>
        {cardBatches.length === 0 ? (
          <EmptyState title="No card sales recorded yet" description="Once Card Sales are entered, track Pending, Partially Settled, and Settled status here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#1F2D26] text-[#7D8F84]">
                  <th className="py-2.5 text-left font-medium">Card Sale Date</th>
                  <th className="py-2.5 text-left font-medium">Bank</th>
                  <th className="py-2.5 text-left font-medium">Batch ID</th>
                  <th className="py-2.5 text-right font-medium">Card Amount</th>
                  <th className="py-2.5 text-right font-medium">Settled</th>
                  <th className="py-2.5 text-right font-medium">Pending</th>
                  <th className="py-2.5 text-left pl-4 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2620]">
                {cardBatches.map(({ card, totals }) => (
                  <tr key={card.id} className="hover:bg-[#151E1A]">
                    <td className="py-2.5 font-mono text-[#E6ECE9]">{card.date}</td>
                    <td className="py-2.5 text-[#E6ECE9]">{card.bank}</td>
                    <td className="py-2.5 font-mono text-[11px] text-[#8FA096]">{card.id}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-[#E6ECE9]">{formatLKR(card.amount)}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-emerald-400">{formatLKR(totals.received)}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-amber-400">{formatLKR(totals.pending)}</td>
                    <td className="py-2.5 pl-4"><StatusText status={totals.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {/* Settlement History */}
      <Panel title="Recorded Settlement History" subtitle={`${db.bankSettlements.length} payout(s)`}>
        {db.bankSettlements.length === 0 ? (
          <p className="text-xs text-[#7D8F84] py-2">No settlements recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#1F2D26] text-[#7D8F84]">
                  <th className="py-2 text-left font-medium">Settlement Date</th>
                  <th className="py-2 text-left font-medium">Card Sale Date</th>
                  <th className="py-2 text-left font-medium">Bank</th>
                  <th className="py-2 text-left font-medium">Reference</th>
                  <th className="py-2 text-right font-medium">Settled</th>
                  <th className="py-2 text-right font-medium">Remaining</th>
                  <th className="py-2 text-left pl-3 font-medium">Status</th>
                  {canWrite && <th className="py-2 text-right font-medium">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2620]">
                {[...db.bankSettlements]
                  .sort((a, b) => b.settlementDate.localeCompare(a.settlementDate))
                  .map((bs) => (
                    <tr key={bs.id} className="hover:bg-[#151E1A]">
                      <td className="py-2 font-mono text-[#E6ECE9]">{bs.settlementDate}</td>
                      <td className="py-2 font-mono text-[#8FA096]">{bs.relatedCardSaleDate}</td>
                      <td className="py-2 text-[#C6D2CB]">{bs.bank}</td>
                      <td className="py-2 text-[#8FA096]">{bs.reference || '—'}</td>
                      <td className={`py-2 text-right font-mono tabular-nums ${bs.status === 'Reversed' ? 'line-through text-[#66786E]' : 'text-emerald-400'}`}>
                        {formatLKR(bs.actualSettlementAmount)}
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums text-amber-400">{formatLKR(bs.pendingAmount)}</td>
                      <td className="py-2 pl-3"><StatusText status={bs.status === 'Reversed' ? 'Reversed' : bs.settlementStatus} /></td>
                      {canWrite && (
                        <td className="py-2 text-right">
                          {bs.status === 'Active' && (
                            <button onClick={() => setReverseTarget({ id: bs.id, label: `${bs.bank} Settlement (${formatLKR(bs.actualSettlementAmount)})` })} className={btnDanger}>
                              <RotateCcw className="w-3 h-3" /> Reverse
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
        title="Reverse bank settlement?"
        description={`Mark ${reverseTarget?.label ?? ''} as Reversed? The linked Bank Transaction receipt will also be reversed safely.`}
        confirmLabel="Confirm Reversal"
        destructive
        requireReason
        onCancel={() => setReverseTarget(null)}
        onConfirm={async (reason) => {
          if (reverseTarget) {
            await reverseRecord('Bank Settlements', reverseTarget.id, reason);
            setReverseTarget(null);
          }
        }}
      />
    </div>
  );
}
