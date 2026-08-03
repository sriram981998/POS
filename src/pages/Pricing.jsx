import React, { useEffect, useState } from 'react';
import { useStore } from '../store';
import api from '../electronApi'
import { Plus, Trash2, Tag, Clock } from 'lucide-react';
import { useTheme } from '@mui/material';

export default function Pricing() {
  const { discounts, loadDiscounts } = useStore();
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [activeTab, setActiveTab] = useState('discounts');
  const [priceHistory, setPriceHistory] = useState([]);
  
  // New Discount State
  const [discountName, setDiscountName] = useState('');
  const [discountType, setDiscountType] = useState('PERCENT');
  const [discountAmount, setDiscountAmount] = useState('');
  const [minSubtotal, setMinSubtotal] = useState('');

  useEffect(() => {
    loadDiscounts();
    if (activeTab === 'history') loadPriceHistory();
  }, [loadDiscounts, activeTab]);

  const loadPriceHistory = async () => {
    const history = await api.getPriceHistory();
    setPriceHistory(history);
  };

  const handleAddDiscount = async (e) => {
    e.preventDefault();
    if (!discountName || !discountAmount) return;
    
    await api.addDiscount({
      name: discountName,
      type: discountType,
      amount: discountAmount,
      min_subtotal: minSubtotal || 0,
      active: true
    });
    
    setDiscountName('');
    setDiscountAmount('');
    setMinSubtotal('');
    loadDiscounts();
  };

  const toggleDiscount = async (id, currentStatus) => {
    await api.toggleDiscount({ id, active: !currentStatus });
    loadDiscounts();
  };

  const deleteDiscount = async (id) => {
    if (window.confirm('Delete this discount rule?')) {
      await api.deleteDiscount(id);
      loadDiscounts();
    }
  };

  // Theme helpers
  const card = `rounded-xl border shadow-sm ${isDark ? 'border-slate-700 bg-slate-800' : 'border-gray-200 bg-white'}`;
  const input = `w-full rounded-md border px-3 py-2 text-sm outline-none transition
    ${isDark
      ? 'border-slate-600 bg-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-indigo-400'
      : 'border-gray-300 bg-white text-gray-900 focus:border-indigo-500'}`;
  const label = `mb-1 block text-sm font-medium ${isDark ? 'text-slate-300' : 'text-gray-700'}`;
  const tabBtn = (tab) =>
    `flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition ${
      activeTab === tab
        ? 'border-indigo-600 text-indigo-600'
        : isDark
          ? 'border-transparent text-slate-400 hover:text-slate-200'
          : 'border-transparent text-gray-500 hover:text-gray-700'
    }`;

  return (
    <div className="space-y-6">
      <div>
        <h2 className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>Pricing &amp; Discounts</h2>
        <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>Manage discount rules and view price change history.</p>
      </div>

      <div className={`flex border-b ${isDark ? 'border-slate-700' : 'border-gray-200'}`}>
        <button className={tabBtn('discounts')} onClick={() => setActiveTab('discounts')}>
          <Tag size={18} /> Discount Rules
        </button>
        <button className={tabBtn('history')} onClick={() => setActiveTab('history')}>
          <Clock size={18} /> Price History
        </button>
      </div>

      {activeTab === 'discounts' && (
        <div className="grid gap-6 md:grid-cols-3">
          <div className={`${card} p-5 md:col-span-1`}>
            <h3 className={`mb-4 text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>New Discount Rule</h3>
            <form onSubmit={handleAddDiscount} className="space-y-4">
              <div>
                <label className={label}>Name / Occasion</label>
                <input
                  value={discountName}
                  onChange={(e) => setDiscountName(e.target.value)}
                  placeholder="e.g. Festival Sale"
                  className={input}
                  required
                />
              </div>
              <div>
                <label className={label}>Type</label>
                <select value={discountType} onChange={(e) => setDiscountType(e.target.value)} className={input}>
                  <option value="PERCENT">Percentage (%)</option>
                  <option value="FLAT">Flat Amount (₹)</option>
                </select>
              </div>
              <div>
                <label className={label}>Value</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(e.target.value)}
                  placeholder={discountType === 'PERCENT' ? '10' : '500'}
                  className={input}
                  required
                />
              </div>
              <div>
                <label className={label}>Minimum Subtotal (Optional)</label>
                <input
                  type="number"
                  min="0"
                  value={minSubtotal}
                  onChange={(e) => setMinSubtotal(e.target.value)}
                  placeholder="e.g. 2000"
                  className={input}
                />
              </div>
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <Plus size={16} /> Add Rule
              </button>
            </form>
          </div>
          
          <div className="md:col-span-2">
            <div className={`overflow-hidden rounded-xl border ${isDark ? 'border-slate-700' : 'border-gray-200'}`}>
              <table className="min-w-full divide-y text-sm">
                <thead className={isDark ? 'bg-slate-900 divide-slate-700' : 'bg-gray-50 divide-gray-200'}>
                  <tr>
                    <th className={`px-4 py-3 text-left font-medium ${isDark ? 'text-slate-300' : 'text-gray-700'}`}>Name</th>
                    <th className={`px-4 py-3 text-left font-medium ${isDark ? 'text-slate-300' : 'text-gray-700'}`}>Details</th>
                    <th className={`px-4 py-3 text-left font-medium ${isDark ? 'text-slate-300' : 'text-gray-700'}`}>Status</th>
                    <th className={`px-4 py-3 text-left font-medium ${isDark ? 'text-slate-300' : 'text-gray-700'}`}>Actions</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDark ? 'divide-slate-700' : 'divide-gray-200'}`}>
                  {discounts.length === 0 ? (
                    <tr><td colSpan="4" className={`p-4 text-center ${isDark ? 'text-slate-500' : 'text-gray-500'}`}>No discount rules defined.</td></tr>
                  ) : discounts.map((d) => (
                    <tr key={d.id} className={isDark ? 'hover:bg-slate-700/50' : 'hover:bg-gray-50'}>
                      <td className={`px-4 py-3 font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{d.name}</td>
                      <td className={`px-4 py-3 ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>
                        {d.type === 'PERCENT' ? `${d.amount}% OFF` : `₹${d.amount} OFF`}
                        {d.min_subtotal > 0 && ` (Min ₹${d.min_subtotal})`}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => toggleDiscount(d.id, d.active)}
                          className={`rounded-full px-2 py-1 text-xs font-semibold ${
                            d.active
                              ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300'
                              : isDark ? 'bg-slate-700 text-slate-400' : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {d.active ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <button onClick={() => deleteDiscount(d.id)} className="text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300">
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'history' && (
        <div className={`overflow-hidden rounded-xl border ${isDark ? 'border-slate-700' : 'border-gray-200'}`}>
          <table className="min-w-full divide-y text-sm">
            <thead className={isDark ? 'bg-slate-900 divide-slate-700' : 'bg-gray-50 divide-gray-200'}>
              <tr>
                <th className={`px-4 py-3 text-left font-medium ${isDark ? 'text-slate-300' : 'text-gray-700'}`}>Product</th>
                <th className={`px-4 py-3 text-left font-medium ${isDark ? 'text-slate-300' : 'text-gray-700'}`}>Old Price</th>
                <th className={`px-4 py-3 text-left font-medium ${isDark ? 'text-slate-300' : 'text-gray-700'}`}>New Price</th>
                <th className={`px-4 py-3 text-left font-medium ${isDark ? 'text-slate-300' : 'text-gray-700'}`}>Date &amp; Time</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? 'divide-slate-700' : 'divide-gray-200'}`}>
              {priceHistory.length === 0 ? (
                <tr><td colSpan="5" className={`p-4 text-center ${isDark ? 'text-slate-500' : 'text-gray-500'}`}>No price changes recorded.</td></tr>
              ) : priceHistory.map((ph) => (
                <tr key={ph.id} className={isDark ? 'hover:bg-slate-700/50' : 'hover:bg-gray-50'}>
                  <td className={`px-4 py-3 font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{ph.product_name}</td>
                  <td className={`px-4 py-3 line-through ${isDark ? 'text-slate-500' : 'text-gray-400'}`}>₹{ph.old_price.toFixed(2)}</td>
                  <td className="px-4 py-3 font-semibold text-emerald-600 dark:text-emerald-400">₹{ph.new_price.toFixed(2)}</td>
                  <td className={`px-4 py-3 ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>{new Date(ph.changed_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
