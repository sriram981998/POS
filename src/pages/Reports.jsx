import React, { useEffect, useState } from 'react';
import { useStore } from '../store';
import { TrendingUp, FileText, Download, Calendar } from 'lucide-react';
import { format, subDays, startOfDay, endOfDay } from 'date-fns';
import api from '../electronApi'

export default function Reports() {
  const [kpis, setKpis] = useState({ revenue: 0, invoices: 0, stockValue: 0 });
  const [salesReport, setSalesReport] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [dateRange, setDateRange] = useState('7d');
  
  const loadReports = async () => {
    const kpiData = await api.getKpis();
    setKpis(kpiData);

    let startDate = new Date();
    if (dateRange === '7d') startDate = subDays(new Date(), 7);
    if (dateRange === '30d') startDate = subDays(new Date(), 30);
    if (dateRange === 'today') startDate = startOfDay(new Date());

    const sd = format(startDate, 'yyyy-MM-dd');
    const ed = format(new Date(), 'yyyy-MM-dd');

    const sales = await api.getSalesReport({ startDate: sd, endDate: ed });
    setSalesReport(sales);

    const top = await api.getTopProducts();
    setTopProducts(top);
  };

  useEffect(() => {
    loadReports();
  }, [dateRange]);

  const [exportMessage, setExportMessage] = useState('');

  const exportCSV = async () => {
    if (!salesReport.length) {
      setExportMessage('No sales rows available to export.')
      return;
    }

    let startDate = new Date();
    if (dateRange === '7d') startDate = subDays(new Date(), 7);
    if (dateRange === '30d') startDate = subDays(new Date(), 30);
    if (dateRange === 'today') startDate = startOfDay(new Date());

    const sd = format(startDate, 'yyyy-MM-dd');
    const ed = format(new Date(), 'yyyy-MM-dd');

    try {
      const result = await api.exportSalesReport({ startDate: sd, endDate: ed, dateRange });
      if (result.success) {
        setExportMessage(`Sales report saved to ${result.filePath}`);
      }
    } catch (err) {
      setExportMessage(err.message || 'Failed to export report.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Reports & Analytics</h2>
          <p className="text-sm text-gray-500">Track your shop's performance and inventory value.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm"
          >
            <option value="today">Today</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
          </select>
          <button onClick={exportCSV} className="flex items-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
            <Download size={16} /> Export CSV
          </button>
        </div>
      </div>
      {exportMessage && <div className="rounded-lg border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm text-indigo-700">{exportMessage}</div>}

      <div className="grid gap-6 md:grid-cols-3">
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3 text-emerald-600">
            <div className="rounded-full bg-emerald-100 p-2"><TrendingUp size={24} /></div>
            <h3 className="text-sm font-medium text-gray-600">Total Revenue</h3>
          </div>
          <p className="mt-4 text-3xl font-bold text-gray-900">₹{kpis.revenue.toFixed(2)}</p>
          <p className="mt-1 text-xs text-gray-500">From all completed invoices</p>
        </div>
        
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3 text-blue-600">
            <div className="rounded-full bg-blue-100 p-2"><FileText size={24} /></div>
            <h3 className="text-sm font-medium text-gray-600">Total Invoices</h3>
          </div>
          <p className="mt-4 text-3xl font-bold text-gray-900">{kpis.invoices}</p>
          <p className="mt-1 text-xs text-gray-500">Total completed bills</p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3 text-orange-600">
            <div className="rounded-full bg-orange-100 p-2"><TrendingUp size={24} /></div>
            <h3 className="text-sm font-medium text-gray-600">Inventory Value (Cost)</h3>
          </div>
          <p className="mt-4 text-3xl font-bold text-gray-900">₹{kpis.stockValue.toFixed(2)}</p>
          <p className="mt-1 text-xs text-gray-500">Approx. value of available stock</p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="border-b border-gray-200 bg-gray-50 px-4 py-3">
            <h3 className="font-semibold text-gray-800">Sales Report (Date filtered)</h3>
          </div>
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50 text-left">
              <tr>
                <th className="px-4 py-3 font-medium text-gray-700">Date</th>
                <th className="px-4 py-3 font-medium text-gray-700">Revenue</th>
                <th className="px-4 py-3 font-medium text-gray-700">Tax</th>
                <th className="px-4 py-3 font-medium text-gray-700">Bills</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {salesReport.length === 0 ? (
                <tr><td colSpan="4" className="p-4 text-center text-gray-500">No sales data for this period.</td></tr>
              ) : salesReport.map((s) => (
                <tr key={s.date}>
                  <td className="px-4 py-3 font-medium text-gray-900">{s.date}</td>
                  <td className="px-4 py-3 text-emerald-600 font-medium">₹{s.revenue.toFixed(2)}</td>
                  <td className="px-4 py-3 text-gray-600">₹{s.total_tax.toFixed(2)}</td>
                  <td className="px-4 py-3 text-gray-600">{s.invoices_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="border-b border-gray-200 bg-gray-50 px-4 py-3">
            <h3 className="font-semibold text-gray-800">Top 10 Best Sellers (All time)</h3>
          </div>
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50 text-left">
              <tr>
                <th className="px-4 py-3 font-medium text-gray-700">Product</th>
                <th className="px-4 py-3 font-medium text-gray-700">Qty Sold</th>
                <th className="px-4 py-3 font-medium text-gray-700">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {topProducts.length === 0 ? (
                <tr><td colSpan="3" className="p-4 text-center text-gray-500">No sales yet.</td></tr>
              ) : topProducts.map((p, idx) => (
                <tr key={idx}>
                  <td className="px-4 py-3 font-medium text-gray-900">{p.name}</td>
                  <td className="px-4 py-3 text-gray-600">{p.sold_qty}</td>
                  <td className="px-4 py-3 text-emerald-600 font-medium">₹{p.revenue.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
