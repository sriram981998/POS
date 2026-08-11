import React, { useEffect, useState } from 'react';
import { useStore } from '../store';
import { Save, UserPlus, Download, Upload, Activity, Printer, RefreshCw } from 'lucide-react';
import api from '../electronApi'
import { useTheme } from '@mui/material';

export default function Settings() {
  const { settings, saveSettings } = useStore();
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [activeTab, setActiveTab] = useState('shop');
  
  // Settings Form State
  const [shopName, setShopName] = useState('');
  const [shopAddress, setShopAddress] = useState('');
  const [shopPhone, setShopPhone] = useState('');
  const [gstin, setGstin] = useState('');
  const [invoicePrefix, setInvoicePrefix] = useState('INV-');

  // Printing Settings
  const [printerType, setPrinterType] = useState('normal');
  const [printerName, setPrinterName] = useState('');
  const [pageSize, setPageSize] = useState('A4');
  const [silentPrint, setSilentPrint] = useState(false);
  const [systemPrinters, setSystemPrinters] = useState([]);
  const [loadingPrinters, setLoadingPrinters] = useState(false);

  const [festiveWheelEnabled, setFestiveWheelEnabled] = useState(false);
  const [festiveWheelRewards, setFestiveWheelRewards] = useState('');
  const [festiveSaveMsg, setFestiveSaveMsg] = useState('');

  // Users & Security
  const [users, setUsers] = useState([]);
  const [activityLog, setActivityLog] = useState([]);

  useEffect(() => {
    setShopName(settings.shopName || '');
    setShopAddress(settings.shopAddress || '');
    setShopPhone(settings.shopPhone || '');
    setGstin(settings.gstin || '');
    setInvoicePrefix(settings.invoicePrefix || 'INV-');
    setPrinterType(settings.printerType || 'normal');
    setPrinterName(settings.printerName || '');
    setPageSize(settings.pageSize || 'A4');
    setSilentPrint(settings.silentPrint === 'true' || settings.silentPrint === true);
    setFestiveWheelEnabled(settings.festiveWheelEnabled === 'true' || settings.festiveWheelEnabled === true);
    try {
      const savedRewards = JSON.parse(settings.festiveWheelRewards || '[]');
      setFestiveWheelRewards(Array.isArray(savedRewards) ? savedRewards.join(String.fromCharCode(10)) : '');
    } catch {
      setFestiveWheelRewards('');
    }
    
    if (activeTab === 'users') loadUsers();
    if (activeTab === 'activity') loadActivity();
    if (activeTab === 'printing') loadSystemPrinters();
  }, [settings, activeTab]);

  const loadUsers = async () => setUsers(await api.getUsers());
  const loadActivity = async () => setActivityLog(await api.getActivityLog());
  const loadSystemPrinters = async () => {
    setLoadingPrinters(true);
    try {
      const printers = await api.getSystemPrinters();
      setSystemPrinters(printers || []);
    } catch (e) {
      setSystemPrinters([]);
    } finally {
      setLoadingPrinters(false);
    }
  };

  const [newUserName, setNewUserName] = useState('');
  const [newUserRole, setNewUserRole] = useState('Cashier');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [exportMessage, setExportMessage] = useState('');
  const [printSaveMsg, setPrintSaveMsg] = useState('');

  const handleSaveShopSettings = async (e) => {
    e.preventDefault();
    await saveSettings({ shopName, shopAddress, shopPhone, gstin, invoicePrefix });
    alert('Shop settings saved successfully.');
  };

  const handleSavePrintSettings = async (e) => {
    e.preventDefault();
    await saveSettings({ printerType, printerName, pageSize, silentPrint: String(silentPrint) });
    setPrintSaveMsg('Printer settings saved.');
    setTimeout(() => setPrintSaveMsg(''), 3000);
  };

  const handleSaveFestiveSettings = async (e) => {
    e.preventDefault();
    const rewards = festiveWheelRewards
      .split(String.fromCharCode(10))
      .map((reward) => reward.trim())
      .filter(Boolean);
    if (rewards.length < 2) {
      setFestiveSaveMsg('Add at least two wheel options.');
      return;
    }
    await saveSettings({
      festiveWheelEnabled: String(festiveWheelEnabled),
      festiveWheelRewards: JSON.stringify(rewards),
    });
    setFestiveSaveMsg('Festive wheel settings saved.');
    setTimeout(() => setFestiveSaveMsg(''), 3000);
  };

  const handleAddUser = async (e) => {
    e.preventDefault();
    try {
      await api.addUser({ name: newUserName.trim(), role: newUserRole, password: newUserPassword.trim() });
      setNewUserName('');
      setNewUserPassword('');
      setExportMessage('New user added successfully.');
      await loadUsers();
    } catch (err) {
      setExportMessage(err.message || 'Failed to add user.')
    }
  };

  const handleExportDatabase = async () => {
    try {
      const result = await api.exportDatabase();
      if (result.success) {
        setExportMessage(`Database exported to ${result.filePath}`);
      }
    } catch (err) {
      setExportMessage(err.message || 'Export failed.')
    }
  };

  // Theme-aware class helpers
  const card = `rounded-xl border p-6 shadow-sm ${isDark ? 'border-slate-700 bg-slate-800' : 'border-gray-200 bg-white'}`;
  const label = `mb-1 block text-sm font-medium ${isDark ? 'text-slate-300' : 'text-gray-700'}`;
  const input = `w-full rounded-md border px-3 py-2 text-sm outline-none transition
    ${isDark
      ? 'border-slate-600 bg-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-indigo-400'
      : 'border-gray-300 bg-white text-gray-900 focus:border-indigo-500'}`;
  const tabCls = (tab) =>
    `px-4 py-3 text-sm font-medium capitalize border-b-2 transition ${
      activeTab === tab
        ? 'border-indigo-600 text-indigo-600'
        : isDark
          ? 'border-transparent text-slate-400 hover:text-slate-200'
          : 'border-transparent text-gray-500 hover:text-gray-700'
    }`;

  const pageSizes = printerType === 'thermal'
    ? [
        { value: '80mm', label: '80mm Thermal (standard)' },
        { value: '58mm', label: '58mm Thermal (narrow)' },
      ]
    : [
        { value: 'A4', label: 'A4 (210 × 297 mm)' },
        { value: 'A5', label: 'A5 (148 × 210 mm)' },
        { value: 'Letter', label: 'Letter (8.5 × 11 in)' },
      ];

  const tabs = ['shop', 'printing', 'festive-wheel', 'users', 'activity', 'backup'];

  return (
    <div className="space-y-6 flex flex-col h-full">
      <div>
        <h2 className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>Settings &amp; Admin</h2>
        <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>Manage shop profile, printing, users, and backup data.</p>
      </div>

      <div className={`flex border-b ${isDark ? 'border-slate-700' : 'border-gray-200'}`}>
        {tabs.map((tab) => (
          <button key={tab} className={tabCls(tab)} onClick={() => setActiveTab(tab)}>
            {tab.replace('-', ' ')}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* ── Shop Settings ─────────────────────────────────────────────────── */}
        {activeTab === 'shop' && (
          <div className={`max-w-2xl ${card}`}>
            <h3 className={`mb-4 text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Shop Profile</h3>
            <form onSubmit={handleSaveShopSettings} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className={label}>Shop Name</label>
                  <input value={shopName} onChange={e => setShopName(e.target.value)} className={input} />
                </div>
                <div className="sm:col-span-2">
                  <label className={label}>Address</label>
                  <textarea value={shopAddress} onChange={e => setShopAddress(e.target.value)} className={input} rows="3" />
                </div>
                <div>
                  <label className={label}>Phone</label>
                  <input value={shopPhone} onChange={e => setShopPhone(e.target.value)} className={input} />
                </div>
                <div>
                  <label className={label}>GSTIN</label>
                  <input value={gstin} onChange={e => setGstin(e.target.value)} className={input} />
                </div>
                <div>
                  <label className={label}>Invoice Prefix</label>
                  <input value={invoicePrefix} onChange={e => setInvoicePrefix(e.target.value)} className={input} />
                </div>
              </div>
              <div className="mt-6">
                <button type="submit" className="flex items-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
                  <Save size={16} /> Save Changes
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ── Printing Settings ─────────────────────────────────────────────── */}
        {activeTab === 'printing' && (
          <div className="max-w-2xl space-y-6">
            <div className={card}>
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className={`text-lg font-semibold flex items-center gap-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                    <Printer size={20} /> Printer Configuration
                  </h3>
                  <p className={`text-sm mt-1 ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>
                    Configure how invoices and receipts are printed.
                  </p>
                </div>
              </div>

              <form onSubmit={handleSavePrintSettings} className="space-y-6">
                {/* Printer Type */}
                <div>
                  <label className={label}>Printer Type</label>
                  <div className="mt-2 grid grid-cols-2 gap-3">
                    {[
                      { value: 'normal', label: '🖨️ Normal (A4/A5)', desc: 'Standard inkjet or laser printer' },
                      { value: 'thermal', label: '🧾 Thermal', desc: '58mm or 80mm receipt printer' },
                    ].map(opt => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          setPrinterType(opt.value);
                          setPageSize(opt.value === 'thermal' ? '80mm' : 'A4');
                        }}
                        className={`rounded-xl border-2 p-4 text-left transition ${
                          printerType === opt.value
                            ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/30'
                            : isDark
                              ? 'border-slate-600 hover:border-slate-500'
                              : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <div className={`font-semibold text-sm ${isDark ? 'text-white' : 'text-gray-900'}`}>{opt.label}</div>
                        <div className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Printer Name */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className={label}>Printer Name</label>
                    <button
                      type="button"
                      onClick={loadSystemPrinters}
                      disabled={loadingPrinters}
                      className={`flex items-center gap-1 rounded px-2 py-1 text-xs font-medium transition ${
                        isDark ? 'text-indigo-400 hover:text-indigo-300' : 'text-indigo-600 hover:text-indigo-700'
                      }`}
                    >
                      <RefreshCw size={12} className={loadingPrinters ? 'animate-spin' : ''} />
                      {loadingPrinters ? 'Loading...' : 'Refresh'}
                    </button>
                  </div>
                  <select
                    value={printerName}
                    onChange={e => setPrinterName(e.target.value)}
                    className={input}
                  >
                    <option value="">— Use system default printer —</option>
                    {systemPrinters.map((p, i) => (
                      <option key={i} value={p.name || p.displayName || p}>
                        {p.displayName || p.name || p}
                        {p.isDefault ? ' ✓ (Default)' : ''}
                      </option>
                    ))}
                  </select>
                  {systemPrinters.length === 0 && !loadingPrinters && (
                    <p className={`mt-1 text-xs ${isDark ? 'text-slate-500' : 'text-gray-400'}`}>
                      No printers detected. Running in dev mode? Printers are only available in Electron.
                    </p>
                  )}
                </div>

                {/* Page Size */}
                <div>
                  <label className={label}>Paper Size</label>
                  <select
                    value={pageSize}
                    onChange={e => setPageSize(e.target.value)}
                    className={input}
                  >
                    {pageSizes.map(ps => (
                      <option key={ps.value} value={ps.value}>{ps.label}</option>
                    ))}
                  </select>
                </div>

                {/* Silent Print */}
                <div className={`flex items-center justify-between rounded-xl border p-4 ${
                  isDark ? 'border-slate-700 bg-slate-700/40' : 'border-gray-200 bg-gray-50'
                }`}>
                  <div>
                    <div className={`font-medium text-sm ${isDark ? 'text-white' : 'text-gray-900'}`}>Silent / Auto Print</div>
                    <div className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>
                      {silentPrint
                        ? 'Invoice prints immediately without a dialog (recommended for thermal).'
                        : 'A print dialog will appear before printing (recommended for A4).'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSilentPrint(v => !v)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      silentPrint ? 'bg-indigo-600' : isDark ? 'bg-slate-600' : 'bg-gray-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                        silentPrint ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {/* Preview */}
                <div className={`rounded-xl border p-4 text-sm ${isDark ? 'border-slate-700 bg-slate-900/50' : 'border-gray-200 bg-gray-50'}`}>
                  <div className={`font-semibold mb-2 ${isDark ? 'text-slate-300' : 'text-gray-700'}`}>Current Configuration</div>
                  <div className={`space-y-1 text-xs ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>
                    <div><span className="font-medium">Type:</span> {printerType === 'thermal' ? '🧾 Thermal Receipt' : '🖨️ Normal (A4/A5)'}</div>
                    <div><span className="font-medium">Printer:</span> {printerName || 'System Default'}</div>
                    <div><span className="font-medium">Page Size:</span> {pageSize}</div>
                    <div><span className="font-medium">Mode:</span> {silentPrint ? 'Auto / Silent' : 'Show print dialog'}</div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button type="submit" className="flex items-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
                    <Save size={16} /> Save Printer Settings
                  </button>
                  {printSaveMsg && <span className="text-sm text-emerald-600 dark:text-emerald-400">{printSaveMsg}</span>}
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ── Users ─────────────────────────────────────────────────────────── */}
        {activeTab === 'festive-wheel' && (
          <div className={`max-w-2xl ${card}`}>
            <h3 className={`mb-2 text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Festive Spin the Wheel</h3>
            <p className={`mb-6 text-sm ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>
              The wheel is shown after checkout only for bills above Rs. 2,000.
            </p>
            <form onSubmit={handleSaveFestiveSettings} className="space-y-5">
              <div className={`flex items-center justify-between rounded-xl border p-4 ${isDark ? 'border-slate-700 bg-slate-700/40' : 'border-gray-200 bg-gray-50'}`}>
                <div>
                  <div className={`font-medium text-sm ${isDark ? 'text-white' : 'text-gray-900'}`}>Enable festive wheel</div>
                  <div className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>Turn this off when the promotion is not running.</div>
                </div>
                <button
                  type="button"
                  onClick={() => setFestiveWheelEnabled((enabled) => !enabled)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${festiveWheelEnabled ? 'bg-indigo-600' : isDark ? 'bg-slate-600' : 'bg-gray-300'}`}
                  aria-pressed={festiveWheelEnabled}
                >
                  <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${festiveWheelEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
              </div>
              <div>
                <label className={label}>Wheel options</label>
                <textarea
                  value={festiveWheelRewards}
                  onChange={(e) => setFestiveWheelRewards(e.target.value)}
                  className={input}
                  rows="7"
                  placeholder="Enter one option per line"
                />
                <p className={`mt-1 text-xs ${isDark ? 'text-slate-500' : 'text-gray-500'}`}>Every option has an equal chance. Add at least two options.</p>
              </div>
              <div className="flex items-center gap-3">
                <button type="submit" className="flex items-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
                  <Save size={16} /> Save Festive Settings
                </button>
                {festiveSaveMsg && <span className="text-sm text-emerald-600 dark:text-emerald-400">{festiveSaveMsg}</span>}
              </div>
            </form>
          </div>
        )}

        {activeTab === 'users' && (
          <div className="max-w-4xl space-y-6">
            <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
              <div className={card}>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>User Accounts</h3>
                    <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>Create cashier and admin accounts for the POS.</p>
                  </div>
                </div>

                <div className={`mt-6 overflow-hidden rounded-xl border ${isDark ? 'border-slate-700' : 'border-gray-200'}`}>
                  <table className="min-w-full divide-y text-sm">
                    <thead className={isDark ? 'bg-slate-900 divide-slate-700' : 'bg-gray-50 divide-gray-200'}>
                      <tr>
                        <th className={`px-4 py-3 text-left font-medium ${isDark ? 'text-slate-300' : 'text-gray-700'}`}>Name</th>
                        <th className={`px-4 py-3 text-left font-medium ${isDark ? 'text-slate-300' : 'text-gray-700'}`}>Role</th>
                        <th className={`px-4 py-3 text-left font-medium ${isDark ? 'text-slate-300' : 'text-gray-700'}`}>Created At</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${isDark ? 'divide-slate-700' : 'divide-gray-200'}`}>
                      {users.length === 0 ? (
                        <tr><td colSpan="3" className={`p-4 text-center ${isDark ? 'text-slate-500' : 'text-gray-500'}`}>No users found.</td></tr>
                      ) : users.map(u => (
                        <tr key={u.id} className={isDark ? 'hover:bg-slate-700/50' : 'hover:bg-gray-50'}>
                          <td className={`px-4 py-3 font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{u.name}</td>
                          <td className="px-4 py-3">
                            <span className={`rounded-full px-2 py-1 text-xs font-medium ${u.role === 'Admin' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300' : 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'}`}>
                              {u.role}
                            </span>
                          </td>
                          <td className={`px-4 py-3 ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>{new Date(u.created_at).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className={card}>
                <h3 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Add New User</h3>
                <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>Create a new login account for your staff.</p>
                <form onSubmit={handleAddUser} className="mt-6 space-y-4">
                  <div>
                    <label className={label}>Name</label>
                    <input value={newUserName} onChange={e => setNewUserName(e.target.value)} className={input} placeholder="e.g. Jane Doe" required />
                  </div>
                  <div>
                    <label className={label}>Role</label>
                    <select value={newUserRole} onChange={e => setNewUserRole(e.target.value)} className={input}>
                      <option value="Cashier">Cashier</option>
                      <option value="Admin">Admin</option>
                    </select>
                  </div>
                  <div>
                    <label className={label}>Password</label>
                    <input type="password" value={newUserPassword} onChange={e => setNewUserPassword(e.target.value)} className={input} placeholder="Enter a secure password" required />
                  </div>
                  <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
                    <UserPlus size={16} /> Create User
                  </button>
                  {exportMessage && <p className="text-sm text-emerald-600 dark:text-emerald-400">{exportMessage}</p>}
                </form>
              </div>
            </div>
          </div>
        )}

        {/* ── Activity Log ──────────────────────────────────────────────────── */}
        {activeTab === 'activity' && (
          <div className="max-w-5xl">
            <h3 className={`mb-4 text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>System Activity Log</h3>
            <div className={`overflow-hidden rounded-xl border shadow-sm ${isDark ? 'border-slate-700' : 'border-gray-200'}`}>
              <table className="min-w-full divide-y text-sm">
                <thead className={isDark ? 'bg-slate-900 divide-slate-700' : 'bg-gray-50 divide-gray-200'}>
                  <tr>
                    <th className={`px-4 py-3 text-left font-medium ${isDark ? 'text-slate-300' : 'text-gray-700'}`}>Timestamp</th>
                    <th className={`px-4 py-3 text-left font-medium ${isDark ? 'text-slate-300' : 'text-gray-700'}`}>User</th>
                    <th className={`px-4 py-3 text-left font-medium ${isDark ? 'text-slate-300' : 'text-gray-700'}`}>Action</th>
                    <th className={`px-4 py-3 text-left font-medium ${isDark ? 'text-slate-300' : 'text-gray-700'}`}>Details</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDark ? 'divide-slate-700' : 'divide-gray-200'}`}>
                  {activityLog.length === 0 ? (
                    <tr><td colSpan="4" className={`p-4 text-center ${isDark ? 'text-slate-500' : 'text-gray-500'}`}>No activity recorded.</td></tr>
                  ) : activityLog.map(a => (
                    <tr key={a.id} className={isDark ? 'hover:bg-slate-700/50' : 'hover:bg-gray-50'}>
                      <td className={`px-4 py-3 whitespace-nowrap ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>{new Date(a.timestamp).toLocaleString()}</td>
                      <td className={`px-4 py-3 font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{a.user_name}</td>
                      <td className="px-4 py-3 text-indigo-600 dark:text-indigo-400 font-medium">{a.action}</td>
                      <td className={`px-4 py-3 ${isDark ? 'text-slate-400' : 'text-gray-600'}`}>{a.details || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── Backup ────────────────────────────────────────────────────────── */}
        {activeTab === 'backup' && (
          <div className="max-w-2xl space-y-6">
            <div className={card}>
              <h3 className={`mb-2 text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Backup Database</h3>
              <p className={`mb-4 text-sm ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>Export current store data to a JSON backup file.</p>
              <button onClick={handleExportDatabase} className="flex items-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">
                <Download size={16} /> Export Backup
              </button>
              {exportMessage && <p className="mt-3 text-sm text-emerald-600 dark:text-emerald-400">{exportMessage}</p>}
            </div>
            
            <div className={card}>
              <h3 className="mb-2 text-lg font-semibold text-red-600 dark:text-red-400">Restore Database</h3>
              <p className={`mb-4 text-sm ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>Upload a <code>.json</code> backup file to overwrite current data. This action cannot be undone.</p>
              <button className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-100 dark:border-red-800 dark:bg-red-900/20 dark:text-red-400 dark:hover:bg-red-900/40">
                <Upload size={16} /> Select Backup File
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
