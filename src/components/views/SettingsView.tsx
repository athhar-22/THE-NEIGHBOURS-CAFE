import { useMemo, useState } from 'react';
import { Check, Code2, Copy, Download, ExternalLink, Plus, ShieldCheck, UserPlus } from 'lucide-react';
import { useAccounting } from '../../context/AccountingContext';
import { BANKS, BankName, DEFAULT_EXPENSE_CATEGORIES, UserRole } from '../../types/accounting';
import { generateAppsScriptCode } from '../../lib/appsScriptTemplate';
import { googleSignIn, logout } from '../../lib/auth';
import { createMasterWorkbook, verifySpreadsheet } from '../../lib/googleSheets';
import { getColomboToday } from '../../lib/format';
import { ConfirmModal, Field, PageHeader, Panel, btnPrimary, btnSecondary, inputCls, selectCls } from '../ui/Primitives';

type SettingsTab = 'google' | 'balances' | 'categories' | 'users' | 'audit' | 'script';

export function SettingsView({
  onAccountChanged,
}: {
  onAccountChanged: () => void;
}) {
  const {
    user,
    token,
    spreadsheet,
    db,
    isAdmin,
    updateConfig,
    upsertUser,
    switchSpreadsheet,
    disconnectSpreadsheet,
    pushToast,
  } = useAccounting();

  const [tab, setTab] = useState<SettingsTab>('google');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  // Google account state
  const [newSheetInput, setNewSheetInput] = useState('');
  const [appsScriptUrl, setAppsScriptUrl] = useState(db.config.appsScriptUrl);
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  // Opening balances state
  const [cashInit, setCashInit] = useState(String(db.config.initialCashOpening));
  const [cashInitDate, setCashInitDate] = useState(db.config.initialCashOpeningDate || getColomboToday());
  const [bankOpenings, setBankOpenings] = useState<Record<BankName, string>>(() => ({
    'Sampath Bank': String(db.config.bankOpeningBalances['Sampath Bank'] ?? 0),
    'Commercial Bank': String(db.config.bankOpeningBalances['Commercial Bank'] ?? 0),
    'Amana Bank': String(db.config.bankOpeningBalances['Amana Bank'] ?? 0),
    'Seylan Bank': String(db.config.bankOpeningBalances['Seylan Bank'] ?? 0),
    'Other Bank': String(db.config.bankOpeningBalances['Other Bank'] ?? 0),
  }));

  // Custom expense category state
  const [newGroup, setNewGroup] = useState(Object.keys(DEFAULT_EXPENSE_CATEGORIES)[0]);
  const [newCatName, setNewCatName] = useState('');

  // Users state
  const [uEmail, setUEmail] = useState('');
  const [uName, setUName] = useState('');
  const [uRole, setURole] = useState<UserRole>('Accounts Staff');
  const [uCanClose, setUCanClose] = useState(true);

  const scriptCode = useMemo(() => generateAppsScriptCode(spreadsheet.id), [spreadsheet.id]);

  const handleVerify = async () => {
    setBusy(true);
    setVerifyMsg(null);
    try {
      const v = await verifySpreadsheet(token, spreadsheet.id);
      setVerifyMsg(`Connected & verified: "${v.name}" · ${v.sheetTitles.length} tabs detected.`);
    } catch (err) {
      setVerifyMsg(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSwitchAccount = async () => {
    setBusy(true);
    try {
      await googleSignIn(true);
      onAccountChanged();
      pushToast('success', 'Google account switched', 'Historical spreadsheet records were preserved.');
    } catch (err) {
      pushToast('error', 'Account switch cancelled', err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateNewWorkbook = async () => {
    setBusy(true);
    try {
      const created = await createMasterWorkbook(token, user.email ?? '', user.displayName ?? 'Admin');
      switchSpreadsheet(created);
      pushToast('success', 'New Master Workbook created', created.name);
    } catch (err) {
      pushToast('error', 'Creation failed', err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const handleConnectExistingId = async () => {
    const raw = newSheetInput.trim();
    if (!raw) return;
    const match = raw.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    const id = match ? match[1] : raw;
    setBusy(true);
    try {
      const v = await verifySpreadsheet(token, id);
      switchSpreadsheet({
        id: v.id,
        name: v.name,
        webViewLink: `https://docs.google.com/spreadsheets/d/${v.id}`,
      });
      setNewSheetInput('');
      pushToast('success', 'Spreadsheet connected', v.name);
    } catch (err) {
      pushToast('error', 'Could not connect', err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveOpeningBalances = async () => {
    const parsedBanks: Record<BankName, number> = {
      'Sampath Bank': Number(bankOpenings['Sampath Bank']) || 0,
      'Commercial Bank': Number(bankOpenings['Commercial Bank']) || 0,
      'Amana Bank': Number(bankOpenings['Amana Bank']) || 0,
      'Seylan Bank': Number(bankOpenings['Seylan Bank']) || 0,
      'Other Bank': Number(bankOpenings['Other Bank']) || 0,
    };
    await updateConfig(
      {
        initialCashOpening: Number(cashInit) || 0,
        initialCashOpeningDate: cashInitDate,
        bankOpeningBalances: parsedBanks,
      },
      'Updated opening cash & bank balances'
    );
  };

  const handleAddCategory = async () => {
    const name = newCatName.trim();
    if (!name) return;
    const current = structuredClone(
      db.config.customExpenseCategories && Object.keys(db.config.customExpenseCategories).length > 0
        ? db.config.customExpenseCategories
        : DEFAULT_EXPENSE_CATEGORIES
    );
    const list = current[newGroup] ?? [];
    if (list.includes(name)) {
      pushToast('warning', 'Category already exists', name);
      return;
    }
    current[newGroup] = [...list, name];
    const ok = await updateConfig({ customExpenseCategories: current }, `Added expense category: ${name}`);
    if (ok) setNewCatName('');
  };

  const handleCopyScript = async () => {
    await navigator.clipboard.writeText(scriptCode);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadScript = () => {
    const blob = new Blob([scriptCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Code.gs';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uEmail.trim()) return;
    const isNew = !db.users.some((u) => u.email.toLowerCase() === uEmail.trim().toLowerCase());
    const ok = await upsertUser(
      {
        email: uEmail.trim().toLowerCase(),
        name: uName.trim() || uEmail.trim().split('@')[0],
        role: uRole,
        canCloseDay: uRole === 'Admin' ? true : uRole === 'Accounts Staff' ? uCanClose : false,
        active: true,
        addedAt: getColomboToday(),
        addedBy: user.email ?? 'Admin',
      },
      isNew
    );
    if (ok) {
      setUEmail('');
      setUName('');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings & Administration"
        subtitle={
          isAdmin
            ? 'Manage Google Account & Spreadsheet connection, opening balances, categories, users, and audit trail'
            : 'Admin authorization is required to change Google Account, user roles, or system settings'
        }
      />

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 p-1 bg-[#111815] border border-[#1F2D26] rounded-xl w-fit">
        {(
          [
            ['google', 'Google Account'],
            ['balances', 'Opening Balances'],
            ['categories', 'Expense Categories'],
            ['users', 'Users & Roles'],
            ['script', 'Apps Script'],
            ['audit', 'Activity Log'],
          ] as Array<[SettingsTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg cursor-pointer whitespace-nowrap transition-colors ${
              tab === id ? 'bg-emerald-600 text-white' : 'text-[#8FA096] hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 1. Google Account Settings */}
      {tab === 'google' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Panel
            title="Connected Google Account"
            subtitle="Changing accounts never deletes existing spreadsheets or historical financial data"
          >
            <dl className="divide-y divide-[#1A2620] text-sm mb-5">
              <div className="py-2.5 flex justify-between gap-3">
                <dt className="text-[#8FA096]">Active Account</dt>
                <dd className="text-[#F2F5F3] font-medium truncate">{user.email}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-3">
                <dt className="text-[#8FA096]">Master Workbook</dt>
                <dd className="text-emerald-400 font-medium truncate">{spreadsheet.name}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-3">
                <dt className="text-[#8FA096]">Spreadsheet ID</dt>
                <dd className="font-mono text-xs text-[#C6D2CB] truncate">{spreadsheet.id}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-3">
                <dt className="text-[#8FA096]">Auth Method</dt>
                <dd className="text-[#C6D2CB]">Official Google Sign-In (No password stored)</dd>
              </div>
            </dl>

            <div className="flex flex-wrap gap-2.5">
              <button onClick={handleVerify} disabled={busy} className={btnSecondary}>
                <ShieldCheck className="w-4 h-4 text-emerald-400" /> Verify Permissions
              </button>
              {spreadsheet.webViewLink && (
                <a href={spreadsheet.webViewLink} target="_blank" rel="noopener noreferrer" className={btnSecondary}>
                  <ExternalLink className="w-4 h-4" /> Open Sheet
                </a>
              )}
              {isAdmin && (
                <>
                  <button onClick={handleSwitchAccount} disabled={busy} className={btnPrimary}>
                    Change Google Account
                  </button>
                  <button onClick={() => setConfirmDisconnect(true)} disabled={busy} className={btnSecondary}>
                    Disconnect
                  </button>
                </>
              )}
            </div>

            {verifyMsg && (
              <div className="mt-4 rounded-lg bg-[#0C120F] border border-[#1F2D26] px-3.5 py-2.5 text-xs text-emerald-300">
                {verifyMsg}
              </div>
            )}
          </Panel>

          <Panel
            title="Switch or Create Spreadsheet"
            subtitle="Safely reconnect to another spreadsheet without losing records"
          >
            <div className="space-y-4">
              <Field label="Connect Existing Spreadsheet URL or ID">
                <div className="flex gap-2">
                  <input
                    value={newSheetInput}
                    onChange={(e) => setNewSheetInput(e.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/..."
                    className={inputCls}
                    disabled={!isAdmin}
                  />
                  <button onClick={handleConnectExistingId} disabled={!isAdmin || busy || !newSheetInput.trim()} className={btnSecondary}>
                    Connect
                  </button>
                </div>
              </Field>
              <div className="pt-3 border-t border-[#1A2620] flex flex-wrap gap-2.5">
                <button onClick={handleCreateNewWorkbook} disabled={!isAdmin || busy} className={btnSecondary}>
                  <Plus className="w-4 h-4" /> Create New Master Workbook
                </button>
                <button onClick={disconnectSpreadsheet} disabled={!isAdmin} className={btnSecondary}>
                  Browse Google Drive Files
                </button>
              </div>
            </div>
          </Panel>
        </div>
      )}

      {/* 2. Opening Balances */}
      {tab === 'balances' && (
        <Panel title="Initial Opening Balances" subtitle="Set once for your first accounting day. Future days automatically carry forward yesterday's closing cash.">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-2xl">
            <Field label="Initial Cash Opening Date">
              <input type="date" value={cashInitDate} onChange={(e) => setCashInitDate(e.target.value)} className={inputCls} disabled={!isAdmin} />
            </Field>
            <Field label="Initial Cash-on-Hand (LKR)">
              <input type="number" step="0.01" min="0" value={cashInit} onChange={(e) => setCashInit(e.target.value)} className={inputCls} disabled={!isAdmin} />
            </Field>
            {BANKS.map((b) => (
              <Field key={b} label={`${b} Opening Balance (LKR)`}>
                <input
                  type="number"
                  step="0.01"
                  value={bankOpenings[b]}
                  onChange={(e) => setBankOpenings((prev) => ({ ...prev, [b]: e.target.value }))}
                  className={inputCls}
                  disabled={!isAdmin}
                />
              </Field>
            ))}
          </div>
          {isAdmin && (
            <div className="mt-5">
              <button onClick={handleSaveOpeningBalances} className={btnPrimary}>Save Opening Balances</button>
            </div>
          )}
        </Panel>
      )}

      {/* 3. Custom Expense Categories */}
      {tab === 'categories' && (
        <Panel title="Expense Categories" subtitle="Coffee shop defaults pre-loaded · Admins can add custom categories anytime">
          {isAdmin && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-6 items-end max-w-2xl">
              <Field label="Category Group">
                <select value={newGroup} onChange={(e) => setNewGroup(e.target.value)} className={selectCls}>
                  {Object.keys(db.config.customExpenseCategories || DEFAULT_EXPENSE_CATEGORIES).map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </Field>
              <Field label="New Category Name">
                <input value={newCatName} onChange={(e) => setNewCatName(e.target.value)} placeholder="e.g. Ice Cream" className={inputCls} />
              </Field>
              <button onClick={handleAddCategory} disabled={!newCatName.trim()} className={btnPrimary}>
                <Plus className="w-4 h-4" /> Add Category
              </button>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {Object.entries(db.config.customExpenseCategories || DEFAULT_EXPENSE_CATEGORIES).map(([grp, items]) => (
              <div key={grp} className="border-t border-[#1F2D26] pt-3">
                <h3 className="text-xs font-semibold text-emerald-400 mb-2">{grp}</h3>
                <ul className="space-y-1 text-xs text-[#C6D2CB]">
                  {items.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {/* 4. Users & Roles */}
      {tab === 'users' && (
        <div className="space-y-5">
          {isAdmin && (
            <Panel title="Add or Update Authorized User" subtitle="Roles are stored in the Users tab of your Master Google Sheet">
              <form onSubmit={handleSaveUser} className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
                <Field label="Google Email" required>
                  <input type="email" required value={uEmail} onChange={(e) => setUEmail(e.target.value)} placeholder="e.g. mhdathhar22@gmail.com" className={inputCls} />
                </Field>
                <Field label="Display Name">
                  <input value={uName} onChange={(e) => setUName(e.target.value)} placeholder="Full name" className={inputCls} />
                </Field>
                <Field label="Role">
                  <select value={uRole} onChange={(e) => setURole(e.target.value as UserRole)} className={selectCls}>
                    <option value="Admin">Admin</option>
                    <option value="Accounts Staff">Accounts Staff</option>
                    <option value="Boss">Boss (View-Only)</option>
                  </select>
                </Field>
                <label className="flex items-center gap-2 h-10 text-xs text-[#C6D2CB] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={uRole === 'Admin' ? true : uRole === 'Boss' ? false : uCanClose}
                    disabled={uRole !== 'Accounts Staff'}
                    onChange={(e) => setUCanClose(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  Can Close Day
                </label>
                <button type="submit" className={btnPrimary}>
                  <UserPlus className="w-4 h-4" /> Save User
                </button>
              </form>
            </Panel>
          )}

          <Panel title="Authorized Users" subtitle={`${db.users.length} registered user(s)`}>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#1F2D26] text-[#7D8F84]">
                    <th className="py-2 text-left font-medium">Email</th>
                    <th className="py-2 text-left font-medium">Name</th>
                    <th className="py-2 text-left font-medium">Role</th>
                    <th className="py-2 text-left font-medium">Close Day</th>
                    <th className="py-2 text-left font-medium">Added</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A2620]">
                  {db.users.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-4 text-[#7D8F84]">
                        No users listed yet — currently running with {user.email} as first-run Admin. Add team emails above.
                      </td>
                    </tr>
                  ) : (
                    db.users.map((u) => (
                      <tr key={u.email} className="hover:bg-[#151E1A]">
                        <td className="py-2.5 font-mono text-[#E6ECE9]">{u.email}</td>
                        <td className="py-2.5 text-[#C6D2CB]">{u.name}</td>
                        <td className="py-2.5 text-emerald-400 font-medium">{u.role}</td>
                        <td className="py-2.5 text-[#C6D2CB]">{u.canCloseDay ? 'Yes' : 'No'}</td>
                        <td className="py-2.5 text-[#7D8F84]">{u.addedAt}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}

      {/* 5. Google Apps Script Web App Bridge */}
      {tab === 'script' && (
        <Panel
          title="Google Apps Script Web App API (Code.gs)"
          subtitle="Deploy inside Extensions → Apps Script for optional scheduled triggers or server-locked Web App endpoints"
          action={
            <>
              <button onClick={handleCopyScript} className={btnSecondary}>
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied' : 'Copy Code.gs'}
              </button>
              <button onClick={handleDownloadScript} className={btnPrimary}>
                <Download className="w-4 h-4" /> Download Code.gs
              </button>
            </>
          }
        >
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-2.5 items-end max-w-2xl">
              <div className="flex-1 w-full">
                <Field label="Deployed Web App URL (Optional)">
                  <input
                    value={appsScriptUrl}
                    onChange={(e) => setAppsScriptUrl(e.target.value)}
                    placeholder="https://script.google.com/macros/s/.../exec"
                    className={inputCls}
                    disabled={!isAdmin}
                  />
                </Field>
              </div>
              {isAdmin && (
                <button
                  onClick={() => updateConfig({ appsScriptUrl: appsScriptUrl.trim() }, 'Updated Apps Script Web App URL')}
                  className={btnSecondary}
                >
                  Save URL
                </button>
              )}
            </div>

            <div className="rounded-lg bg-[#090D0B] border border-[#1F2D26] overflow-hidden">
              <div className="px-3.5 py-2 border-b border-[#1F2D26] flex items-center gap-2 text-xs text-[#7D8F84]">
                <Code2 className="w-3.5 h-3.5 text-emerald-400" />
                Code.gs · Pre-configured for spreadsheet {spreadsheet.id}
              </div>
              <pre className="p-4 text-[11px] font-mono text-[#B7C7BE] overflow-x-auto max-h-80 leading-relaxed">
                {scriptCode}
              </pre>
            </div>
          </div>
        </Panel>
      )}

      {/* 6. Activity Log */}
      {tab === 'audit' && (
        <Panel title="Activity Log & Audit Trail" subtitle={`${db.activityLog.length} recorded event(s)`}>
          {db.activityLog.length === 0 ? (
            <p className="text-xs text-[#7D8F84] py-4">No audit events recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#1F2D26] text-[#7D8F84]">
                    <th className="py-2 text-left font-medium">Timestamp</th>
                    <th className="py-2 text-left font-medium">User</th>
                    <th className="py-2 text-left font-medium">Action</th>
                    <th className="py-2 text-left font-medium">Transaction ID</th>
                    <th className="py-2 text-left font-medium">Previous</th>
                    <th className="py-2 text-left font-medium">New Value</th>
                    <th className="py-2 text-left font-medium">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A2620]">
                  {[...db.activityLog].sort((a, b) => b.timestamp.localeCompare(a.timestamp)).map((l) => (
                    <tr key={l.id} className="hover:bg-[#151E1A]">
                      <td className="py-2 font-mono text-[11px] text-[#7D8F84] whitespace-nowrap">{l.timestamp}</td>
                      <td className="py-2 text-[#E6ECE9] whitespace-nowrap">{l.username}</td>
                      <td className="py-2 text-emerald-400 whitespace-nowrap">{l.action}</td>
                      <td className="py-2 font-mono text-[11px] text-[#8FA096] whitespace-nowrap">{l.transactionId}</td>
                      <td className="py-2 text-[#8FA096] max-w-[140px] truncate">{l.previousValue || '—'}</td>
                      <td className="py-2 text-[#C6D2CB] max-w-[180px] truncate">{l.newValue || '—'}</td>
                      <td className="py-2 text-[#8FA096] max-w-[180px] truncate">{l.reason || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      <ConfirmModal
        open={confirmDisconnect}
        title="Disconnect Google Account?"
        description="This signs you out of the app and clears your session token from memory. Your Google Sheets workbook and historical financial records will NOT be deleted or modified."
        confirmLabel="Disconnect Safely"
        onCancel={() => setConfirmDisconnect(false)}
        onConfirm={async () => {
          setConfirmDisconnect(false);
          disconnectSpreadsheet();
          await logout();
        }}
      />
    </div>
  );
}
