import React, { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useAccounting } from '../../context/AccountingContext';
import { getMonthlyReport, getPlatformSaleSettlementTotals, getWeeklyReportForDate, getYearlyReport } from '../../lib/accounting';
import { BANKS, BankName } from '../../types/accounting';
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
  selectCls,
  textareaCls,
} from '../ui/Primitives';

export function PlatformSalesView({ platform }: { platform: 'PickMe' | 'Uber Eats' }) {
  const { db, selectedDate, canWrite, isDateClosed, addPlatformSale, addPlatformSettlement, reverseRecord } = useAccounting();
  const closed = isDateClosed(selectedDate);

  const [orderCount, setOrderCount] = useState('');
  const [grossSales, setGrossSales] = useState('');
  const [discounts, setDiscounts] = useState('0');
  const [refunds, setRefunds] = useState('0');
  const [commission, setCommission] = useState('0');
  const [otherDeductions, setOtherDeductions] = useState('0');
  const [initialReceived, setInitialReceived] = useState('0');
  const [receivingBank, setReceivingBank] = useState<BankName>('Sampath Bank');
  const [settlementRef, setSettlementRef] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Partial settlement modal / inline state
  const [settleSaleId, setSettleSaleId] = useState<string>('');
  const [settleAmount, setSettleAmount] = useState('');
  const [settleDate, setSettleDate] = useState(selectedDate);
  const [settleBank, setSettleBank] = useState<BankName>('Sampath Bank');
  const [settleRef, setSettleRef] = useState('');
  const [settleNotes, setSettleNotes] = useState('');

  const [reverseTarget, setReverseTarget] = useState<{
    module: 'PickMe Sales' | 'Uber Eats Sales' | 'Platform Settlements';
    id: string;
    label: string;
  } | null>(null);

  const records = platform === 'PickMe' ? db.pickMeSales : db.uberEatsSales;
  const settlements = useMemo(
    () =>
      db.platformSettlements
        .filter((ps) => ps.platform === platform)
        .sort((a, b) => b.settlementDate.localeCompare(a.settlementDate)),
    [db.platformSettlements, platform]
  );

  const year = Number(selectedDate.slice(0, 4));
  const monthIdx = Number(selectedDate.slice(5, 7)) - 1;
  const weekly = useMemo(() => getWeeklyReportForDate(db, selectedDate), [db, selectedDate]);
  const monthly = useMemo(() => getMonthlyReport(db, year, monthIdx), [db, year, monthIdx]);
  const yearly = useMemo(() => getYearlyReport(db, year), [db, year]);

  const weekStat = platform === 'PickMe' ? weekly.pickMeSummary : weekly.uberEatsSummary;
  const monthStat = platform === 'PickMe' ? monthly.pickMeSummary : monthly.uberEatsSummary;
  const yearStat = platform === 'PickMe' ? yearly.pickMeSummary : yearly.uberEatsSummary;

  const liveNetSettlement = round2(
    (Number(grossSales) || 0) -
      (Number(discounts) || 0) -
      (Number(refunds) || 0) -
      (Number(commission) || 0) -
      (Number(otherDeductions) || 0)
  );
  const livePending = round2(Math.max(0, liveNetSettlement - (Number(initialReceived) || 0)));

  const unsettledSales = useMemo(
    () =>
      records
        .filter((r) => r.status === 'Active')
        .map((r) => ({ record: r, totals: getPlatformSaleSettlementTotals(db, r.id) }))
        .filter((x) => x.totals.pending > 0.01)
        .sort((a, b) => a.record.date.localeCompare(b.record.date)),
    [records, db]
  );

  const handleSaveSale = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const ok = await addPlatformSale(platform, {
        date: selectedDate,
        orderCount: Number(orderCount) || 0,
        grossSales: Number(grossSales) || 0,
        discounts: Number(discounts) || 0,
        refunds: Number(refunds) || 0,
        commission: Number(commission) || 0,
        otherDeductions: Number(otherDeductions) || 0,
        notes: notes.trim(),
        initialAmountReceived: Number(initialReceived) || 0,
        receivingBank,
        settlementReference: settlementRef.trim(),
        settlementDate: selectedDate,
      });
      if (ok) {
        setOrderCount('');
        setGrossSales('');
        setDiscounts('0');
        setRefunds('0');
        setCommission('0');
        setOtherDeductions('0');
        setInitialReceived('0');
        setSettlementRef('');
        setNotes('');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRecordSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleSaleId) return;
    setSaving(true);
    try {
      const ok = await addPlatformSettlement({
        platform,
        relatedSaleId: settleSaleId,
        settlementDate: settleDate,
        amountReceived: Number(settleAmount) || 0,
        receivingBank: settleBank,
        reference: settleRef.trim(),
        notes: settleNotes.trim(),
      });
      if (ok) {
        setSettleSaleId('');
        setSettleAmount('');
        setSettleRef('');
        setSettleNotes('');
      }
    } finally {
      setSaving(false);
    }
  };

  const totalAllPending = useMemo(
    () => unsettledSales.reduce((acc, x) => acc + x.totals.pending, 0),
    [unsettledSales]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${platform} Sales & Settlements`}
        subtitle={`Net Settlement = Gross − Discounts − Refunds − Commission − Other Deductions · Settlement receipts never count as new sales`}
      />

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <MetricTile label="Weekly Gross" value={formatLKR(weekStat.gross)} subtext={`${weekStat.orders} orders`} />
        <MetricTile label="Monthly Gross" value={formatLKR(monthStat.gross)} subtext={`${monthStat.orders} orders`} />
        <MetricTile label="Yearly Gross" value={formatLKR(yearStat.gross)} tone="emerald" subtext={`${yearStat.orders} orders`} />
        <MetricTile label="Yearly Commission" value={formatLKR(yearStat.commission + yearStat.otherDeductions)} tone="rose" />
        <MetricTile label="Yearly Received" value={formatLKR(yearStat.received)} subtext="Paid to bank accounts" />
        <MetricTile label="Total Pending" value={formatLKR(totalAllPending)} tone={totalAllPending > 0 ? 'amber' : 'emerald'} subtext={`${unsettledSales.length} open batch(es)`} />
      </div>

      {/* Add Platform Sale Form */}
      {canWrite && (
        <Panel title={`Record ${platform} Daily Sales (${formatDateDisplay(selectedDate)})`}>
          <form onSubmit={handleSaveSale} className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Field label="Number of Orders" required>
              <input type="number" min="0" required value={orderCount} onChange={(e) => setOrderCount(e.target.value)} placeholder="0" className={inputCls} disabled={closed} />
            </Field>
            <Field label="Gross Sales (LKR)" required>
              <input type="number" step="0.01" min="0.01" required value={grossSales} onChange={(e) => setGrossSales(e.target.value)} placeholder="0.00" className={inputCls} disabled={closed} />
            </Field>
            <Field label="Discounts (LKR)">
              <input type="number" step="0.01" min="0" value={discounts} onChange={(e) => setDiscounts(e.target.value)} className={inputCls} disabled={closed} />
            </Field>
            <Field label="Refunds (LKR)">
              <input type="number" step="0.01" min="0" value={refunds} onChange={(e) => setRefunds(e.target.value)} className={inputCls} disabled={closed} />
            </Field>
            <Field label="Commission (LKR)">
              <input type="number" step="0.01" min="0" value={commission} onChange={(e) => setCommission(e.target.value)} className={inputCls} disabled={closed} />
            </Field>
            <Field label="Other Deductions (LKR)">
              <input type="number" step="0.01" min="0" value={otherDeductions} onChange={(e) => setOtherDeductions(e.target.value)} className={inputCls} disabled={closed} />
            </Field>
            <Field label="Amount Received Today" hint="Optional">
              <input type="number" step="0.01" min="0" value={initialReceived} onChange={(e) => setInitialReceived(e.target.value)} className={inputCls} disabled={closed} />
            </Field>
            <Field label="Receiving Bank">
              <select value={receivingBank} onChange={(e) => setReceivingBank(e.target.value as BankName)} className={selectCls} disabled={closed}>
                {BANKS.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </Field>
            <Field label="Settlement Reference">
              <input value={settlementRef} onChange={(e) => setSettlementRef(e.target.value)} placeholder="Payout ref" className={inputCls} disabled={closed} />
            </Field>
            <div className="md:col-span-3">
              <Field label="Notes">
                <textarea rows={1} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional notes..." className={textareaCls} disabled={closed} />
              </Field>
            </div>

            <div className="md:col-span-4 rounded-lg bg-[#0C120F] border border-[#1F2D26] px-4 py-3 flex flex-wrap items-center justify-between gap-4 text-xs">
              <div className="flex flex-wrap items-center gap-6">
                <div>
                  <span className="text-[#7D8F84]">Auto Net Settlement: </span>
                  <span className="font-mono tabular-nums font-semibold text-emerald-400">{formatLKR(liveNetSettlement)}</span>
                </div>
                <div>
                  <span className="text-[#7D8F84]">Auto Pending Settlement: </span>
                  <span className="font-mono tabular-nums font-semibold text-amber-400">{formatLKR(livePending)}</span>
                </div>
              </div>
              <button type="submit" disabled={saving || closed || !grossSales} className={btnPrimary}>
                {saving ? 'Saving...' : `Save ${platform} Sale`}
              </button>
            </div>
          </form>
        </Panel>
      )}

      {/* Partial Settlement Recorder */}
      {canWrite && unsettledSales.length > 0 && (
        <Panel
          title={`Record Partial / Full ${platform} Settlement Receipt`}
          subtitle="Updates pending receivable and adds a bank receipt — NEVER recorded as a new sale."
        >
          <form onSubmit={handleRecordSettlement} className="grid grid-cols-1 md:grid-cols-5 gap-3.5 items-end">
            <Field label="Pending Sale Batch" required>
              <select
                required
                value={settleSaleId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSettleSaleId(id);
                  const found = unsettledSales.find((x) => x.record.id === id);
                  if (found) setSettleAmount(String(found.totals.pending));
                }}
                className={selectCls}
              >
                <option value="">Select sale...</option>
                {unsettledSales.map(({ record, totals }) => (
                  <option key={record.id} value={record.id}>
                    {record.date} · Pending {formatLKR(totals.pending)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Settlement Date" required>
              <input type="date" required value={settleDate} onChange={(e) => setSettleDate(e.target.value)} className={inputCls} />
            </Field>
            <Field label="Amount Received" required>
              <input type="number" step="0.01" min="0.01" required value={settleAmount} onChange={(e) => setSettleAmount(e.target.value)} className={inputCls} />
            </Field>
            <Field label="Receiving Bank" required>
              <select value={settleBank} onChange={(e) => setSettleBank(e.target.value as BankName)} className={selectCls}>
                {BANKS.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </Field>
            <button type="submit" disabled={saving || !settleSaleId} className={btnSecondary}>
              Save Settlement
            </button>
            <div className="md:col-span-2">
              <Field label="Reference Number">
                <input value={settleRef} onChange={(e) => setSettleRef(e.target.value)} placeholder="Bank payout reference" className={inputCls} />
              </Field>
            </div>
            <div className="md:col-span-3">
              <Field label="Notes">
                <input value={settleNotes} onChange={(e) => setSettleNotes(e.target.value)} placeholder="Partial payout note..." className={inputCls} />
              </Field>
            </div>
          </form>
        </Panel>
      )}

      {/* Sales Ledger */}
      <Panel title={`${platform} Sales Ledger`} subtitle={`${records.length} historical record(s)`}>
        {records.length === 0 ? (
          <EmptyState title={`No ${platform} sales yet`} description={`Add your first ${platform} daily entry above to automatically calculate net and pending settlements.`} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#1F2D26] text-[#7D8F84]">
                  <th className="py-2.5 text-left font-medium">Date</th>
                  <th className="py-2.5 text-right font-medium">Orders</th>
                  <th className="py-2.5 text-right font-medium">Gross</th>
                  <th className="py-2.5 text-right font-medium">Disc/Ref</th>
                  <th className="py-2.5 text-right font-medium">Comm./Ded.</th>
                  <th className="py-2.5 text-right font-medium">Net Settlement</th>
                  <th className="py-2.5 text-right font-medium">Received</th>
                  <th className="py-2.5 text-right font-medium">Pending</th>
                  <th className="py-2.5 text-left pl-3 font-medium">Status</th>
                  {canWrite && <th className="py-2.5 text-right font-medium">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2620]">
                {[...records].sort((a, b) => b.date.localeCompare(a.date)).map((r) => {
                  const st = getPlatformSaleSettlementTotals(db, r.id);
                  return (
                    <tr key={r.id} className="hover:bg-[#151E1A]">
                      <td className="py-2.5 font-mono text-[#E6ECE9] whitespace-nowrap">{r.date}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-[#C6D2CB]">{r.orderCount}</td>
                      <td className={`py-2.5 text-right font-mono tabular-nums ${r.status === 'Reversed' ? 'line-through text-[#66786E]' : 'text-emerald-400'}`}>{formatLKR(r.grossSales)}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-[#C6D2CB]">{formatLKR(r.discounts + r.refunds)}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-rose-400">{formatLKR(r.commission + r.otherDeductions)}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-[#F2F5F3] font-medium">{formatLKR(r.netSettlement)}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-[#C6D2CB]">{r.status === 'Active' ? formatLKR(st.received) : '—'}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-amber-400">{r.status === 'Active' ? formatLKR(st.pending) : '—'}</td>
                      <td className="py-2.5 pl-3"><StatusText status={r.status === 'Reversed' ? 'Reversed' : st.status} /></td>
                      {canWrite && (
                        <td className="py-2.5 text-right">
                          {r.status === 'Active' && st.received === 0 && (
                            <button
                              onClick={() =>
                                setReverseTarget({
                                  module: platform === 'PickMe' ? 'PickMe Sales' : 'Uber Eats Sales',
                                  id: r.id,
                                  label: `${platform} ${r.date} (${formatLKR(r.grossSales)})`,
                                })
                              }
                              className={btnDanger}
                            >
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

      {/* Settlement History */}
      <Panel title={`${platform} Settlement Receipts History`} subtitle={`${settlements.length} payout record(s)`}>
        {settlements.length === 0 ? (
          <p className="text-xs text-[#7D8F84] py-3">No settlement receipts recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#1F2D26] text-[#7D8F84]">
                  <th className="py-2 text-left font-medium">Settlement Date</th>
                  <th className="py-2 text-left font-medium">For Sale Date</th>
                  <th className="py-2 text-left font-medium">Bank</th>
                  <th className="py-2 text-left font-medium">Reference</th>
                  <th className="py-2 text-right font-medium">Amount Received</th>
                  <th className="py-2 text-left pl-3 font-medium">Status</th>
                  {canWrite && <th className="py-2 text-right font-medium">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2620]">
                {settlements.map((ps) => (
                  <tr key={ps.id} className="hover:bg-[#151E1A]">
                    <td className="py-2 font-mono text-[#E6ECE9]">{ps.settlementDate}</td>
                    <td className="py-2 font-mono text-[#8FA096]">{ps.relatedSaleDate}</td>
                    <td className="py-2 text-[#C6D2CB]">{ps.receivingBank}</td>
                    <td className="py-2 text-[#8FA096]">{ps.reference || '—'}</td>
                    <td className={`py-2 text-right font-mono tabular-nums ${ps.status === 'Reversed' ? 'line-through text-[#66786E]' : 'text-emerald-400'}`}>{formatLKR(ps.amountReceived)}</td>
                    <td className="py-2 pl-3"><StatusText status={ps.status} /></td>
                    {canWrite && (
                      <td className="py-2 text-right">
                        {ps.status === 'Active' && (
                          <button
                            onClick={() =>
                              setReverseTarget({
                                module: 'Platform Settlements',
                                id: ps.id,
                                label: `${platform} Settlement ${formatLKR(ps.amountReceived)}`,
                              })
                            }
                            className={btnDanger}
                          >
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
        title="Reverse record?"
        description={`Mark ${reverseTarget?.label ?? ''} as Reversed? Any auto-linked bank transaction will also be reversed safely.`}
        confirmLabel="Confirm Reversal"
        destructive
        requireReason
        onCancel={() => setReverseTarget(null)}
        onConfirm={async (reason) => {
          if (reverseTarget) {
            await reverseRecord(reverseTarget.module, reverseTarget.id, reason);
            setReverseTarget(null);
          }
        }}
      />
    </div>
  );
}
