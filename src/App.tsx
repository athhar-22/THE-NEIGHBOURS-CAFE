import { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { NavSection, SpreadsheetInfo } from './types/accounting';
import { getAccessToken, googleSignIn, initAuth, logout } from './lib/auth';
import { SignedOutLanding, SpreadsheetSetup } from './components/AuthGate';
import { AccountingProvider, useAccounting } from './context/AccountingContext';
import { Layout } from './components/Layout';
import { ToastStack } from './components/ui/Primitives';
import { DashboardView } from './components/views/DashboardView';
import { BossDashboardView } from './components/views/BossDashboardView';
import { DailySalesView } from './components/views/DailySalesView';
import { IncomeView } from './components/views/IncomeView';
import { ExpensesView } from './components/views/ExpensesView';
import { CardSalesView } from './components/views/CardSalesView';
import { PlatformSalesView } from './components/views/PlatformSalesView';
import { BankTransactionsView } from './components/views/BankTransactionsView';
import { BankSettlementsView } from './components/views/BankSettlementsView';
import { CashCountingView } from './components/views/CashCountingView';
import { DailySummaryView } from './components/views/DailySummaryView';
import { PreviousDaysView } from './components/views/PreviousDaysView';
import { ReportsView } from './components/views/ReportsView';
import { SettingsView } from './components/views/SettingsView';

const SHEET_STORAGE_KEY = 'neighbors_cafe_active_sheet_v1';

function loadSavedSpreadsheet(): SpreadsheetInfo | null {
  try {
    const raw = window.localStorage.getItem(SHEET_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SpreadsheetInfo;
    return parsed?.id ? parsed : null;
  } catch {
    return null;
  }
}

function saveSpreadsheet(info: SpreadsheetInfo | null) {
  try {
    if (info) {
      window.localStorage.setItem(SHEET_STORAGE_KEY, JSON.stringify(info));
    } else {
      window.localStorage.removeItem(SHEET_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function WorkspaceRouter({ onAccountChanged }: { onAccountChanged: () => void }) {
  const { isBoss, toasts, dismissToast } = useAccounting();
  const [section, setSection] = useState<NavSection>('dashboard');

  // Ensure Boss defaults to read-only Boss Dashboard
  useEffect(() => {
    if (
      isBoss &&
      !['boss-dashboard', 'previous-days', 'reports', 'daily-summary'].includes(section)
    ) {
      setSection('boss-dashboard');
    }
  }, [isBoss, section]);

  const renderView = () => {
    switch (section) {
      case 'dashboard':
        return <DashboardView onNavigate={setSection} />;
      case 'boss-dashboard':
        return <BossDashboardView onNavigate={setSection} />;
      case 'daily-sales':
        return <DailySalesView />;
      case 'income':
        return <IncomeView />;
      case 'expenses':
        return <ExpensesView />;
      case 'card-sales':
        return <CardSalesView />;
      case 'pickme-sales':
        return <PlatformSalesView platform="PickMe" />;
      case 'uber-eats-sales':
        return <PlatformSalesView platform="Uber Eats" />;
      case 'bank-transactions':
        return <BankTransactionsView />;
      case 'bank-settlements':
        return <BankSettlementsView />;
      case 'cash-counting':
        return <CashCountingView />;
      case 'daily-summary':
        return <DailySummaryView />;
      case 'previous-days':
        return <PreviousDaysView onNavigate={setSection} />;
      case 'reports':
        return <ReportsView />;
      case 'settings':
        return <SettingsView onAccountChanged={onAccountChanged} />;
      default:
        return <DashboardView onNavigate={setSection} />;
    }
  };

  return (
    <Layout active={section} onNavigate={setSection}>
      {renderView()}
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </Layout>
  );
}

export default function App() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [spreadsheet, setSpreadsheet] = useState<SpreadsheetInfo | null>(() => loadSavedSpreadsheet());

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  const handleLogin = async (selectAccount = false) => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn(selectAccount);
      setUser(result.user);
      setToken(result.accessToken);
      setNeedsAuth(false);
    } catch (err) {
      console.error('Sign in failed:', err);
      setAuthNotice('Sign-in was cancelled or blocked. Please allow pop-ups and try again.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleAccountChanged = async () => {
    const freshToken = await getAccessToken();
    if (freshToken) setToken(freshToken);
  };

  const handleSelectSheet = (info: SpreadsheetInfo) => {
    saveSpreadsheet(info);
    setSpreadsheet(info);
  };

  const handleDisconnectSheet = () => {
    saveSpreadsheet(null);
    setSpreadsheet(null);
  };

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-[#090D0B] flex flex-col items-center justify-center gap-3">
        <div className="w-9 h-9 rounded-lg border-2 border-emerald-500/30 border-t-emerald-500 animate-spin" />
        <p className="text-xs text-[#8FA096]">Initializing accounting workspace...</p>
      </div>
    );
  }

  if (needsAuth || !user || !token) {
    return (
      <SignedOutLanding
        onSignIn={() => handleLogin(false)}
        isSigningIn={isLoggingIn}
        notice={authNotice}
      />
    );
  }

  if (!spreadsheet) {
    return (
      <SpreadsheetSetup
        user={user}
        token={token}
        onSelect={handleSelectSheet}
        onSwitchAccount={() => handleLogin(true)}
        onLogout={() => logout()}
      />
    );
  }

  return (
    <AccountingProvider
      user={user}
      token={token}
      spreadsheet={spreadsheet}
      onChangeSpreadsheet={handleSelectSheet}
      onDisconnectSpreadsheet={handleDisconnectSheet}
      onAuthExpired={() => {
        setToken(null);
        setNeedsAuth(true);
        setAuthNotice('Your Google session expired. Please sign in again to resume syncing.');
      }}
    >
      <WorkspaceRouter onAccountChanged={handleAccountChanged} />
    </AccountingProvider>
  );
}
