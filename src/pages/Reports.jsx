import React, { useEffect, useState } from 'react';
import { useStore } from '../store';
import { TrendingUp, FileText, Download, Calendar } from 'lucide-react';
import { format, subDays, startOfDay } from 'date-fns';
import api from '../electronApi'
import { useTheme } from '@mui/material';

export default function Reports() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [kpis, setKpis] = useState({ revenue: 0, invoices: 0, stockValue: 0, profit: 0, profitMargin: 0 });
  const [salesReport, setSalesReport] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [dateRange, setDateRange] = useState('7d');
  
  const loadReports = async () => {
    const kpiData = await api.getKpis();
    setKpis((prev) => ({ ...prev, ...kpiData }));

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

  // Theme helpers
  const card = `rounded-xl border shadow-sm ${isDark ? 'border-slate-700 bg-slate-800' : 'border-gray-200 bg-white'}`;
  const tableHead = isDark ? 'bg-slate-900 divide-slate-700' : 'bg-gray-50 divide-gray-200';
  const tableBody = isDark ? 'divide-slate-700' : 'divide-gray-200';
  const thCls = `px-4 py-3 text-left font-medium ${isDark ? 'text-slate-300' : 'text-gray-700'}`;
  const tdPrimary = `px-4 py-3 font-medium ${isDark ? 'text-white' : 'text-gray-900'}`;
  const tdSecondary = `px-4 py-3 ${isDark ? 'text-slate-400' : 'text-gray-600'}`;
  const emptyCell = `p-4 text-center ${isDark ? 'text-slate-500' : 'text-gray-500'}`;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>Reports &amp; Analytics</h2>
          <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>Track your shop's performance and inventory value.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className={`rounded-md border px-3 py-2 text-sm shadow-sm outline-none ${
              isDark
                ? 'border-slate-600 bg-slate-700 text-slate-100'
                : 'border-gray-300 bg-white text-gray-900'
            }`}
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

      {exportMessage && (
        <div className={`rounded-lg border px-4 py-3 text-sm ${
          isDark ? 'border-indigo-700 bg-indigo-900/30 text-indigo-300' : 'border-indigo-100 bg-indigo-50 text-indigo-700'
        }`}>
          {exportMessage}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid gap-6 md:grid-cols-4">
        <div className={`${card} p-5`}>
          <div className="flex items-center gap-3 text-emerald-600 dark:text-emerald-400">
            <div className="rounded-full bg-emerald-100 p-2 dark:bg-emerald-900/40"><TrendingUp size={24} /></div>
            <h3 className={`text-sm font-medium ${isDark ? 'text-slate-300' : 'text-gray-600'}`}>Total Revenue</h3>
          </div>
          <p className={`mt-4 text-3xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>₹{kpis.revenue.toFixed(2)}</p>
          <p className={`mt-1 text-xs ${isDark ? 'text-slate-500' : 'text-gray-500'}`}>From all completed invoices</p>
        </div>
        
        <div className={`${card} p-5`}>
          <div className="flex items-center gap-3 text-blue-600 dark:text-blue-400">
            <div className="rounded-full bg-blue-100 p-2 dark:bg-blue-900/40"><FileText size={24} /></div>
            <h3 className={`text-sm font-medium ${isDark ? 'text-slate-300' : 'text-gray-600'}`}>Total Invoices</h3>
          </div>
          <p className={`mt-4 text-3xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{kpis.invoices}</p>
          <p className={`mt-1 text-xs ${isDark ? 'text-slate-500' : 'text-gray-500'}`}>Total completed bills</p>
        </div>

        <div className={`${card} p-5`}>
          <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400">
            <div className="rounded-full bg-amber-100 p-2 dark:bg-amber-900/40"><TrendingUp size={24} /></div>
            <h3 className={`text-sm font-medium ${isDark ? 'text-slate-300' : 'text-gray-600'}`}>Gross Profit</h3>
          </div>
          <p className={`mt-4 text-3xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>₹{kpis.profit.toFixed(2)}</p>
          <p className={`mt-1 text-xs ${isDark ? 'text-slate-500' : 'text-gray-500'}`}>Revenue minus product cost</p>
        </div>

        <div className={`${card} p-5`}>
          <div className="flex items-center gap-3 text-orange-600 dark:text-orange-400">
            <div className="rounded-full bg-orange-100 p-2 dark:bg-orange-900/40"><TrendingUp size={24} /></div>
            <h3 className={`text-sm font-medium ${isDark ? 'text-slate-300' : 'text-gray-600'}`}>Inventory Value (Cost)</h3>
          </div>
          <p className={`mt-4 text-3xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>₹{kpis.stockValue.toFixed(2)}</p>
          <p className={`mt-1 text-xs ${isDark ? 'text-slate-500' : 'text-gray-500'}`}>Approx. value of available stock</p>
        </div>
      </div>

      {/* Tables */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className={`overflow-hidden rounded-xl border ${isDark ? 'border-slate-700' : 'border-gray-200'}`}>
          <div className={`border-b px-4 py-3 ${isDark ? 'border-slate-700 bg-slate-900' : 'border-gray-200 bg-gray-50'}`}>
            <h3 className={`font-semibold ${isDark ? 'text-slate-200' : 'text-gray-800'}`}>Sales Report (Date filtered)</h3>
          </div>
          <table className="min-w-full divide-y text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={thCls}>Date</th>
                <th className={thCls}>Revenue</th>
                <th className={thCls}>Cost</th>
                <th className={thCls}>Profit</th>
                <th className={thCls}>Discount</th>
                <th className={thCls}>Bills</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${tableBody}`}>
              {salesReport.length === 0 ? (
                <tr><td colSpan="6" className={emptyCell}>No sales data for this period.</td></tr>
              ) : salesReport.map((s) => (
                <tr key={s.date} className={isDark ? 'hover:bg-slate-700/50' : 'hover:bg-gray-50'}>
                  <td className={tdPrimary}>{s.date}</td>
                  <td className="px-4 py-3 text-emerald-600 dark:text-emerald-400 font-medium">₹{s.revenue.toFixed(2)}</td>
                  <td className={tdSecondary}>₹{Number(s.total_cost || 0).toFixed(2)}</td>
                  <td className={`px-4 py-3 font-medium ${Number(s.profit || 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                    ₹{Number(s.profit || 0).toFixed(2)}
                  </td>
                  <td className={tdSecondary}>₹{Number(s.total_discount || 0).toFixed(2)}</td>
                  <td className={tdSecondary}>{s.invoices_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className={`overflow-hidden rounded-xl border ${isDark ? 'border-slate-700' : 'border-gray-200'}`}>
          <div className={`border-b px-4 py-3 ${isDark ? 'border-slate-700 bg-slate-900' : 'border-gray-200 bg-gray-50'}`}>
            <h3 className={`font-semibold ${isDark ? 'text-slate-200' : 'text-gray-800'}`}>Top 10 Best Sellers (All time)</h3>
          </div>
          <table className="min-w-full divide-y text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={thCls}>Product</th>
                <th className={thCls}>Qty Sold</th>
                <th className={thCls}>Revenue</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${tableBody}`}>
              {topProducts.length === 0 ? (
                <tr><td colSpan="3" className={emptyCell}>No sales yet.</td></tr>
              ) : topProducts.map((p, idx) => (
                <tr key={idx} className={isDark ? 'hover:bg-slate-700/50' : 'hover:bg-gray-50'}>
                  <td className={tdPrimary}>{p.name}</td>
                  <td className={tdSecondary}>{p.sold_qty}</td>
                  <td className="px-4 py-3 text-emerald-600 dark:text-emerald-400 font-medium">₹{p.revenue.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
