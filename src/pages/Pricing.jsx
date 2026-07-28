import React, { useEffect, useState } from 'react';
import { useStore } from '../store';
import api from '../electronApi'
import { Plus, Trash2, Tag, Clock } from 'lucide-react';

export default function Pricing() {
  const { discounts, loadDiscounts } = useStore();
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

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Pricing & Discounts</h2>
        <p className="text-sm text-gray-500">Manage discount rules and view price change history.</p>
      </div>

      <div className="flex border-b border-gray-200">
        <button
          className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium ${
            activeTab === 'discounts' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
          onClick={() => setActiveTab('discounts')}
        >
          <Tag size={18} />
          Discount Rules
        </button>
        <button
          className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium ${
            activeTab === 'history' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
          onClick={() => setActiveTab('history')}
        >
          <Clock size={18} />
          Price History
        </button>
      </div>

      {activeTab === 'discounts' && (
        <div className="grid gap-6 md:grid-cols-3">
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm md:col-span-1">
            <h3 className="mb-4 text-lg font-semibold">New Discount Rule</h3>
            <form onSubmit={handleAddDiscount} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Name / Occasion</label>
                <input
                  value={discountName}
                  onChange={(e) => setDiscountName(e.target.value)}
                  placeholder="e.g. Festival Sale"
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Type</label>
                <select
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                >
                  <option value="PERCENT">Percentage (%)</option>
                  <option value="FLAT">Flat Amount (₹)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Value</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(e.target.value)}
                  placeholder={discountType === 'PERCENT' ? '10' : '500'}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Minimum Subtotal (Optional)</label>
                <input
                  type="number"
                  min="0"
                  value={minSubtotal}
                  onChange={(e) => setMinSubtotal(e.target.value)}
                  placeholder="e.g. 2000"
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <Plus size={16} />
                Add Rule
              </button>
            </form>
          </div>
          
          <div className="md:col-span-2">
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-gray-50 text-left">
                  <tr>
                    <th className="px-4 py-3 font-medium text-gray-700">Name</th>
                    <th className="px-4 py-3 font-medium text-gray-700">Details</th>
                    <th className="px-4 py-3 font-medium text-gray-700">Status</th>
                    <th className="px-4 py-3 font-medium text-gray-700">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {discounts.length === 0 ? (
                    <tr><td colSpan="4" className="p-4 text-center text-gray-500">No discount rules defined.</td></tr>
                  ) : discounts.map((d) => (
                    <tr key={d.id}>
                      <td className="px-4 py-3 font-medium text-gray-900">{d.name}</td>
                      <td className="px-4 py-3 text-gray-500">
                        {d.type === 'PERCENT' ? `${d.amount}% OFF` : `₹${d.amount} OFF`}
                        {d.min_subtotal > 0 && ` (Min ₹${d.min_subtotal})`}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => toggleDiscount(d.id, d.active)}
                          className={`rounded-full px-2 py-1 text-xs font-semibold ${
                            d.active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {d.active ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <button onClick={() => deleteDiscount(d.id)} className="text-red-500 hover:text-red-700">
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
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50 text-left">
              <tr>
                <th className="px-4 py-3 font-medium text-gray-700">Product</th>
                <th className="px-4 py-3 font-medium text-gray-700">Old Price</th>
                <th className="px-4 py-3 font-medium text-gray-700">New Price</th>
                <th className="px-4 py-3 font-medium text-gray-700">Date & Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {priceHistory.length === 0 ? (
                <tr><td colSpan="5" className="p-4 text-center text-gray-500">No price changes recorded.</td></tr>
              ) : priceHistory.map((ph) => (
                <tr key={ph.id}>
                  <td className="px-4 py-3 font-medium text-gray-900">{ph.product_name}</td>
                  <td className="px-4 py-3 text-gray-500 line-through">₹{ph.old_price.toFixed(2)}</td>
                  <td className="px-4 py-3 font-semibold text-green-600">₹{ph.new_price.toFixed(2)}</td>
                  <td className="px-4 py-3 text-gray-500">{new Date(ph.changed_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
