import { useMemo, useState } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { useAccounting } from '../../context/AccountingContext';
import { computeDailyMetrics } from '../../lib/accounting';
import { LKR_DENOMINATIONS } from '../../types/accounting';
import { formatDateDisplay, formatLKR, round2 } from '../../lib/format';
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
  btnSecondary,
  inputCls,
  textareaCls,
} from '../ui/Primitives';

export function CashCountingView() {
  const {
    db,
    selectedDate,
    canWrite,
    isDateClosed,
    saveCashCount,
    adjustOpeningCash,
    reverseRecord,
  } = useAccounting();
  const closed = isDateClosed(selectedDate);

  const [quantities, setQuantities] = useState<Record<string, number>>(() =>
    Object.fromEntries(LKR_DENOMINATIONS.map((d) => [String(d), 0]))
  );
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Manual opening cash adjustment state
  const [adjOpen, setAdjOpen] = useState(false);
  const [adjAmount, setAdjAmount] = useState('');
  const [adjReason, setAdjReason] = useState('');

  const [reverseTarget, setReverseTarget] = useState<{ id: string; label: string } | null>(null);

  const metrics = useMemo(() => computeDailyMetrics(db, selectedDate), [db, selectedDate]);
  const s = metrics.summary;
  const openInfo = metrics.openingInfo;

  const totalNotesAndCoins = useMemo(
    () => LKR_DENOMINATIONS.reduce((acc, d) => acc + (Math.max(0, Math.round(quantities[String(d)] || 0))), 0),
    [quantities]
  );

  const physicalTotal = useMemo(
    () =>
      round2(
        LKR_DENOMINATIONS.reduce(
          (acc, d) => acc + d * Math.max(0, Math.round(quantities[String(d)] || 0)),
          0
        )
      ),
    [quantities]
  );

  const difference = round2(physicalTotal - s.expectedCash);
  const status =
    Math.abs(difference) < 0.01 ? 'Balanced' : difference < 0 ? 'Shortage' : 'Excess';

  const handleSaveCount = async () => {
    setSaving(true);
    try {
      const ok = await saveCashCount({
        date: selectedDate,
        denominations: quantities,
        notes: notes.trim(),
      });
      if (ok) {
        setNotes('');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleUseYesterdayClosing = async () => {
    if (openInfo.previousClosingAmount === null) return;
    await adjustOpeningCash(
      selectedDate,
      openInfo.previousClosingAmount,
      `Applied yesterday's (${openInfo.previousDate}) closing balance`
    );
  };

  const handleSaveAdjustment = async () => {
    const num = Number(adjAmount);
    if (!Number.isFinite(num) || num < 0 || !adjReason.trim()) return;
    const ok = await adjustOpeningCash(selectedDate, num, adjReason.trim());
    if (ok) {
      setAdjOpen(false);
      setAdjAmount('');
      setAdjReason('');
    }
  };

  const history = useMemo(
    () => [...db.cashCounting].sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    [db.cashCounting]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cash Counting & Drawer Management"
        subtitle={`${formatDateDisplay(selectedDate)} · Sri Lankan LKR denominations · Physical cash only`}
        action={
          canWrite && !closed && (
            <>
              <button
                onClick={handleUseYesterdayClosing}
                disabled={!openInfo.previousClosingAvailable}
                className={btnSecondary}
                title={
                  openInfo.previousClosingAvailable
                    ? `Carry forward ${formatLKR(openInfo.previousClosingAmount ?? 0)} from ${openInfo.previousDate}`
                    : `No closing balance found for ${openInfo.previousDate}`
                }
              >
                USE YESTERDAY'S CLOSING
              </button>
              <button onClick={() => { setAdjAmount(String(openInfo.amount)); setAdjOpen(true); }} className={btnSecondary}>
                Adjust Opening Cash
              </button>
            </>
          )
        }
      />

      {openInfo.source === 'missing' && (
        <div className="rounded-xl bg-amber-950/40 border border-amber-800/60 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            Previous day ({openInfo.previousDate}) closing balance is unavailable. Rather than inventing an opening balance,
            please click <strong>Adjust Opening Cash</strong> to set the verified drawer float with an audit reason.
          </div>
        </div>
      )}

      {/* Formula Breakdown Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <MetricTile
          label="Opening Cash"
          value={formatLKR(s.openingCash)}
          subtext={
            openInfo.source === 'previous-closing'
              ? `From ${openInfo.previousDate}`
              : openInfo.source === 'manual'
              ? 'Manual adjustment'
              : openInfo.source === 'initial'
              ? 'Initial setup'
              : 'Not set'
          }
        />
        <MetricTile label="+ Cash Sales" value={formatLKR(s.cashSales)} tone="emerald" />
        <MetricTile label="+ Cash Income" value={formatLKR(s.otherCashIncome)} />
        <MetricTile label="− Cash Expenses" value={formatLKR(s.cashExpenses)} tone={s.cashExpenses > 0 ? 'rose' : 'neutral'} />
        <MetricTile label="− Cash Deposits" value={formatLKR(s.cashDeposits)} subtext="Bank Deposits" />
        <MetricTile label="Expected Cash" value={formatLKR(s.expectedCash)} tone="emerald" subtext="In physical drawer" />
      </div>

      {/* Live Counter Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Panel
          title="Sri Lankan Denomination Calculator"
          subtitle="Enter quantity of notes and coins counted"
          className="lg:col-span-2"
          action={
            <button
              onClick={() => setQuantities(Object.fromEntries(LKR_DENOMINATIONS.map((d) => [String(d), 0])))}
              className="text-xs text-[#8FA096] hover:text-white cursor-pointer"
            >
              Clear counts
            </button>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#1F2D26] text-xs text-[#7D8F84]">
                  <th className="py-2 text-left font-medium">Denomination</th>
                  <th className="py-2 text-center font-medium w-36">Quantity</th>
                  <th className="py-2 text-right font-medium">Total Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2620]">
                {LKR_DENOMINATIONS.map((d) => {
                  const qty = Math.max(0, Math.round(quantities[String(d)] || 0));
                  const rowTotal = d * qty;
                  return (
                    <tr key={d} className="hover:bg-[#151E1A]">
                      <td className="py-2 font-mono font-medium text-[#E6ECE9]">
                        Rs. {d.toLocaleString()}
                      </td>
                      <td className="py-2">
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={quantities[String(d)] || ''}
                          onChange={(e) =>
                            setQuantities((prev) => ({
                              ...prev,
                              [String(d)]: Math.max(0, parseInt(e.target.value || '0', 10) || 0),
                            }))
                          }
                          placeholder="0"
                          disabled={!canWrite || closed}
                          className="w-full h-9 text-center font-mono tabular-nums rounded-lg bg-[#0C120F] border border-[#1F2D26] text-sm text-[#F2F5F3] focus:border-emerald-500 focus:outline-none disabled:opacity-50"
                        />
                      </td>
                      <td className={`py-2 text-right font-mono tabular-nums ${rowTotal > 0 ? 'text-emerald-400 font-medium' : 'text-[#6E8075]'}`}>
                        {formatLKR(rowTotal)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="Count Reconciliation" subtitle="Compare physical drawer against expected cash">
          <div className="space-y-4">
            <dl className="divide-y divide-[#1A2620] text-sm">
              <div className="flex justify-between py-2.5">
                <dt className="text-[#8FA096]">Total Notes &amp; Coins</dt>
                <dd className="font-mono tabular-nums text-[#E6ECE9]">{totalNotesAndCoins}</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#8FA096]">Physical Cash Count</dt>
                <dd className="font-mono tabular-nums font-semibold text-[#F2F5F3]">{formatLKR(physicalTotal)}</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#8FA096]">Expected Cash</dt>
                <dd className="font-mono tabular-nums text-emerald-400 font-medium">{formatLKR(s.expectedCash)}</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#8FA096]">Cash Difference</dt>
                <dd className={`font-mono tabular-nums font-semibold ${status === 'Balanced' ? 'text-emerald-400' : status === 'Shortage' ? 'text-rose-400' : 'text-amber-400'}`}>
                  {formatLKR(difference)}
                </dd>
              </div>
              <div className="flex justify-between py-2.5 items-center">
                <dt className="text-[#8FA096]">Status</dt>
                <dd><StatusText status={status} /></dd>
              </div>
            </dl>

            <Field label="Notes">
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Explain any shortage/excess..."
                className={textareaCls}
                disabled={!canWrite || closed}
              />
            </Field>

            {canWrite && (
              <button
                onClick={handleSaveCount}
                disabled={saving || closed}
                className={`${btnPrimary} w-full`}
              >
                {saving ? 'Saving...' : 'Save Cash Count'}
              </button>
            )}
          </div>
        </Panel>
      </div>

      {/* Historical Cash Counts */}
      <Panel title="Cash Count History" subtitle={`${history.length} saved count(s)`}>
        {history.length === 0 ? (
          <EmptyState title="No cash counts saved yet" description="Save your daily denomination count above to keep a timestamped audit trail." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#1F2D26] text-[#7D8F84]">
                  <th className="py-2.5 text-left font-medium">Date</th>
                  <th className="py-2.5 text-left font-medium">Timestamp</th>
                  <th className="py-2.5 text-right font-medium">Notes/Coins</th>
                  <th className="py-2.5 text-right font-medium">Expected</th>
                  <th className="py-2.5 text-right font-medium">Physical</th>
                  <th className="py-2.5 text-right font-medium">Difference</th>
                  <th className="py-2.5 text-left pl-3 font-medium">Result</th>
                  <th className="py-2.5 text-left font-medium">By</th>
                  {canWrite && <th className="py-2.5 text-right font-medium">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2620]">
                {history.map((c) => (
                  <tr key={c.id} className="hover:bg-[#151E1A]">
                    <td className="py-2.5 font-mono text-[#E6ECE9]">{c.date}</td>
                    <td className="py-2.5 font-mono text-[11px] text-[#7D8F84] whitespace-nowrap">{c.timestamp}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-[#C6D2CB]">{c.totalNotesAndCoins}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-[#C6D2CB]">{formatLKR(c.expectedCash)}</td>
                    <td className={`py-2.5 text-right font-mono tabular-nums font-medium ${c.status === 'Reversed' ? 'line-through text-[#66786E]' : 'text-[#F2F5F3]'}`}>
                      {formatLKR(c.physicalCashCount)}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-[#C6D2CB]">{formatLKR(c.cashDifference)}</td>
                    <td className="py-2.5 pl-3"><StatusText status={c.status === 'Reversed' ? 'Reversed' : c.countStatus} /></td>
                    <td className="py-2.5 text-[#8FA096]">{c.enteredBy}</td>
                    {canWrite && (
                      <td className="py-2.5 text-right">
                        {c.status === 'Active' && (
                          <button onClick={() => setReverseTarget({ id: c.id, label: `Cash Count ${c.date} (${formatLKR(c.physicalCashCount)})` })} className={btnDanger}>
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

      {/* Manual Opening Cash Adjustment Modal */}
      {adjOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70">
          <div className="w-full max-w-md rounded-xl bg-[#111815] border border-[#26382F] p-5 space-y-4">
            <h3 className="text-base font-semibold text-[#F2F5F3]">Adjust Opening Cash ({selectedDate})</h3>
            <p className="text-xs text-[#8FA096]">
              Authorized adjustments are permanently recorded in the Activity Log.
            </p>
            <Field label="Opening Cash Amount (LKR)" required>
              <input type="number" step="0.01" min="0" value={adjAmount} onChange={(e) => setAdjAmount(e.target.value)} className={inputCls} />
            </Field>
            <Field label="Reason" required>
              <textarea rows={2} value={adjReason} onChange={(e) => setAdjReason(e.target.value)} placeholder="e.g. Initial drawer float verified by manager" className={textareaCls} />
            </Field>
            <div className="flex justify-end gap-2">
              <button onClick={() => setAdjOpen(false)} className={btnSecondary}>Cancel</button>
              <button onClick={handleSaveAdjustment} disabled={!adjReason.trim()} className={btnPrimary}>Save Opening Cash</button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={!!reverseTarget}
        title="Reverse cash count?"
        description={`Mark ${reverseTarget?.label ?? ''} as Reversed?`}
        confirmLabel="Confirm Reversal"
        destructive
        requireReason
        onCancel={() => setReverseTarget(null)}
        onConfirm={async (reason) => {
          if (reverseTarget) {
            await reverseRecord('Cash Counting', reverseTarget.id, reason);
            setReverseTarget(null);
          }
        }}
      />
    </div>
  );
}
