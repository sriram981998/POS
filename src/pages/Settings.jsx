import React, { useEffect, useState } from 'react';
import { useStore } from '../store';
import { Save, UserPlus, Download, Upload, Activity } from 'lucide-react';
import api from '../electronApi'

export default function Settings() {
  const { settings, saveSettings } = useStore();
  const [activeTab, setActiveTab] = useState('shop');
  
  // Settings Form State
  const [shopName, setShopName] = useState('');
  const [shopAddress, setShopAddress] = useState('');
  const [shopPhone, setShopPhone] = useState('');
  const [gstin, setGstin] = useState('');
  const [invoicePrefix, setInvoicePrefix] = useState('INV-');

  // Users & Security
  const [users, setUsers] = useState([]);
  const [activityLog, setActivityLog] = useState([]);

  useEffect(() => {
    setShopName(settings.shopName || '');
    setShopAddress(settings.shopAddress || '');
    setShopPhone(settings.shopPhone || '');
    setGstin(settings.gstin || '');
    setInvoicePrefix(settings.invoicePrefix || 'INV-');
    
    if (activeTab === 'users') loadUsers();
    if (activeTab === 'activity') loadActivity();
  }, [settings, activeTab]);

  const loadUsers = async () => setUsers(await api.getUsers());
  const loadActivity = async () => setActivityLog(await api.getActivityLog());

  const [newUserName, setNewUserName] = useState('');
  const [newUserRole, setNewUserRole] = useState('Cashier');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [exportMessage, setExportMessage] = useState('');

  const handleSaveShopSettings = async (e) => {
    e.preventDefault();
    await saveSettings({
      shopName,
      shopAddress,
      shopPhone,
      gstin,
      invoicePrefix
    });
    alert('Shop settings saved successfully.');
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

  return (
    <div className="space-y-6 flex flex-col h-full">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Settings & Admin</h2>
        <p className="text-sm text-gray-500">Manage shop profile, users, and backup data.</p>
      </div>

      <div className="flex border-b border-gray-200">
        {['shop', 'users', 'activity', 'backup'].map((tab) => (
          <button
            key={tab}
            className={`px-4 py-3 text-sm font-medium capitalize border-b-2 ${
              activeTab === tab ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
            onClick={() => setActiveTab(tab)}
          >
            {tab.replace('-', ' ')}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto">
        {activeTab === 'shop' && (
          <div className="max-w-2xl rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
            <h3 className="mb-4 text-lg font-semibold">Shop Profile</h3>
            <form onSubmit={handleSaveShopSettings} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-sm font-medium text-gray-700">Shop Name</label>
                  <input value={shopName} onChange={e => setShopName(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-sm font-medium text-gray-700">Address</label>
                  <textarea value={shopAddress} onChange={e => setShopAddress(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" rows="3" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Phone</label>
                  <input value={shopPhone} onChange={e => setShopPhone(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">GSTIN</label>
                  <input value={gstin} onChange={e => setGstin(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Invoice Prefix</label>
                  <input value={invoicePrefix} onChange={e => setInvoicePrefix(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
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

        {activeTab === 'users' && (
          <div className="max-w-4xl space-y-6">
            <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
              <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-semibold">User Accounts</h3>
                    <p className="text-sm text-gray-500">Create cashier and admin accounts for the POS.</p>
                  </div>
                </div>

                <div className="mt-6 overflow-hidden rounded-xl border border-gray-200">
                  <table className="min-w-full divide-y divide-gray-200 text-sm">
                    <thead className="bg-gray-50 text-left">
                      <tr>
                        <th className="px-4 py-3 font-medium text-gray-700">Name</th>
                        <th className="px-4 py-3 font-medium text-gray-700">Role</th>
                        <th className="px-4 py-3 font-medium text-gray-700">Created At</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {users.length === 0 ? (
                        <tr><td colSpan="3" className="p-4 text-center text-gray-500">No users found.</td></tr>
                      ) : users.map(u => (
                        <tr key={u.id}>
                          <td className="px-4 py-3 font-medium text-gray-900">{u.name}</td>
                          <td className="px-4 py-3 text-gray-600">
                            <span className={`rounded-full px-2 py-1 text-xs font-medium ${u.role === 'Admin' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
                              {u.role}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-gray-500">{new Date(u.created_at).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
                <h3 className="text-lg font-semibold">Add New User</h3>
                <p className="text-sm text-gray-500">Create a new login account for your staff.</p>
                <form onSubmit={handleAddUser} className="mt-6 space-y-4">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">Name</label>
                    <input value={newUserName} onChange={e => setNewUserName(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" placeholder="e.g. Jane Doe" required />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">Role</label>
                    <select value={newUserRole} onChange={e => setNewUserRole(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm">
                      <option value="Cashier">Cashier</option>
                      <option value="Admin">Admin</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">Password</label>
                    <input type="password" value={newUserPassword} onChange={e => setNewUserPassword(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" placeholder="Enter a secure password" required />
                  </div>
                  <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
                    <UserPlus size={16} /> Create User
                  </button>
                  {exportMessage && <p className="text-sm text-emerald-700">{exportMessage}</p>}
                </form>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'activity' && (
          <div className="max-w-5xl">
            <h3 className="mb-4 text-lg font-semibold">System Activity Log</h3>
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-gray-50 text-left">
                  <tr>
                    <th className="px-4 py-3 font-medium text-gray-700">Timestamp</th>
                    <th className="px-4 py-3 font-medium text-gray-700">User</th>
                    <th className="px-4 py-3 font-medium text-gray-700">Action</th>
                    <th className="px-4 py-3 font-medium text-gray-700">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {activityLog.length === 0 ? (
                    <tr><td colSpan="4" className="p-4 text-center text-gray-500">No activity recorded.</td></tr>
                  ) : activityLog.map(a => (
                    <tr key={a.id}>
                      <td className="px-4 py-3 text-gray-500 whitespace-nowrap">{new Date(a.timestamp).toLocaleString()}</td>
                      <td className="px-4 py-3 font-medium text-gray-900">{a.user_name}</td>
                      <td className="px-4 py-3 text-indigo-600 font-medium">{a.action}</td>
                      <td className="px-4 py-3 text-gray-600">{a.details || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'backup' && (
          <div className="max-w-2xl space-y-6">
            <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
              <h3 className="mb-2 text-lg font-semibold">Backup Database</h3>
              <p className="mb-4 text-sm text-gray-500">Export current store data to a JSON backup file.</p>
              <button onClick={handleExportDatabase} className="flex items-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">
                <Download size={16} /> Export Backup
              </button>
              {exportMessage && <p className="mt-3 text-sm text-emerald-700">{exportMessage}</p>}
            </div>
            
            <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
              <h3 className="mb-2 text-lg font-semibold text-red-600">Restore Database</h3>
              <p className="mb-4 text-sm text-gray-500">Upload a `.json` backup file to overwrite current data. This action cannot be undone.</p>
              <button className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-100">
                <Upload size={16} /> Select Backup File
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
