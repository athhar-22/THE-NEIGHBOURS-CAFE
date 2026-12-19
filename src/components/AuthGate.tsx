import { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { ArrowRight, CheckCircle2, FileSpreadsheet, FolderOpen, LogOut, Plus, RefreshCw, ShieldCheck } from 'lucide-react';
import { SpreadsheetInfo } from '../types/accounting';
import {
  MASTER_WORKBOOK_NAME,
  createMasterWorkbook,
  ensureWorkbookHeadersAndFormatting,
  listDriveSpreadsheets,
  verifySpreadsheet,
} from '../lib/googleSheets';
import { btnPrimary, btnSecondary, inputCls } from './ui/Primitives';

const BACKDROP_IMG = '/src/assets/images/cafe_signin_backdrop_1797662850981.jpg';

export function GoogleSignInButton({
  label = 'Sign in with Google',
  disabled,
  onClick,
}: {
  label?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button className="gsi-material-button" disabled={disabled} onClick={onClick} type="button">
      <div className="gsi-material-button-icon">
        <svg viewBox="0 0 48 48" style={{ display: 'block' }} aria-hidden="true">
          <path
            fill="#EA4335"
            d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
          />
          <path
            fill="#4285F4"
            d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
          />
          <path
            fill="#FBBC05"
            d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
          />
          <path
            fill="#34A853"
            d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
          />
        </svg>
      </div>
      <span>{label}</span>
    </button>
  );
}

export function SignedOutLanding({
  onSignIn,
  isSigningIn,
  notice,
}: {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#090D0B] text-[#F2F5F3] grid lg:grid-cols-12">
      {/* Left: Atmospheric Luxury Espresso Bar Visual */}
      <div className="relative lg:col-span-7 hidden lg:flex flex-col justify-between p-12 overflow-hidden bg-[#0D1511]">
        {!imgFailed && (
          <img
            src={BACKDROP_IMG}
            alt="The Neighbours Cafe interior bar"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#090D0B] via-[#090D0B]/55 to-[#090D0B]/40" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-display font-bold text-sm">
            TN
          </div>
          <span className="font-display font-semibold tracking-wide text-sm text-[#F2F5F3]">
            THE NEIGHBOURS CAFE
          </span>
        </div>

        <div className="relative z-10 max-w-xl">
          <p className="text-xs font-medium text-emerald-400 tracking-wider mb-3">
            Accounting &amp; Treasury Ledger · Asia/Colombo · LKR
          </p>
          <h1 className="text-4xl font-semibold leading-tight text-[#F2F5F3] [text-wrap:balance]">
            Daily cafe accounting, reconciled directly in Google Sheets.
          </h1>
          <p className="mt-4 text-sm text-[#B2C0B8] leading-relaxed">
            Record cash sales, card terminals by bank, PickMe and Uber Eats settlements, operating
            expenses, and physical cash counts with audit-safe history and automated daily, weekly,
            monthly, and yearly financial reports.
          </p>
          <div className="mt-8 flex items-center gap-6 text-xs text-[#9AB0A3]">
            <span>Google Sheets Master Ledger</span>
            <span aria-hidden="true">·</span>
            <span>Partial Settlement Tracking</span>
            <span aria-hidden="true">·</span>
            <span>Read-Only Boss Dashboard</span>
          </div>
        </div>
      </div>

      {/* Right: Sign-In Card */}
      <div className="lg:col-span-5 flex flex-col justify-center px-6 sm:px-12 py-12 bg-[#090D0B]">
        <div className="w-full max-w-sm mx-auto">
          <div className="flex lg:hidden items-center gap-3 mb-8">
            <div className="w-9 h-9 rounded-lg bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-display font-bold text-sm">
              TN
            </div>
            <span className="font-display font-semibold text-sm">THE NEIGHBOURS CAFE</span>
          </div>

          <h2 className="text-2xl font-semibold text-[#F2F5F3]">Connect your Google account</h2>
          <p className="mt-2 text-sm text-[#8FA096] leading-relaxed">
            Sign in with an authorized Google account to access or create your master accounting
            workbook in Google Sheets and Google Drive.
          </p>

          <div className="mt-8 space-y-3">
            <GoogleSignInButton
              label={isSigningIn ? 'Connecting...' : 'Sign in with Google'}
              disabled={isSigningIn}
              onClick={onSignIn}
            />
            {notice && (
              <div className="rounded-lg bg-rose-950/50 border border-rose-800/60 px-3.5 py-2.5 text-xs text-rose-200 leading-relaxed">
                {notice}
              </div>
            )}
          </div>

          <div className="mt-8 pt-6 border-t border-[#1F2D26] space-y-3 text-xs text-[#7D8F84]">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
              <p>
                Official Google sign-in only — passwords are never requested or stored. You can
                change the connected Google account anytime from Admin Settings.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <FileSpreadsheet className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
              <p>
                All transactions, cash counts, settlements, and reports stay permanently in your
                Google Sheets workbook.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SpreadsheetSetup({
  user,
  token,
  onSelect,
  onSwitchAccount,
  onLogout,
}: {
  user: User;
  token: string;
  onSelect: (info: SpreadsheetInfo) => void;
  onSwitchAccount: () => void;
  onLogout: () => void;
}) {
  const [files, setFiles] = useState<SpreadsheetInfo[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [busy, setBusy] = useState(false);
  const [manualId, setManualId] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadFiles = async () => {
    setLoadingList(true);
    setError(null);
    try {
      const list = await listDriveSpreadsheets(token);
      setFiles(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to browse Google Drive spreadsheets.');
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    loadFiles();
  }, [token]);

  const handleCreateMaster = async () => {
    setBusy(true);
    setError(null);
    try {
      const created = await createMasterWorkbook(
        token,
        user.email ?? '',
        user.displayName ?? 'Admin'
      );
      onSelect(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create master spreadsheet.');
    } finally {
      setBusy(false);
    }
  };

  const handlePickExisting = async (file: SpreadsheetInfo) => {
    setBusy(true);
    setError(null);
    try {
      const verified = await verifySpreadsheet(token, file.id);
      await ensureWorkbookHeadersAndFormatting(
        token,
        verified.id,
        user.email ?? '',
        user.displayName ?? 'Admin',
        false
      );
      onSelect({ ...file, name: verified.name });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not verify selected spreadsheet.');
    } finally {
      setBusy(false);
    }
  };

  const handleConnectById = async () => {
    const raw = manualId.trim();
    if (!raw) return;
    // Allow pasting full URL or bare ID
    const match = raw.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    const id = match ? match[1] : raw;
    await handlePickExisting({ id, name: 'Connected Spreadsheet' });
  };

  return (
    <div className="min-h-screen bg-[#090D0B] text-[#F2F5F3] flex items-center justify-center p-6">
      <div className="w-full max-w-3xl space-y-6">
        {/* Account header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#1F2D26]">
          <div>
            <p className="text-xs text-emerald-400 font-medium">THE NEIGHBOURS CAFE</p>
            <h1 className="text-2xl font-semibold mt-1">Select your Master Google Sheet</h1>
            <p className="text-sm text-[#8FA096] mt-1">
              Connected as <span className="text-[#E6ECE9] font-medium">{user.email}</span>
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button onClick={onSwitchAccount} className={btnSecondary}>
              Change Account
            </button>
            <button onClick={onLogout} className={btnSecondary} title="Sign out">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-lg bg-rose-950/50 border border-rose-800/70 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        {/* Primary Action: Create Master Workbook */}
        <div className="rounded-xl bg-[#111815] border border-emerald-800/50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-emerald-400 text-xs font-medium mb-1">
              <CheckCircle2 className="w-4 h-4" /> Recommended for first-time setup
            </div>
            <h2 className="text-base font-semibold text-[#F2F5F3]">{MASTER_WORKBOOK_NAME}</h2>
            <p className="text-xs text-[#8FA096] mt-1 leading-relaxed">
              Automatically creates all 18 accounting tabs plus Daily Notes &amp; Config, frozen headers,
              LKR currency formatting, live Dashboard formulas, and embedded Google Sheets charts.
            </p>
          </div>
          <button onClick={handleCreateMaster} disabled={busy} className={btnPrimary}>
            <Plus className="w-4 h-4" />
            {busy ? 'Creating...' : 'Create Master Workbook'}
          </button>
        </div>

        {/* Existing Spreadsheets */}
        <div className="rounded-xl bg-[#111815] border border-[#1F2D26] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-semibold">Or connect an existing spreadsheet</h2>
            </div>
            <button onClick={loadFiles} disabled={loadingList} className="text-xs text-[#8FA096] hover:text-emerald-400 inline-flex items-center gap-1 cursor-pointer">
              <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
              Refresh list
            </button>
          </div>

          <div className="flex gap-2">
            <input
              value={manualId}
              onChange={(e) => setManualId(e.target.value)}
              placeholder="Paste Google Sheet URL or Spreadsheet ID..."
              className={inputCls}
            />
            <button onClick={handleConnectById} disabled={busy || !manualId.trim()} className={btnSecondary}>
              Connect ID
            </button>
          </div>

          <div className="border-t border-[#1F2D26] pt-3 max-h-64 overflow-y-auto divide-y divide-[#1A2620]">
            {loadingList ? (
              <div className="py-6 text-center text-xs text-[#7D8F84]">Loading spreadsheets from Google Drive...</div>
            ) : files.length === 0 ? (
              <div className="py-6 text-center text-xs text-[#7D8F84]">
                No existing spreadsheets found in this Google Drive account. Create the Master Workbook above to get started.
              </div>
            ) : (
              files.map((f) => (
                <button
                  key={f.id}
                  disabled={busy}
                  onClick={() => handlePickExisting(f)}
                  className="w-full py-3 px-2 flex items-center justify-between gap-3 text-left hover:bg-[#16201B] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#E6ECE9] truncate">{f.name}</div>
                    <div className="text-[11px] text-[#6E8075] mt-0.5 truncate">
                      {f.ownerEmail || 'Google Drive'}
                      {f.modifiedTime ? ` · Updated ${f.modifiedTime.slice(0, 10)}` : ''}
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-emerald-400 shrink-0" />
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
