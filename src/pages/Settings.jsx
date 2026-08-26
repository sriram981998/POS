import React, { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { Save, UserPlus, Download, Upload, Activity, Printer, RefreshCw, Plus, Trash2, KeyRound } from 'lucide-react';
import api from '../electronApi'
import {
  Box, Card, CardContent, Typography, TextField, Button, Switch, Slider,
  Chip, IconButton, Grid, Divider, LinearProgress, Tooltip, Stack
} from '@mui/material';
import { Delete as DeleteIcon, Add as AddIcon, Casino, Campaign, SettingsSuggest, Undo, Preview } from '@mui/icons-material';
import { DEFAULT_NORMAL_TEMPLATE, DEFAULT_THERMAL_TEMPLATE, DEFAULT_WHATSAPP_TEMPLATE } from '../printing/templates';

// Preset variables available inside print & WhatsApp templates
const TEMPLATE_VARIABLES = [
  { tag: '{{shopName}}', desc: 'Shop name from the Shop Profile tab' },
  { tag: '{{shopAddress}}', desc: 'Shop address' },
  { tag: '{{shopPhone}}', desc: 'Shop phone number' },
  { tag: '{{gstin}}', desc: 'GSTIN (empty when not set in Shop Profile)' },
  { tag: '{{invoiceNo}}', desc: 'Full invoice number, e.g. INV-0042' },
  { tag: '{{date}}', desc: 'Bill date and time' },
  { tag: '{{customerName}}', desc: 'Customer name ("Walk-in" when none)' },
  { tag: '{{customerPhone}}', desc: 'Customer phone (empty when none)' },
  { tag: '{{cashier}}', desc: 'Logged-in user who created the bill' },
  { tag: '{{subtotal}}', desc: 'Amount before discount' },
  { tag: '{{discount}}', desc: 'Discount amount' },
  { tag: '{{total}}', desc: 'Final payable amount' },
  { tag: '{{paymentMode}}', desc: 'Payment method — cash / card / upi' },
  { tag: '{{paymentModeUpper}}', desc: 'Payment method in CAPITALS — CASH / CARD / UPI' },
];

const TEMPLATE_BLOCKS = [
  { tag: '{{#items}} … {{/items}}', desc: 'Repeats everything inside it once per billed item' },
  { tag: '{{name}}', desc: 'Inside items — item name' },
  { tag: '{{qty}}', desc: 'Inside items — quantity sold' },
  { tag: '{{price}}', desc: 'Inside items — unit price' },
  { tag: '{{total}}', desc: 'Inside items — line total (qty × price)' },
  { tag: '{{itemIndex}}', desc: 'Inside items — serial number 1, 2, 3…' },
  { tag: '{{#if hasDiscount}} … {{/if}}', desc: 'Shown only when a discount was applied' },
  { tag: '{{#if customerPhone}} … {{/if}}', desc: 'Shown only when the customer gave a phone number' },
  { tag: '{{#if gstin}} … {{/if}}', desc: 'Shown only when GSTIN is set' },
  { tag: '{{#if isRealCustomer}} … {{/if}}', desc: 'Shown only for named customers (not Walk-in)' },
];
import { useTheme } from '@mui/material';

export default function Settings() {
  const { settings, saveSettings, currentUser, loadProducts, loadDiscounts, loadSettings } = useStore();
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
  const [festiveWheelRewards, setFestiveWheelRewards] = useState([]);
  const [festiveWheelCounter, setFestiveWheelCounter] = useState(0);
  const [festiveWheelMaxCounter, setFestiveWheelMaxCounter] = useState(100);
  const [festiveWheelHVThreshold, setFestiveWheelHVThreshold] = useState(0);
  const [festiveWheelDailyReset, setFestiveWheelDailyReset] = useState(false);
  const [festiveMinAmount, setFestiveMinAmount] = useState('2000');
  const [festiveStartDate, setFestiveStartDate] = useState('');
  const [festiveEndDate, setFestiveEndDate] = useState('');
  const [festiveSaveMsg, setFestiveSaveMsg] = useState('');

  // Users & Security
  const [users, setUsers] = useState([]);
  const [activityLog, setActivityLog] = useState([]);

  // Template editors
  const [normalTemplate, setNormalTemplate] = useState('');
  const [thermalTemplate, setThermalTemplate] = useState('');
  const [whatsappTemplate, setWhatsappTemplate] = useState('');
  const [templatesMsg, setTemplatesMsg] = useState('');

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
    setFestiveMinAmount(settings.festiveMinAmount || '2000');
    setFestiveStartDate(settings.festiveStartDate || '');
    setFestiveEndDate(settings.festiveEndDate || '');
    setFestiveWheelCounter(parseInt(settings.festiveWheelCounter || '0', 10));
    setFestiveWheelMaxCounter(parseInt(settings.festiveWheelMaxCounter || '100', 10));
    setFestiveWheelHVThreshold(parseInt(settings.festiveWheelHVThreshold || '0', 10));
    setFestiveWheelDailyReset(settings.festiveWheelDailyReset === 'true' || settings.festiveWheelDailyReset === true);
    setNormalTemplate(settings.invoiceTemplateHtml || DEFAULT_NORMAL_TEMPLATE);
    setThermalTemplate(settings.thermalTemplateHtml || DEFAULT_THERMAL_TEMPLATE);
    setWhatsappTemplate(settings.whatsappTemplate || DEFAULT_WHATSAPP_TEMPLATE);
    try {
      const raw = settings.festiveWheelRewards;
      let parsed = [];
      if (raw) {
        if (Array.isArray(raw)) {
          parsed = raw;
        } else {
          try {
            parsed = JSON.parse(raw);
          } catch {
            const lines = raw.trim().split('\n').filter(l => l.trim());
            parsed = lines.map(line => {
              const [name, prob, highValue] = line.split('|').map(s => s.trim());
              return { name, prob: parseFloat(prob) || 0, highValue: highValue === 'true' };
            });
          }
        }
      }
      setFestiveWheelRewards(Array.isArray(parsed) && parsed.length ? parsed : [
        { name: '10% Discount', prob: 0.35, highValue: false },
        { name: '₹200 Voucher', prob: 0.25, highValue: false },
        { name: 'Free Gift', prob: 0.20, highValue: false },
        { name: '15% Off Next', prob: 0.15, highValue: false },
        { name: '₹500 Cash Off', prob: 0.05, highValue: true }
      ]);
    } catch {
      setFestiveWheelRewards([]);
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

  // Restore (backup) state
  const restoreFileRef = useRef(null);
  const [restoring, setRestoring] = useState(false);

  // PIN reset state
  const [resetTarget, setResetTarget] = useState(null);
  const [resetAdminUsername, setResetAdminUsername] = useState('');
  const [resetAdminPassword, setResetAdminPassword] = useState('');
  const [resetNewPin, setResetNewPin] = useState('');
  const [resetError, setResetError] = useState('');
  const isAdmin = currentUser?.role === 'Admin';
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
    if (!Array.isArray(festiveWheelRewards) || festiveWheelRewards.length < 2) {
      setFestiveSaveMsg('Add at least two wheel options.');
      return;
    }
    // Normalize prob and auto-compute highValue (prob < 0.25 = high value)
    const rewardsToSave = festiveWheelRewards.map(r => ({
      name: r.name ? r.name.trim() : 'Reward',
      prob: Number(r.prob) || 0,
      highValue: (Number(r.prob) || 0) < 0.25
    }));
    await saveSettings({
      festiveWheelEnabled: String(festiveWheelEnabled),
      festiveMinAmount,
      festiveStartDate,
      festiveEndDate,
      festiveWheelCounter: String(festiveWheelCounter),
      festiveWheelMaxCounter: String(festiveWheelMaxCounter),
      festiveWheelHVThreshold: String(festiveWheelHVThreshold),
      festiveWheelDailyReset: String(festiveWheelDailyReset),
      festiveWheelLastResetDate: festiveWheelDailyReset ? (settings.festiveWheelLastResetDate || new Date().toISOString().slice(0, 10)) : '',
      festiveWheelRewards: JSON.stringify(rewardsToSave),
    });
    setFestiveSaveMsg('Festive wheel settings saved.');
    setTimeout(() => setFestiveSaveMsg(''), 3000);
  };
  
  const updateReward = (index, field, value) => {
    const newRewards = [...festiveWheelRewards];
    newRewards[index] = { ...newRewards[index], [field]: value };
    setFestiveWheelRewards(newRewards);
  };
  const addReward = () => setFestiveWheelRewards([...festiveWheelRewards, { name: '', prob: 0.1 }]);
  const removeReward = (index) => setFestiveWheelRewards(festiveWheelRewards.filter((_, i) => i !== index));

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

  const handleRestoreClick = () => restoreFileRef.current?.click();

  const handleRestoreFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!window.confirm('Restoring will OVERWRITE all current data with the backup. This cannot be undone. Continue?')) return;
    setRestoring(true);
    setExportMessage('');
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      await api.importDatabase(bytes);
      setExportMessage('Database restored successfully. Reloading data…');
      await Promise.all([loadProducts?.(), loadDiscounts?.(), loadSettings?.()]);
      setExportMessage('Database restored successfully.');
    } catch (err) {
      setExportMessage(err.message || 'Restore failed.')
    } finally {
      setRestoring(false);
    }
  };

  const openResetPin = (user) => {
    setResetTarget(user);
    setResetAdminUsername(currentUser?.name || '');
    setResetAdminPassword('');
    setResetNewPin('');
    setResetError('');
  };

  const handleResetPin = async (e) => {
    e.preventDefault();
    setResetError('');
    try {
      await api.resetUserPin({
        userId: resetTarget.id,
        adminUsername: resetAdminUsername.trim(),
        adminPassword: resetAdminPassword,
        newPin: resetNewPin.trim(),
      });
      setExportMessage(`PIN reset for ${resetTarget.name}.`);
      setResetTarget(null);
    } catch (err) {
      setResetError(err.message || 'Failed to reset PIN.');
    }
  };

  const handleSaveTemplates = async (e) => {
    e.preventDefault();
    try {
      // Store nothing custom when the editor matches the built-in default,
      // so future improvements to defaults keep applying.
      const effective = (value, fallback) => (!value.trim() || value.trim() === String(fallback).trim() ? '' : value);
      await saveSettings({
        invoiceTemplateHtml: effective(normalTemplate, DEFAULT_NORMAL_TEMPLATE),
        thermalTemplateHtml: effective(thermalTemplate, DEFAULT_THERMAL_TEMPLATE),
        whatsappTemplate: effective(whatsappTemplate, DEFAULT_WHATSAPP_TEMPLATE),
      });
      setTemplatesMsg('Templates saved. They will be used from the next print or WhatsApp message.');
    } catch (err) {
      setTemplatesMsg(err.message || 'Failed to save templates.');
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

  const tabs = ['shop', 'printing', 'templates', 'festive-wheel', 'users', 'activity', 'backup'];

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

        {/* ── Templates ─────────────────────────────────────────────────────── */}
        {activeTab === 'templates' && (
          <form onSubmit={handleSaveTemplates} className="max-w-4xl space-y-6">
            <div className={card}>
              <h3 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Print &amp; Message Templates</h3>
              <p className={`mt-1 text-sm ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>
                Templates are plain text — <strong>no HTML needed</strong>. Each editor shows the template
                currently in use; edit it like a document and press Save. Formatting rules:
              </p>
              <ul className={`mt-2 list-disc pl-5 text-xs space-y-0.5 ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>
                <li><code>== Text</code> — centred heading (use for the shop name line)</li>
                <li><code>--</code> on its own line — divider rule</li>
                <li><code>**text**</code> — bold (print templates only)</li>
                <li>Blank line — vertical spacing · Emojis can be typed anywhere</li>
                <li>“Use default” reloads the built-in template; saving an unchanged default keeps it built-in.</li>
              </ul>
            </div>

            {/* Preset variables reference */}
            <div className={card}>
              <h4 className={`mb-1 font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>📋 Preset Variables</h4>
              <p className={`mb-3 text-xs ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>
                Type these exactly where you want the value to appear. Works in all three templates.
              </p>
              <div className="grid gap-x-8 gap-y-1 sm:grid-cols-2">
                {TEMPLATE_VARIABLES.map((v) => (
                  <div key={v.tag} className="flex gap-2 text-xs">
                    <code className={`shrink-0 font-mono ${isDark ? 'text-indigo-300' : 'text-indigo-600'}`}>{v.tag}</code>
                    <span className={isDark ? 'text-slate-400' : 'text-gray-500'}>— {v.desc}</span>
                  </div>
                ))}
              </div>
              <h5 className={`mb-1 mt-4 text-xs font-bold uppercase tracking-wide ${isDark ? 'text-slate-300' : 'text-gray-600'}`}>Item loop &amp; conditional blocks</h5>
              <div className="grid gap-x-8 gap-y-1 sm:grid-cols-2">
                {TEMPLATE_BLOCKS.map((b) => (
                  <div key={b.tag} className="flex gap-2 text-xs">
                    <code className={`shrink-0 font-mono ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>{b.tag}</code>
                    <span className={isDark ? 'text-slate-400' : 'text-gray-500'}>— {b.desc}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Normal print */}
            <div className={card}>
              <div className="flex items-center justify-between mb-2">
                <h4 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>🖨️ Normal Printer Invoice (A4/A5/Letter)</h4>
                <button type="button" onClick={() => setNormalTemplate(DEFAULT_NORMAL_TEMPLATE)} className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
                  Use default
                </button>
              </div>
              <p className={`mb-3 text-xs ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>
                Just type lines as they should appear on the bill. Use the rules and variables above.
                Test with one bill after saving.
              </p>
              <textarea
                value={normalTemplate}
                onChange={(e) => setNormalTemplate(e.target.value)}
                rows={16}
                spellCheck={false}
                placeholder="Edit the invoice template above."
                className={`${input} font-mono text-xs`}
              />
            </div>

            {/* Thermal print */}
            <div className={card}>
              <div className="flex items-center justify-between mb-2">
                <h4 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>🧾 Thermal Receipt (58mm/80mm)</h4>
                <button type="button" onClick={() => setThermalTemplate(DEFAULT_THERMAL_TEMPLATE)} className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
                  Use default
                </button>
              </div>
              <p className={`mb-3 text-xs ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>
                Same rules as above. Keep lines short so nothing is cut off by the paper width.
                Paper width is handled automatically from your Printing tab page-size setting.
              </p>
              <textarea
                value={thermalTemplate}
                onChange={(e) => setThermalTemplate(e.target.value)}
                rows={16}
                spellCheck={false}
                placeholder="Edit the receipt template above."
                className={`${input} font-mono text-xs`}
              />
            </div>

            {/* WhatsApp */}
            <div className={card}>
              <div className="flex items-center justify-between mb-2">
                <h4 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>💬 WhatsApp Invoice Message</h4>
                <button type="button" onClick={() => setWhatsappTemplate(DEFAULT_WHATSAPP_TEMPLATE)} className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
                  Use default
                </button>
              </div>
              <p className={`mb-3 text-xs ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>
                Plain message sent to the customer. Type emojis directly — add, remove or replace them freely.
                WhatsApp styling: <code>*bold*</code>, <code>_italic_</code>, <code>~strikethrough~</code>.
                Sent only when “Send invoice to WhatsApp” is ticked at billing.
              </p>
              <textarea
                value={whatsappTemplate}
                onChange={(e) => setWhatsappTemplate(e.target.value)}
                rows={14}
                spellCheck={false}
                placeholder="Edit the message template above."
                className={`${input} text-sm`}
              />
            </div>

            <div className="flex items-center gap-3 pb-4">
              <button type="submit" className="flex items-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
                <Save size={16} /> Save Templates
              </button>
              {templatesMsg && <span className={`text-sm ${/fail|error/i.test(templatesMsg) ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}`}>{templatesMsg}</span>}
            </div>
          </form>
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

        {activeTab === 'festive-wheel' && (
          <Box sx={{ maxWidth: 860 }}>
            {/* Header */}
            <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider', mb: 2.5, overflow: 'visible' }}>
              <CardContent sx={{ py: 2, px: 3, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Box sx={{ width: 44, height: 44, borderRadius: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: festiveWheelEnabled ? 'primary.light' : 'action.hover', fontSize: 22 }}>
                    🎡
                  </Box>
                  <Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Typography variant="h6" fontWeight={700}>Festive Spin the Wheel</Typography>
                      <Chip label={festiveWheelEnabled ? 'Active' : 'Off'} size="small" color={festiveWheelEnabled ? 'success' : 'default'} variant="outlined" sx={{ fontWeight: 700, fontSize: 10, height: 22, '& .MuiChip-label': { px: 1 } }} />
                    </Box>
                    <Typography variant="caption" color="text.secondary">Configure prizes, chances, eligibility, and campaign limits.</Typography>
                  </Box>
                </Box>
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <Button
                    variant="outlined"
                    size="small"
                    startIcon={<Preview />}
                    onClick={async () => {
                      try {
                        const apiBase = import.meta.env.VITE_BACKEND_URL || `http://${window.location.hostname}:5174`;
                        const resp = await fetch(`${apiBase}/wheel-source`);
                        let html = await resp.text();
                        const rewardsJson = JSON.stringify(festiveWheelRewards.map(r => ({
                          name: r.name || 'Reward', prob: Number(r.prob) || 0, highValue: (Number(r.prob) || 0) < 0.25
                        })));
                        const inject = `<script>window.__WHEEL_ITEMS__=${rewardsJson};window.__WHEEL_HV_THRESHOLD__=${parseInt(festiveWheelHVThreshold) || 0};window.__WHEEL_SPIN_COUNT__=${parseInt(festiveWheelCounter) || 0};<\/script>`;
                        html = html.replace('</head>', inject + '</head>');
                        window.open(URL.createObjectURL(new Blob([html], { type: 'text/html' })), '_blank', 'width=440,height=750');
                      } catch (e) {
                        const apiBase = import.meta.env.VITE_BACKEND_URL || `http://${window.location.hostname}:5174`;
                        window.open(`${apiBase}/wheel`, '_blank', 'width=440,height=750');
                      }
                    }}
                  >
                    Preview
                  </Button>
                  <Switch checked={festiveWheelEnabled} onChange={() => setFestiveWheelEnabled(v => !v)} color="primary" />
                </Stack>
              </CardContent>
            </Card>

            <form onSubmit={handleSaveFestiveSettings}>
              {/* Eligibility */}
              <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider', mb: 2.5 }}>
                <CardContent sx={{ py: 2.5, px: 3 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                    <Campaign fontSize="small" color="action" />
                    <Typography variant="subtitle2" fontWeight={700}>Eligibility</Typography>
                  </Box>
                  <Grid container spacing={2}>
                    <Grid item xs={12} sm={4}>
                      <TextField fullWidth size="small" type="number" label="Minimum Invoice (₹)" value={festiveMinAmount} onChange={e => setFestiveMinAmount(e.target.value)} placeholder="2000" inputProps={{ min: 0 }} />
                    </Grid>
                    <Grid item xs={12} sm={4}>
                      <TextField fullWidth size="small" type="date" label="Start Date" value={festiveStartDate} onChange={e => setFestiveStartDate(e.target.value)} InputLabelProps={{ shrink: true }} />
                    </Grid>
                    <Grid item xs={12} sm={4}>
                      <TextField fullWidth size="small" type="date" label="End Date" value={festiveEndDate} onChange={e => setFestiveEndDate(e.target.value)} InputLabelProps={{ shrink: true }} />
                    </Grid>
                  </Grid>
                </CardContent>
              </Card>

              {/* Wheel Rewards */}
              <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider', mb: 2.5 }}>
                <CardContent sx={{ py: 2.5, px: 3 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Casino fontSize="small" color="action" />
                      <Typography variant="subtitle2" fontWeight={700}>Wheel Rewards &amp; Chances</Typography>
                    </Box>
                    <Chip
                      label={`${Math.round(festiveWheelRewards.reduce((s, r) => s + (Number(r.prob) || 0), 0) * 100)} / 100`}
                      size="small"
                      color={Math.abs(festiveWheelRewards.reduce((s, r) => s + (Number(r.prob) || 0), 0) - 1) < 0.011 ? 'success' : 'error'}
                      sx={{ fontWeight: 700, fontFamily: 'monospace', minWidth: 70 }}
                    />
                  </Box>

                  {/* Visual proportion bar */}
                  <Box sx={{ display: 'flex', height: 10, borderRadius: 5, overflow: 'hidden', mb: 2.5, bgcolor: 'action.hover' }}>
                    {festiveWheelRewards.map((reward, i) => {
                      const pct = (Number(reward.prob) || 0) * 100;
                      const WHEEL_COLORS = ['#e11d48', '#059669', '#7c3aed', '#d97706', '#0284c7', '#db2777', '#ea580c', '#4f46e5'];
                      return pct > 0 ? (
                        <Tooltip key={i} title={`${reward.name}: ${pct}%`} arrow placement="top">
                          <Box sx={{ width: `${pct}%`, bgcolor: WHEEL_COLORS[i % WHEEL_COLORS.length], transition: 'width 0.3s' }} />
                        </Tooltip>
                      ) : null;
                    })}
                  </Box>

                  <Stack spacing={1.5}>
                    {festiveWheelRewards.map((reward, index) => {
                      const isHighVal = (Number(reward.prob) || 0) < 0.25;
                      const pct = Math.round((Number(reward.prob) || 0) * 100);
                      const WHEEL_COLORS = ['#e11d48', '#059669', '#7c3aed', '#d97706', '#0284c7', '#db2777', '#ea580c', '#4f46e5'];
                      const color = WHEEL_COLORS[index % WHEEL_COLORS.length];
                      return (
                        <Box key={index} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 1.5, borderRadius: 1.5, border: '1px solid', borderColor: 'divider', transition: 'border-color 0.2s', '&:hover': { borderColor: 'primary.main' } }}>
                          <Box sx={{ width: 5, height: 36, borderRadius: 3, bgcolor: color, flexShrink: 0 }} />
                          <TextField
                            size="small"
                            value={reward.name || ''}
                            onChange={(e) => updateReward(index, 'name', e.target.value)}
                            placeholder="Reward name"
                            required
                            sx={{ flex: 1, '& .MuiOutlinedInput-root': { fontSize: 13, fontWeight: 600 }, '& fieldset': { border: 'none' } }}
                            inputProps={{ style: { padding: '6px 8px' } }}
                          />
                          <TextField
                            size="small"
                            type="number"
                            value={pct || ''}
                            onChange={(e) => updateReward(index, 'prob', Math.min(99, Math.max(1, parseInt(e.target.value) || 0)) / 100)}
                            required
                            inputProps={{ min: 1, max: 99, style: { textAlign: 'center', fontWeight: 700, fontSize: 13, padding: '6px 4px' } }}
                            sx={{ width: 65, '& .MuiOutlinedInput-root': { fontSize: 13 }, '& fieldset': { borderRadius: 1 } }}
                          />
                          <Typography variant="caption" color="text.secondary" sx={{ mr: 0.5 }}>%</Typography>
                          {isHighVal ? (
                            <Chip label="★ HV" size="small" color="warning" variant="outlined" sx={{ fontWeight: 700, fontSize: 10, height: 24, '& .MuiChip-label': { px: 0.8 } }} />
                          ) : (
                            <Chip label="Common" size="small" variant="outlined" sx={{ fontSize: 10, height: 24, color: 'text.secondary', '& .MuiChip-label': { px: 0.8 } }} />
                          )}
                          <IconButton size="small" onClick={() => removeReward(index)} sx={{ color: 'error.main', '&:hover': { bgcolor: 'error.light', color: 'error.contrastText' } }}>
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Box>
                      );
                    })}
                  </Stack>

                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 2 }}>
                    <Button size="small" startIcon={<AddIcon />} onClick={addReward} sx={{ fontWeight: 600 }}>
                      Add Reward
                    </Button>
                    <Typography variant="caption" color="text.secondary">
                      Rewards &lt; 25% chance are automatically <strong>High Value</strong>.
                    </Typography>
                  </Box>
                </CardContent>
              </Card>

              {/* Campaign Limits */}
              <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider', mb: 3 }}>
                <CardContent sx={{ py: 2.5, px: 3 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2.5 }}>
                    <SettingsSuggest fontSize="small" color="action" />
                    <Typography variant="subtitle2" fontWeight={700}>Campaign Limits</Typography>
                  </Box>
                  <Grid container spacing={3}>
                    {/* Spin Counter */}
                    <Grid item xs={12} sm={6}>
                      <Box sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: 'background.default' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5 }}>
                          <Typography variant="caption" fontWeight={600} color="text.secondary">SPIN COUNTER</Typography>
                          <Typography variant="caption" fontWeight={700} color="primary.main" sx={{ fontFamily: 'monospace' }}>
                            {festiveWheelCounter} / {festiveWheelMaxCounter}
                          </Typography>
                        </Box>
                        <Box sx={{ position: 'relative', mb: 2 }}>
                          {festiveWheelHVThreshold > 0 && festiveWheelMaxCounter > 0 && (
                            <Box sx={{ position: 'absolute', top: 0, left: `${Math.min(100, (festiveWheelHVThreshold / Math.max(1, festiveWheelMaxCounter)) * 100)}%`, width: 2, height: 8, bgcolor: 'warning.main', zIndex: 1, borderRadius: 1 }} title={`HV eligible after spin ${festiveWheelHVThreshold}`} />
                          )}
                          <LinearProgress
                            variant="determinate"
                            value={Math.min(100, Math.round((festiveWheelCounter / Math.max(1, festiveWheelMaxCounter)) * 100))}
                            sx={{ height: 8, borderRadius: 4, bgcolor: 'action.hover', '& .MuiLinearProgress-bar': { borderRadius: 4 } }}
                          />
                        </Box>
                        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-end' }}>
                          <TextField size="small" type="number" label="Max Spins" value={festiveWheelMaxCounter} onChange={e => setFestiveWheelMaxCounter(parseInt(e.target.value) || 100)} inputProps={{ min: 1 }} sx={{ flex: 1 }} />
                          <Tooltip title="Reset counter to 0">
                            <IconButton size="small" onClick={() => setFestiveWheelCounter(0)} color="error" sx={{ border: '1px solid', borderColor: 'error.light' }}>
                              <Undo fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </Box>
                      </Box>
                    </Grid>

                    {/* High Value Threshold + Daily Reset */}
                    <Grid item xs={12} sm={6}>
                      <Box sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: 'background.default' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                          <Typography variant="caption" fontWeight={600} color="text.secondary">HIGH VALUE UNLOCK</Typography>
                          <Typography variant="caption" color="text.secondary">
                            after spin {festiveWheelHVThreshold}
                          </Typography>
                        </Box>
                        <Slider
                          size="small"
                          value={festiveWheelHVThreshold}
                          onChange={(_, v) => setFestiveWheelHVThreshold(Math.min(festiveWheelMaxCounter, Math.max(0, v)))}
                          min={0}
                          max={festiveWheelMaxCounter}
                          valueLabelDisplay="auto"
                          valueLabelFormat={v => v === 0 ? 'Always eligible' : `After spin ${v}`}
                          sx={{ color: 'warning.main', '& .MuiSlider-thumb': { width: 16, height: 16 }, '& .MuiSlider-track': { border: 'none' } }}
                        />
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: -0.5 }}>
                          <Typography variant="caption" color="text.secondary">0 (always)</Typography>
                          <Typography variant="caption" color="text.secondary">{festiveWheelMaxCounter}</Typography>
                        </Box>

                        <Divider sx={{ my: 2 }} />

                        {/* Daily Reset */}
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <Box>
                            <Typography variant="caption" fontWeight={600}>Reset daily</Typography>
                            <Typography variant="caption" display="block" color="text.secondary" sx={{ fontSize: 11 }}>Counter resets each day</Typography>
                          </Box>
                          <Switch size="small" checked={festiveWheelDailyReset} onChange={() => setFestiveWheelDailyReset(v => !v)} color="primary" />
                        </Box>
                      </Box>
                    </Grid>
                  </Grid>
                </CardContent>
              </Card>

              {/* Save */}
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Button type="submit" variant="contained" size="medium" startIcon={<Save />} sx={{ fontWeight: 600, px: 4 }}>
                  Save Festive Settings
                </Button>
                {festiveSaveMsg && (
                  <Chip icon={<span style={{ width: 6, height: 6, borderRadius: '50%', background: '#22c55e', display: 'inline-block' }} />} label={festiveSaveMsg} size="small" color="success" variant="outlined" sx={{ fontWeight: 600 }} />
                )}
              </Box>
            </form>
          </Box>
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
                        {isAdmin && <th className={`px-4 py-3 text-right font-medium ${isDark ? 'text-slate-300' : 'text-gray-700'}`}>Actions</th>}
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${isDark ? 'divide-slate-700' : 'divide-gray-200'}`}>
                      {users.length === 0 ? (
                        <tr><td colSpan={isAdmin ? 4 : 3} className={`p-4 text-center ${isDark ? 'text-slate-500' : 'text-gray-500'}`}>No users found.</td></tr>
                      ) : users.map(u => (
                        <tr key={u.id} className={isDark ? 'hover:bg-slate-700/50' : 'hover:bg-gray-50'}>
                          <td className={`px-4 py-3 font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{u.name}</td>
                          <td className="px-4 py-3">
                            <span className={`rounded-full px-2 py-1 text-xs font-medium ${u.role === 'Admin' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300' : 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'}`}>
                              {u.role}
                            </span>
                          </td>
                          <td className={`px-4 py-3 ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>{new Date(u.created_at).toLocaleString()}</td>
                          {isAdmin && (
                            <td className="px-4 py-3 text-right">
                              <button
                                onClick={() => openResetPin(u)}
                                className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-600 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
                              >
                                <KeyRound size={13} /> Reset PIN
                              </button>
                            </td>
                          )}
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
              <p className={`mb-4 text-sm ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>Export current store data to a single <code>.sqlite</code> database file — safe to copy, email or keep offline.</p>
              <button onClick={handleExportDatabase} className="flex items-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">
                <Download size={16} /> Export Backup
              </button>
              {exportMessage && <p className="mt-3 text-sm text-emerald-600 dark:text-emerald-400">{exportMessage}</p>}
            </div>
            
            <div className={card}>
              <h3 className="mb-2 text-lg font-semibold text-red-600 dark:text-red-400">Restore Database</h3>
              <p className={`mb-4 text-sm ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>Upload a <code>.sqlite</code> backup file (legacy <code>.json</code> also accepted) to overwrite current data. This action cannot be undone.</p>
              <input ref={restoreFileRef} type="file" accept=".sqlite,.db,.json,application/x-sqlite3,application/json" className="hidden" onChange={handleRestoreFile} />
              <button
                onClick={handleRestoreClick}
                disabled={restoring}
                className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-100 disabled:opacity-50 dark:border-red-800 dark:bg-red-900/20 dark:text-red-400 dark:hover:bg-red-900/40"
              >
                <Upload size={16} /> {restoring ? 'Restoring…' : 'Select Backup File'}
              </button>
              {exportMessage && <p className={`mt-3 text-sm ${/fail|invalid|error/i.test(exportMessage) ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}`}>{exportMessage}</p>}
            </div>
          </div>
        )}

        {/* ── Reset PIN Modal ─────────────────────────────────────────────── */}
        {resetTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setResetTarget(null)}>
            <form
              onSubmit={handleResetPin}
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-md space-y-4 rounded-xl border p-6 shadow-xl ${isDark ? 'border-slate-700 bg-slate-800' : 'border-gray-200 bg-white'}`}
            >
              <div>
                <h3 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                  Reset PIN — {resetTarget.name}
                </h3>
                <p className={`mt-1 text-sm ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>
                  Confirm your admin password and choose a new 4–8 digit PIN.
                </p>
              </div>
              <div>
                <label className={label}>Admin Username</label>
                <input value={resetAdminUsername} onChange={(e) => setResetAdminUsername(e.target.value)} className={input} required />
              </div>
              <div>
                <label className={label}>Admin Password</label>
                <input type="password" value={resetAdminPassword} onChange={(e) => setResetAdminPassword(e.target.value)} className={input} placeholder="Your admin password" required />
              </div>
              <div>
                <label className={label}>New PIN</label>
                <input
                  type="password"
                  inputMode="numeric"
                  value={resetNewPin}
                  onChange={(e) => setResetNewPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                  className={input}
                  placeholder="4–8 digits"
                  pattern="\d{4,8}"
                  required
                />
              </div>
              {resetError && <p className="text-sm text-red-600 dark:text-red-400">{resetError}</p>}
              <div className="flex justify-end gap-3 pt-1">
                <button type="button" onClick={() => setResetTarget(null)} className={`rounded-md border px-4 py-2 text-sm font-semibold ${isDark ? 'border-slate-600 text-slate-300 hover:bg-slate-700' : 'border-gray-300 text-gray-700 hover:bg-gray-100'}`}>
                  Cancel
                </button>
                <button type="submit" className="flex items-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
                  <KeyRound size={15} /> Reset PIN
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
