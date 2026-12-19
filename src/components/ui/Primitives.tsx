import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { ToastMessage } from '../../context/AccountingContext';

export const inputCls =
  'w-full h-10 rounded-lg bg-[#0C120F] border border-[#1F2D26] px-3 text-sm text-[#F2F5F3] placeholder:text-[#5B6E63] focus:border-emerald-500 focus:outline-none transition-colors disabled:opacity-50';

export const selectCls =
  'w-full h-10 rounded-lg bg-[#0C120F] border border-[#1F2D26] px-3 text-sm text-[#F2F5F3] focus:border-emerald-500 focus:outline-none transition-colors disabled:opacity-50';

export const textareaCls =
  'w-full rounded-lg bg-[#0C120F] border border-[#1F2D26] px-3 py-2 text-sm text-[#F2F5F3] placeholder:text-[#5B6E63] focus:border-emerald-500 focus:outline-none transition-colors disabled:opacity-50';

export const btnPrimary =
  'inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

export const btnSecondary =
  'inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-[#16201B] hover:bg-[#1D2B24] border border-[#24352C] text-[#E6ECE9] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

export const btnDanger =
  'inline-flex items-center justify-center gap-2 h-9 px-3.5 rounded-lg bg-rose-950/60 hover:bg-rose-900/70 border border-rose-800/70 text-rose-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50';

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#1F2D26]">
      <div className="min-w-0">
        <h1 className="text-xl sm:text-2xl font-semibold text-[#F2F5F3] tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-[#8FA096]">{subtitle}</p>}
      </div>
      {action && <div className="flex items-center gap-2.5 shrink-0 flex-wrap">{action}</div>}
    </div>
  );
}

export function Panel({
  title,
  subtitle,
  action,
  children,
  className = '',
}: {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-xl bg-[#111815] border border-[#1F2D26] p-5 ${className}`}
    >
      {(title || action) && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="min-w-0">
            {title && <h2 className="text-sm font-semibold text-[#F2F5F3]">{title}</h2>}
            {subtitle && <p className="text-xs text-[#7D8F84] mt-0.5">{subtitle}</p>}
          </div>
          {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function MetricTile({
  label,
  value,
  subtext,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  subtext?: string;
  tone?: 'neutral' | 'emerald' | 'amber' | 'rose';
}) {
  const valueColor =
    tone === 'emerald'
      ? 'text-emerald-400'
      : tone === 'amber'
      ? 'text-amber-400'
      : tone === 'rose'
      ? 'text-rose-400'
      : 'text-[#F2F5F3]';

  return (
    <div className="rounded-xl bg-[#111815] border border-[#1F2D26] px-4 py-3.5 flex flex-col justify-between min-w-0">
      <div className="text-xs text-[#8FA096] font-medium truncate">{label}</div>
      <div className={`mt-2 text-lg sm:text-[19px] font-semibold font-mono tabular-nums tracking-tight truncate ${valueColor}`}>
        {value}
      </div>
      {subtext && <div className="mt-1 text-[11px] text-[#6E8075] truncate">{subtext}</div>}
    </div>
  );
}

export function Field({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5 min-w-0">
      <span className="flex items-center justify-between text-xs font-medium text-[#A4B5AA]">
        <span>
          {label} {required && <span className="text-emerald-400">*</span>}
        </span>
        {hint && <span className="text-[11px] text-[#66786E] font-normal">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="py-10 px-4 text-center">
      <p className="text-sm font-medium text-[#D8E1DC]">{title}</p>
      <p className="mt-1 text-xs text-[#7D8F84] max-w-md mx-auto">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SkeletonRows({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-2.5 animate-pulse">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="h-9 rounded-lg bg-[#16201B]" />
      ))}
    </div>
  );
}

export function StatusText({
  status,
}: {
  status: 'Active' | 'Reversed' | 'Pending' | 'Partially Settled' | 'Settled' | 'Balanced' | 'Shortage' | 'Excess' | 'Open' | 'Closed';
}) {
  const color =
    status === 'Active' || status === 'Settled' || status === 'Balanced' || status === 'Open'
      ? 'text-emerald-400'
      : status === 'Pending' || status === 'Partially Settled' || status === 'Excess'
      ? 'text-amber-400'
      : status === 'Closed'
      ? 'text-[#C6D2CB]'
      : 'text-rose-400';

  return <span className={`text-xs font-medium whitespace-nowrap ${color}`}>{status}</span>;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = false,
  requireReason = false,
  reasonPlaceholder = 'Enter reason for audit log...',
  details,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  requireReason?: boolean;
  reasonPlaceholder?: string;
  details?: Array<{ label: string; value: string }>;
  onConfirm: (reason: string) => void | Promise<void>;
  onCancel: () => void;
}) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const handleConfirm = async () => {
    if (requireReason && !reason.trim()) return;
    setBusy(true);
    try {
      await onConfirm(reason.trim());
      setReason('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-xl bg-[#111815] border border-[#26382F] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className={`w-5 h-5 shrink-0 ${destructive ? 'text-rose-400' : 'text-amber-400'}`} />
            <h3 className="text-base font-semibold text-[#F2F5F3]">{title}</h3>
          </div>
          <button
            onClick={() => {
              setReason('');
              onCancel();
            }}
            className="p-1 text-[#7D8F84] hover:text-white cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-2.5 text-sm text-[#9FB0A6] leading-relaxed">{description}</p>

        {details && details.length > 0 && (
          <dl className="mt-4 rounded-lg bg-[#0C120F] border border-[#1F2D26] divide-y divide-[#1A2620]">
            {details.map((d) => (
              <div key={d.label} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                <dt className="text-[#7D8F84]">{d.label}</dt>
                <dd className="text-[#F2F5F3] font-mono tabular-nums font-medium">{d.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {requireReason && (
          <div className="mt-4">
            <label className="block text-xs font-medium text-[#A4B5AA] mb-1.5">
              Reason (recorded in Activity Log) <span className="text-emerald-400">*</span>
            </label>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={reasonPlaceholder}
              className={textareaCls}
            />
          </div>
        )}

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => {
              setReason('');
              onCancel();
            }}
            className={btnSecondary}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy || (requireReason && !reason.trim())}
            onClick={handleConfirm}
            className={
              destructive
                ? 'inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50'
                : btnPrimary
            }
          >
            {busy ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-[min(92vw,360px)] pointer-events-none">
      {toasts.map((t) => {
        const Icon =
          t.kind === 'success'
            ? CheckCircle2
            : t.kind === 'error'
            ? XCircle
            : t.kind === 'warning'
            ? AlertTriangle
            : Info;
        const border =
          t.kind === 'success'
            ? 'border-emerald-700/70'
            : t.kind === 'error'
            ? 'border-rose-700/70'
            : t.kind === 'warning'
            ? 'border-amber-700/70'
            : 'border-[#2B3E34]';
        const iconColor =
          t.kind === 'success'
            ? 'text-emerald-400'
            : t.kind === 'error'
            ? 'text-rose-400'
            : t.kind === 'warning'
            ? 'text-amber-400'
            : 'text-[#9FB0A6]';

        return (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-lg bg-[#111815] border ${border} px-3.5 py-2.5 shadow-xl flex items-start gap-2.5`}
          >
            <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[#F2F5F3]">{t.title}</div>
              {t.detail && <div className="text-[11px] text-[#8FA096] mt-0.5 leading-snug">{t.detail}</div>}
            </div>
            <button
              onClick={() => onDismiss(t.id)}
              className="text-[#66786E] hover:text-white p-0.5 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
