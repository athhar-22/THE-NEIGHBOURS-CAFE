import React, { useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Bike,
  Calculator,
  CalendarClock,
  CreditCard,
  Eye,
  FileCheck2,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  RefreshCw,
  Settings,
  ShoppingBag,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { NavSection } from '../types/accounting';
import { useAccounting } from '../context/AccountingContext';
import { formatColomboTimeShort } from '../lib/format';
import { logout } from '../lib/auth';

interface NavItem {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'Overview' | 'Operations' | 'Banking & Cash' | 'Closing & Reports';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'Overview' },
  { id: 'boss-dashboard', label: 'Boss Dashboard', icon: Eye, group: 'Overview' },
  { id: 'daily-sales', label: 'Daily Sales', icon: ShoppingBag, group: 'Operations' },
  { id: 'income', label: 'Income', icon: TrendingUp, group: 'Operations' },
  { id: 'expenses', label: 'Expenses', icon: Receipt, group: 'Operations' },
  { id: 'card-sales', label: 'Card Sales', icon: CreditCard, group: 'Operations' },
  { id: 'pickme-sales', label: 'PickMe Sales', icon: Bike, group: 'Operations' },
  { id: 'uber-eats-sales', label: 'Uber Eats Sales', icon: Wallet, group: 'Operations' },
  { id: 'bank-transactions', label: 'Bank Transactions', icon: Landmark, group: 'Banking & Cash' },
  { id: 'bank-settlements', label: 'Bank Settlements', icon: ArrowLeftRight, group: 'Banking & Cash' },
  { id: 'cash-counting', label: 'Cash Counting', icon: Calculator, group: 'Banking & Cash' },
  { id: 'daily-summary', label: 'Daily Summary', icon: FileCheck2, group: 'Closing & Reports' },
  { id: 'previous-days', label: 'Previous Days', icon: CalendarClock, group: 'Closing & Reports' },
  { id: 'reports', label: 'Reports', icon: BarChart3, group: 'Closing & Reports' },
  { id: 'settings', label: 'Settings', icon: Settings, group: 'Closing & Reports' },
];

const GROUPS: NavItem['group'][] = ['Overview', 'Operations', 'Banking & Cash', 'Closing & Reports'];

export function Layout({
  active,
  onNavigate,
  children,
}: {
  active: NavSection;
  onNavigate: (sec: NavSection) => void;
  children: React.ReactNode;
}) {
  const {
    user,
    role,
    isBoss,
    selectedDate,
    setSelectedDate,
    isDateClosed,
    syncStatus,
    refreshFromSheets,
    retryPendingSync,
    spreadsheet,
  } = useAccounting();
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleItems = isBoss
    ? NAV_ITEMS.filter((i) =>
        ['boss-dashboard', 'previous-days', 'reports', 'daily-summary'].includes(i.id)
      )
    : NAV_ITEMS;

  const activeLabel = NAV_ITEMS.find((i) => i.id === active)?.label ?? 'Dashboard';
  const dayClosed = isDateClosed(selectedDate);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0C120F] border-r border-[#1A2620]">
      {/* Brand */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-[#1A2620] shrink-0">
        <button
          onClick={() => {
            onNavigate(isBoss ? 'boss-dashboard' : 'dashboard');
            setMobileOpen(false);
          }}
          className="flex items-center gap-2.5 text-left cursor-pointer min-w-0"
        >
          <div className="w-8 h-8 rounded-lg bg-emerald-600/20 border border-emerald-500/35 flex items-center justify-center text-emerald-400 font-display font-bold text-xs shrink-0">
            TN
          </div>
          <span className="font-display font-semibold text-sm tracking-tight text-[#F2F5F3] truncate whitespace-nowrap">
            Neighbours Cafe
          </span>
        </button>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1 text-[#8FA096] hover:text-white cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Nav links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {GROUPS.map((group) => {
          const items = visibleItems.filter((i) => i.group === group);
          if (items.length === 0) return null;
          return (
            <div key={group}>
              <div className="px-2.5 mb-1.5 text-[11px] font-medium text-[#5E7066]">
                {group}
              </div>
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  const isActive = active === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        onClick={() => {
                          onNavigate(item.id);
                          setMobileOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-2.5 h-9 rounded-lg text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          isActive
                            ? 'bg-emerald-600/15 text-emerald-400'
                            : 'text-[#9CB0A5] hover:bg-[#141E19] hover:text-[#F2F5F3]'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* Bottom Connected Account */}
      <div className="p-3 border-t border-[#1A2620] shrink-0 space-y-2.5">
        <div className="px-2.5 py-2 rounded-lg bg-[#111815] border border-[#1F2D26]">
          <div className="text-[11px] text-[#7D8F84] truncate">{spreadsheet.name}</div>
          <div className="mt-1 flex items-center justify-between text-[11px]">
            <span
              className={
                syncStatus.status === 'error'
                  ? 'text-rose-400'
                  : syncStatus.status === 'syncing'
                  ? 'text-amber-400'
                  : 'text-emerald-400'
              }
            >
              {syncStatus.status === 'syncing'
                ? 'Syncing...'
                : syncStatus.status === 'error'
                ? `${syncStatus.pendingCount || 1} pending`
                : 'Synced'}
            </span>
            <span className="text-[#6E8075] font-mono tabular-nums">
              {formatColomboTimeShort(syncStatus.lastSyncedAt)}
            </span>
          </div>
          {syncStatus.status === 'error' && (
            <button
              onClick={retryPendingSync}
              className="mt-1.5 text-[11px] text-amber-400 hover:underline cursor-pointer"
            >
              Retry sync now
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 px-2">
          <div className="min-w-0">
            <div className="text-xs font-medium text-[#E6ECE9] truncate">{user.email}</div>
            <div className="text-[11px] text-[#7D8F84]">{role}</div>
          </div>
          <button
            onClick={() => logout()}
            className="p-1.5 rounded-lg text-[#7D8F84] hover:text-rose-300 hover:bg-[#16201B] cursor-pointer shrink-0"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#090D0B] text-[#F2F5F3] flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-[248px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[264px] max-w-[82vw] h-full">{sidebarContent}</div>
          <div
            className="flex-1 bg-black/65"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean single-row top bar */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 bg-[#090D0B]/92 backdrop-blur-sm border-b border-[#1A2620] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#9CB0A5] hover:bg-[#141E19] hover:text-white cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-medium text-[#7D8F84] hidden sm:inline whitespace-nowrap">
              Accounting
            </span>
            <span className="text-[#3C4F44] hidden sm:inline" aria-hidden="true">
              /
            </span>
            <span className="text-sm font-semibold text-[#F2F5F3] truncate whitespace-nowrap">
              {activeLabel}
            </span>
            {dayClosed && (
              <span className="text-xs text-amber-400 font-medium hidden md:inline whitespace-nowrap">
                · Closed Day
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              aria-label="Active accounting date"
              className="h-9 rounded-lg bg-[#111815] border border-[#1F2D26] px-2.5 text-xs font-mono tabular-nums text-[#E6ECE9] focus:border-emerald-500 focus:outline-none"
            />
            <button
              onClick={() => refreshFromSheets(false)}
              disabled={syncStatus.status === 'syncing'}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#111815] hover:bg-[#16201B] border border-[#1F2D26] text-xs font-medium text-[#D8E1DC] cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
              title="Refresh from Google Sheets"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-emerald-400 ${syncStatus.status === 'syncing' ? 'animate-spin' : ''}`}
              />
              <span className="hidden sm:inline">Sync</span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-6 animate-view-enter">
          {children}
        </main>
      </div>
    </div>
  );
}
