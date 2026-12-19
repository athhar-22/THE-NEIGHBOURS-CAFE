import React, { useMemo, useState } from 'react';
import { Lock, Unlock } from 'lucide-react';
import { useAccounting } from '../../context/AccountingContext';
import { computeDailyMetrics } from '../../lib/accounting';
import { BANKS, NoteCategory } from '../../types/accounting';
import { formatDateDisplay, formatLKR } from '../../lib/format';
import {
  ConfirmModal,
  Field,
  PageHeader,
  Panel,
  StatusText,
  btnPrimary,
  btnSecondary,
  selectCls,
  textareaCls,
} from '../ui/Primitives';

const NOTE_CATEGORIES: NoteCategory[] = [
  'Carry Forward Information',
  'Pending Payments',
  'Bank Deposits',
  'Special Expenses',
  'Stock Payment Information',
  'Accounting Differences',
  'Other Important Notes',
];

function SummaryRow({ label, value, bold = false, tone = 'neutral' }: { label: string; value: string; bold?: boolean; tone?: 'neutral' | 'emerald' | 'rose' | 'amber' }) {
  const color =
    tone === 'emerald'
      ? 'text-emerald-400'
      : tone === 'rose'
      ? 'text-rose-400'
      : tone === 'amber'
      ? 'text-amber-400'
      : bold
      ? 'text-[#F2F5F3]'
      : 'text-[#C6D2CB]';

  return (
    <div className={`flex items-center justify-between py-2 text-sm ${bold ? 'font-semibold' : ''}`}>
      <dt className={bold ? 'text-[#F2F5F3]' : 'text-[#8FA096]'}>{label}</dt>
      <dd className={`font-mono tabular-nums ${color}`}>{value}</dd>
    </div>
  );
}

export function DailySummaryView() {
  const {
    db,
    selectedDate,
    canWrite,
    canCloseDay,
    isAdmin,
    addDailyNote,
    closeDay,
    reopenDay,
  } = useAccounting();

  const [noteCategory, setNoteCategory] = useState<NoteCategory>('Carry Forward Information');
  const [noteContent, setNoteContent] = useState('');
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [reopenModalOpen, setReopenModalOpen] = useState(false);

  const m = useMemo(() => computeDailyMetrics(db, selectedDate), [db, selectedDate]);
  const s = m.summary;
  const dayNotes = useMemo(
    () => db.dailyNotes.filter((n) => n.status === 'Active' && n.date === selectedDate).sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    [db.dailyNotes, selectedDate]
  );

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteContent.trim()) return;
    const ok = await addDailyNote({ date: selectedDate, category: noteCategory, content: noteContent.trim() });
    if (ok) setNoteContent('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Accounting Summary"
        subtitle={`${formatDateDisplay(selectedDate)} · Status: ${s.dayStatus}${s.closedBy ? ` · Closed by ${s.closedBy} (${s.closedAt})` : ''}`}
        action={
          <>
            {s.dayStatus === 'Open' && canCloseDay && (
              <button onClick={() => setCloseModalOpen(true)} className={btnPrimary}>
                <Lock className="w-4 h-4" /> CLOSE DAY
              </button>
            )}
            {s.dayStatus === 'Closed' && isAdmin && (
              <button onClick={() => setReopenModalOpen(true)} className={btnSecondary}>
                <Unlock className="w-4 h-4" /> Reopen Closed Day
              </button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Sales Breakdown */}
        <Panel title="Sales" subtitle="Gross sales, discounts/refunds, and net sales reconciled cleanly">
          <dl className="divide-y divide-[#1A2620]">
            <SummaryRow label="Direct Shop Sales" value={formatLKR(m.directShopSales)} />
            <SummaryRow label="Cash Sales" value={formatLKR(s.cashSales)} />
            <SummaryRow label="Card Sales" value={formatLKR(s.cardSales)} />
            <SummaryRow label="PickMe Sales (Gross)" value={formatLKR(s.pickMeSales)} />
            <SummaryRow label="Uber Eats Sales (Gross)" value={formatLKR(s.uberEatsSales)} />
            <SummaryRow label="Direct Online Orders" value={formatLKR(m.directOnlineSales)} />
            <SummaryRow label="Direct Bank Transfer Sales" value={formatLKR(s.directBankTransferSales)} />
            <SummaryRow label="Other Sales" value={formatLKR(s.otherSales)} />
            <SummaryRow label="Total Gross Sales" value={formatLKR(s.totalSales)} bold tone="emerald" />
            <SummaryRow label="Less: Discounts & Refunds" value={formatLKR(s.discountsAndRefunds)} tone="rose" />
            <SummaryRow label="Net Sales" value={formatLKR(s.netSales)} bold tone="emerald" />
          </dl>
        </Panel>

        {/* Cash Drawer Reconciliation */}
        <Panel title="Cash Drawer" subtitle="Physical cash only (excludes cards, transfers & unsettled platforms)">
          <dl className="divide-y divide-[#1A2620]">
            <SummaryRow label="Opening Cash" value={formatLKR(s.openingCash)} />
            <SummaryRow label="+ Cash Sales" value={formatLKR(s.cashSales)} tone="emerald" />
            <SummaryRow label="+ Other Cash Income" value={formatLKR(s.otherCashIncome)} />
            <SummaryRow label="− Cash Expenses" value={formatLKR(s.cashExpenses)} tone="rose" />
            <SummaryRow label="− Cash Bank Deposits" value={formatLKR(s.cashDeposits)} />
            <SummaryRow label="Expected Cash" value={formatLKR(s.expectedCash)} bold />
            <SummaryRow label="Actual Cash Count" value={m.latestCashCount || s.dayStatus === 'Closed' ? formatLKR(s.actualCash) : 'Not counted'} bold />
            <SummaryRow
              label="Cash Difference"
              value={formatLKR(s.cashDifference)}
              bold
              tone={Math.abs(s.cashDifference) < 0.01 ? 'emerald' : s.cashDifference < 0 ? 'rose' : 'amber'}
            />
            <SummaryRow label="Closing Cash (Carries Forward)" value={formatLKR(s.closingCash)} bold tone="emerald" />
          </dl>
        </Panel>

        {/* Income & Expenses */}
        <Panel title="Other Income & Expenses">
          <dl className="divide-y divide-[#1A2620]">
            <SummaryRow label="Cash Income" value={formatLKR(s.otherCashIncome)} />
            <SummaryRow label="Bank Income" value={formatLKR(s.otherBankIncome)} />
            <SummaryRow label="Total Other Income" value={formatLKR(s.totalOtherIncome)} bold tone="emerald" />
            <SummaryRow label="Cash Expenses" value={formatLKR(s.cashExpenses)} />
            <SummaryRow label="Bank Expenses" value={formatLKR(s.bankExpenses)} />
            <SummaryRow label="Total Expenses" value={formatLKR(s.totalExpenses)} bold tone="rose" />
          </dl>
          {m.expensesByCategory.length > 0 && (
            <div className="mt-4 pt-3 border-t border-[#1A2620]">
              <div className="text-xs font-medium text-[#7D8F84] mb-2">Expense Categories</div>
              <dl className="space-y-1.5 text-xs">
                {m.expensesByCategory.map((e) => (
                  <div key={`${e.group}-${e.category}`} className="flex justify-between">
                    <dt className="text-[#9CB0A5]">{e.category}</dt>
                    <dd className="font-mono tabular-nums text-rose-400">{formatLKR(e.amount)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </Panel>

        {/* Delivery Platforms */}
        <Panel title="Delivery Platforms" subtitle="Commission deducted once — settlements never counted as new sales">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <dl className="divide-y divide-[#1A2620] text-xs">
              <div className="pb-2 font-semibold text-[#F2F5F3]">PickMe</div>
              <div className="flex justify-between py-1.5"><dt className="text-[#8FA096]">Gross Sales</dt><dd className="font-mono tabular-nums text-emerald-400">{formatLKR(m.pickMeGross)}</dd></div>
              <div className="flex justify-between py-1.5"><dt className="text-[#8FA096]">Commission</dt><dd className="font-mono tabular-nums text-rose-400">{formatLKR(m.pickMeCommission)}</dd></div>
              <div className="flex justify-between py-1.5"><dt className="text-[#8FA096]">Disc / Ref / Ded</dt><dd className="font-mono tabular-nums text-rose-400">{formatLKR(m.pickMeDiscounts + m.pickMeRefunds + m.pickMeOtherDeductions)}</dd></div>
              <div className="flex justify-between py-1.5"><dt className="text-[#8FA096]">Net Settlement</dt><dd className="font-mono tabular-nums text-[#F2F5F3] font-medium">{formatLKR(m.pickMeNetSettlement)}</dd></div>
              <div className="flex justify-between py-1.5"><dt className="text-[#8FA096]">Received Today</dt><dd className="font-mono tabular-nums text-[#C6D2CB]">{formatLKR(m.pickMeReceivedOnDate)}</dd></div>
              <div className="flex justify-between py-1.5"><dt className="text-[#8FA096]">Total Pending</dt><dd className="font-mono tabular-nums text-amber-400 font-medium">{formatLKR(s.pendingPickMeSettlements)}</dd></div>
            </dl>

            <dl className="divide-y divide-[#1A2620] text-xs">
              <div className="pb-2 font-semibold text-[#F2F5F3]">Uber Eats</div>
              <div className="flex justify-between py-1.5"><dt className="text-[#8FA096]">Gross Sales</dt><dd className="font-mono tabular-nums text-emerald-400">{formatLKR(m.uberEatsGross)}</dd></div>
              <div className="flex justify-between py-1.5"><dt className="text-[#8FA096]">Commission</dt><dd className="font-mono tabular-nums text-rose-400">{formatLKR(m.uberEatsCommission)}</dd></div>
              <div className="flex justify-between py-1.5"><dt className="text-[#8FA096]">Disc / Ref / Ded</dt><dd className="font-mono tabular-nums text-rose-400">{formatLKR(m.uberEatsDiscounts + m.uberEatsRefunds + m.uberEatsOtherDeductions)}</dd></div>
              <div className="flex justify-between py-1.5"><dt className="text-[#8FA096]">Net Settlement</dt><dd className="font-mono tabular-nums text-[#F2F5F3] font-medium">{formatLKR(m.uberEatsNetSettlement)}</dd></div>
              <div className="flex justify-between py-1.5"><dt className="text-[#8FA096]">Received Today</dt><dd className="font-mono tabular-nums text-[#C6D2CB]">{formatLKR(m.uberEatsReceivedOnDate)}</dd></div>
              <div className="flex justify-between py-1.5"><dt className="text-[#8FA096]">Total Pending</dt><dd className="font-mono tabular-nums text-amber-400 font-medium">{formatLKR(s.pendingUberEatsSettlements)}</dd></div>
            </dl>
          </div>
        </Panel>
      </div>

      {/* Bank Summary */}
      <Panel title="Banks & Settlements Summary">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <dl className="divide-y divide-[#1A2620]">
            {BANKS.map((bank) => (
              <SummaryRow key={bank} label={`${bank} Card Sales`} value={formatLKR(m.bankCardSales[bank] ?? 0)} />
            ))}
          </dl>
          <dl className="divide-y divide-[#1A2620]">
            <SummaryRow label="Direct Bank Transfers Received" value={formatLKR(m.directBankTransfersOnDate)} />
            <SummaryRow label="Card Settlements Received" value={formatLKR(m.cardSettlementsReceivedOnDate)} />
            <SummaryRow label="Platform Settlements Received" value={formatLKR(m.pickMeReceivedOnDate + m.uberEatsReceivedOnDate)} />
            <SummaryRow label="Bank Deposits" value={formatLKR(m.bankDepositsOnDate)} />
            <SummaryRow label="Bank Withdrawals" value={formatLKR(m.bankWithdrawalsOnDate)} />
            <SummaryRow label="Bank Charges" value={formatLKR(m.bankChargesOnDate)} />
            <SummaryRow label="Total Pending Bank Settlements" value={formatLKR(s.pendingBankSettlements)} bold tone={s.pendingBankSettlements > 0 ? 'amber' : 'emerald'} />
          </dl>
        </div>
      </Panel>

      {/* Daily Notes */}
      <Panel title={`Daily Notes · ${formatDateDisplay(selectedDate)}`} subtitle="Carry forward info, pending payments, bank deposits, and discrepancies">
        {canWrite && (
          <form onSubmit={handleAddNote} className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-5">
            <Field label="Note Category">
              <select value={noteCategory} onChange={(e) => setNoteCategory(e.target.value as NoteCategory)} className={selectCls}>
                {NOTE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
            <div className="md:col-span-2">
              <Field label="Note Content">
                <textarea rows={1} value={noteContent} onChange={(e) => setNoteContent(e.target.value)} placeholder="Write carry-forward or discrepancy note..." className={textareaCls} />
              </Field>
            </div>
            <div className="flex items-end">
              <button type="submit" disabled={!noteContent.trim()} className={`${btnSecondary} w-full`}>
                Save Note
              </button>
            </div>
          </form>
        )}

        {dayNotes.length === 0 ? (
          <p className="text-xs text-[#7D8F84] py-2">No notes recorded for {formatDateDisplay(selectedDate)}.</p>
        ) : (
          <ul className="divide-y divide-[#1A2620]">
            {dayNotes.map((n) => (
              <li key={n.id} className="py-3">
                <div className="flex items-center gap-2 text-xs text-[#7D8F84]">
                  <span className="text-emerald-400 font-medium">{n.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{n.enteredBy}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{n.timestamp}</span>
                </div>
                <p className="mt-1 text-sm text-[#E6ECE9] leading-relaxed">{n.content}</p>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {/* Close Day Review & Confirm Modal */}
      <ConfirmModal
        open={closeModalOpen}
        title={`Close accounting day ${selectedDate}?`}
        description="Please review all reconciled figures below. Closing locks this date against unauthorized edits, saves the official Daily Summary to Google Sheets, and automatically carries Closing Cash forward as the next day's Opening Cash."
        confirmLabel="Confirm Close Day"
        details={[
          { label: 'Total Sales (Gross)', value: formatLKR(s.totalSales) },
          { label: 'Total Other Income', value: formatLKR(s.totalOtherIncome) },
          { label: 'Total Expenses', value: formatLKR(s.totalExpenses) },
          { label: 'Cash Sales / Card Sales', value: `${formatLKR(s.cashSales)} / ${formatLKR(s.cardSales)}` },
          { label: 'PickMe / Uber Eats', value: `${formatLKR(s.pickMeSales)} / ${formatLKR(s.uberEatsSales)}` },
          { label: 'Expected Cash', value: formatLKR(s.expectedCash) },
          { label: 'Actual Cash Count', value: m.latestCashCount ? formatLKR(s.actualCash) : 'Not counted (using Expected)' },
          { label: 'Cash Difference', value: formatLKR(s.cashDifference) },
          { label: 'Closing Cash Carry-Forward', value: formatLKR(s.closingCash) },
          { label: 'Pending Settlements (All)', value: formatLKR(s.pendingBankSettlements + s.pendingPickMeSettlements + s.pendingUberEatsSettlements) },
          { label: 'Daily Notes Attached', value: `${dayNotes.length} note(s)` },
        ]}
        onCancel={() => setCloseModalOpen(false)}
        onConfirm={async () => {
          await closeDay(selectedDate);
          setCloseModalOpen(false);
        }}
      />

      <ConfirmModal
        open={reopenModalOpen}
        title={`Reopen closed day ${selectedDate}?`}
        description="This Admin action unlocks the day for authorized corrections and records your username, timestamp, and reason in the Activity Log."
        confirmLabel="Confirm Reopen"
        requireReason
        onCancel={() => setReopenModalOpen(false)}
        onConfirm={async (reason) => {
          await reopenDay(selectedDate, reason);
          setReopenModalOpen(false);
        }}
      />

      <div className="text-xs text-[#6E8075] flex items-center gap-2">
        <StatusText status={s.dayStatus} />
        <span>·</span>
        <span>Formula check: Gross Sales ({formatLKR(s.totalSales)}) − Disc./Ref. ({formatLKR(s.discountsAndRefunds)}) = Net Sales ({formatLKR(s.netSales)})</span>
      </div>
    </div>
  );
}
