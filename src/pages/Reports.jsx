import React, { useEffect, useState } from 'react';
import { TrendingUp, FileText, Download, Calendar, RefreshCw, WalletCards } from 'lucide-react';
import { format, subDays, startOfDay } from 'date-fns';
import api from '../electronApi';
import { useTheme } from '@mui/material';
import * as XLSX from 'xlsx-js-style';

export default function Reports() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [kpis, setKpis] = useState({ revenue: 0, invoices: 0, stockValue: 0, profit: 0, profitMargin: 0 });
  const [reportData, setReportData] = useState({ sales: [], products: [], categories: [], stock: [], billing: [], payments: [] });
  const [dateRange, setDateRange] = useState('7d');
  const [customStartDate, setCustomStartDate] = useState(format(subDays(new Date(), 7), 'yyyy-MM-dd'));
  const [customEndDate, setCustomEndDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [showKpis, setShowKpis] = useState(true);
  const [reportSections, setReportSections] = useState({ sales: true, products: true, categories: true, stock: true, billing: true, payments: true });
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [columnVisibility, setColumnVisibility] = useState({
    sales: { revenue: true, total_cost: true, profit: true, total_discount: true, invoices_count: true },
    products: { category: true, qty_sold: true, revenue: true, total_cost: true, profit: true },
    categories: { qty_sold: true, revenue: true, total_cost: true, profit: true, bills: true },
    stock: { stock_qty: true, cost_price: true, selling_price: true, stock_value: true },
  });

  const getDateBounds = () => {
    let startDate = new Date();
    let endDate = new Date();

    if (dateRange === '7d') startDate = subDays(new Date(), 7);
    else if (dateRange === '30d') startDate = subDays(new Date(), 30);
    else if (dateRange === 'today') startDate = startOfDay(new Date());
    else if (dateRange === 'custom') {
      startDate = customStartDate ? new Date(customStartDate) : subDays(new Date(), 7);
      endDate = customEndDate ? new Date(customEndDate) : new Date();
    }

    return {
      startDate: format(startDate, 'yyyy-MM-dd'),
      endDate: format(endDate, 'yyyy-MM-dd'),
    };
  };

  const loadReports = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const { startDate: sd, endDate: ed } = getDateBounds();
      const kpiData = await api.getKpis({ startDate: sd, endDate: ed });
      setKpis((prev) => ({ ...prev, ...kpiData }));
      const nextData = { sales: [], products: [], categories: [], stock: [], billing: [], payments: [] };
      const types = Object.keys(reportSections).filter((type) => reportSections[type]);
      const rows = await Promise.all(types.map((reportType) => api.getReportData({ reportType, startDate: sd, endDate: ed })));
      types.forEach((type, index) => { nextData[type] = rows[index]; });
      setReportData(nextData);
    } catch (err) {
      setLoadError(err.message || 'Could not load reports. Please refresh and try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, [dateRange, customStartDate, customEndDate, reportSections]);

  const [exportMessage, setExportMessage] = useState('');

  const exportExcel = async () => {
    try {
      const { startDate: sd, endDate: ed } = getDateBounds();
      const wb = XLSX.utils.book_new();
      const headerStyle = {
        fill: { fgColor: { rgb: 'FF4F46E5' } },
        font: { bold: true, color: { rgb: 'FFFFFFFF' }, size: 11 },
        alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
        border: { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } }
      };
      const cellStyle = {
        border: { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } },
        alignment: { horizontal: 'left', vertical: 'center' }
      };
      const numberStyle = {
        ...cellStyle,
        alignment: { horizontal: 'right', vertical: 'center' },
        numFmt: '#,##0.00'
      };
      
      let hasData = false;

      if (reportSections.sales && reportData.sales.length > 0) {
        hasData = true;
        const keys = Object.keys(columnVisibility.sales).filter(k => columnVisibility.sales[k]);
        const header = ["Date", ...keys.map(k => k.replace('_', ' ').toUpperCase())];
        const rows = reportData.sales.map(row => [
          row.date,
          ...keys.map(k => Number(row[k] || 0))
        ]);
        const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
        ws['!cols'] = [{ wch: 12 }, ...keys.map(() => ({ wch: 14 }))];
        Object.keys(ws).filter(k => k[0] !== '!').forEach(cell => {
          const isHeader = cell[1] === '1';
          ws[cell].s = isHeader ? headerStyle : (cell[0] !== 'A' ? numberStyle : cellStyle);
        });
        XLSX.utils.book_append_sheet(wb, ws, "Sales");
      }

      if (reportSections.products && reportData.products.length > 0) {
        hasData = true;
        const keys = Object.keys(columnVisibility.products).filter(k => columnVisibility.products[k]);
        const header = ["Product", ...keys.map(k => k.replace('_', ' ').toUpperCase())];
        const rows = reportData.products.map(row => [
          row.product_name,
          ...keys.map(k => typeof row[k] === 'number' ? row[k] : row[k])
        ]);
        const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
        ws['!cols'] = [{ wch: 25 }, ...keys.map(() => ({ wch: 14 }))];
        Object.keys(ws).filter(k => k[0] !== '!').forEach(cell => {
          const isHeader = cell[1] === '1';
          ws[cell].s = isHeader ? headerStyle : (cell[0] !== 'A' ? numberStyle : cellStyle);
        });
        XLSX.utils.book_append_sheet(wb, ws, "Products");
      }

      if (reportSections.categories && reportData.categories.length > 0) {
        hasData = true;
        const keys = Object.keys(columnVisibility.categories).filter(k => columnVisibility.categories[k]);
        const header = ["Category", ...keys.map(k => k.replace('_', ' ').toUpperCase())];
        const rows = reportData.categories.map(row => [
          row.category,
          ...keys.map(k => typeof row[k] === 'number' ? row[k] : row[k])
        ]);
        const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
        ws['!cols'] = [{ wch: 20 }, ...keys.map(() => ({ wch: 14 }))];
        Object.keys(ws).filter(k => k[0] !== '!').forEach(cell => {
          const isHeader = cell[1] === '1';
          ws[cell].s = isHeader ? headerStyle : (cell[0] !== 'A' ? numberStyle : cellStyle);
        });
        XLSX.utils.book_append_sheet(wb, ws, "Categories");
      }

      if (reportSections.stock && reportData.stock.length > 0) {
        hasData = true;
        const keys = Object.keys(columnVisibility.stock).filter(k => columnVisibility.stock[k]);
        const header = ["Product", "Category", ...keys.map(k => k.replace('_', ' ').toUpperCase())];
        const rows = reportData.stock.map(row => [
          row.product_name, row.category,
          ...keys.map(k => typeof row[k] === 'number' ? row[k] : row[k])
        ]);
        const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
        ws['!cols'] = [{ wch: 25 }, { wch: 15 }, ...keys.map(() => ({ wch: 14 }))];
        Object.keys(ws).filter(k => k[0] !== '!').forEach(cell => {
          const isHeader = cell[1] === '1';
          ws[cell].s = isHeader ? headerStyle : (cell[0] !== 'A' && cell[0] !== 'B' ? numberStyle : cellStyle);
        });
        XLSX.utils.book_append_sheet(wb, ws, "Stock");
      }

      if (reportSections.billing && reportData.billing.length > 0) {
        hasData = true;
        const header = ["Bill", "Date", "Customer", "Payment", "Subtotal", "Discount", "Total", "Cashier"];
        const rows = reportData.billing.map(row => [
          `#${row.id}`, row.created_at, row.customer_name || 'Walk-in', row.payment_mode || 'Unspecified',
          Number(row.subtotal || 0), Number(row.discount || 0), Number(row.total || 0), row.created_by || ''
        ]);
        const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
        ws['!cols'] = [{ wch: 10 }, { wch: 15 }, { wch: 20 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 15 }];
        Object.keys(ws).filter(k => k[0] !== '!').forEach(cell => {
          const isHeader = cell[1] === '1';
          const isNumeric = ['E', 'F', 'G'].includes(cell[0]);
          ws[cell].s = isHeader ? headerStyle : (isNumeric ? numberStyle : cellStyle);
        });
        XLSX.utils.book_append_sheet(wb, ws, "Billing Register");
      }

      if (reportSections.payments && reportData.payments.length > 0) {
        hasData = true;
        const header = ["Payment Method", "Bills", "Revenue", "Discount"];
        const rows = reportData.payments.map(row => [
          row.payment_mode, row.bills, Number(row.revenue || 0), Number(row.discount || 0)
        ]);
        const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
        ws['!cols'] = [{ wch: 18 }, { wch: 12 }, { wch: 12 }, { wch: 12 }];
        Object.keys(ws).filter(k => k[0] !== '!').forEach(cell => {
          const isHeader = cell[1] === '1';
          ws[cell].s = isHeader ? headerStyle : (cell[0] !== 'A' ? numberStyle : cellStyle);
        });
        XLSX.utils.book_append_sheet(wb, ws, "Payments");
      }

      if (!hasData) {
        setExportMessage('No data available to export based on current selections.');
        return;
      }

      const filename = `Report_${dateRange === 'custom' ? `${sd}_to_${ed}` : dateRange}_${format(new Date(), 'yyyyMMdd_HHmm')}.xlsx`;
      XLSX.writeFile(wb, filename);
      setExportMessage(`Report exported as ${filename}`);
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
      <div className="space-y-4">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>Reports &amp; Analytics</h2>
            <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>Build reports from sales, products, categories, and stock data.</p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:gap-3">
            <div className="min-w-[220px]">
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Date range</label>
              <select
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value)}
                className={`w-full rounded-md border px-3 py-2 text-sm shadow-sm outline-none ${
                  isDark
                    ? 'border-slate-600 bg-slate-700 text-slate-100'
                    : 'border-gray-300 bg-white text-gray-900'
                }`}
              >
                <option value="today">Today</option>
                <option value="7d">Last 7 Days</option>
                <option value="30d">Last 30 Days</option>
                <option value="custom">Custom Range</option>
              </select>
            </div>

            <button onClick={loadReports} disabled={loading} className={`inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm font-semibold disabled:opacity-60 ${isDark ? 'border-slate-600 text-slate-200 hover:bg-slate-700' : 'border-gray-300 text-gray-700 hover:bg-gray-50'}`}>
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> {loading ? 'Loading' : 'Refresh'}
            </button>
            <button onClick={exportExcel} className="inline-flex items-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">
              <Download size={16} /> Export Excel
            </button>
          </div>
        </div>

        {dateRange === 'custom' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col text-sm text-slate-600 dark:text-slate-300">
              Start date
              <input
                type="date"
                value={customStartDate}
                max={customEndDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className={`mt-1 rounded-md border px-3 py-2 text-sm outline-none ${
                  isDark
                    ? 'border-slate-600 bg-slate-700 text-slate-100'
                    : 'border-gray-300 bg-white text-gray-900'
                }`}
              />
            </label>
            <label className="flex flex-col text-sm text-slate-600 dark:text-slate-300">
              End date
              <input
                type="date"
                value={customEndDate}
                min={customStartDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className={`mt-1 rounded-md border px-3 py-2 text-sm outline-none ${
                  isDark
                    ? 'border-slate-600 bg-slate-700 text-slate-100'
                    : 'border-gray-300 bg-white text-gray-900'
                }`}
              />
            </label>
          </div>
        )}
      </div>

      {exportMessage && (
        <div className={`rounded-lg border px-4 py-3 text-sm ${
          isDark ? 'border-indigo-700 bg-indigo-900/30 text-indigo-300' : 'border-indigo-100 bg-indigo-50 text-indigo-700'
        }`}>
          {exportMessage}
        </div>
      )}

      {loadError && (
        <div className={`rounded-lg border px-4 py-3 text-sm ${isDark ? 'border-red-800 bg-red-900/30 text-red-300' : 'border-red-200 bg-red-50 text-red-700'}`}>
          {loadError}
        </div>
      )}

      {/* KPI Cards */}
      {showKpis && (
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
      )}

      <div className={`${card} p-5`}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className={`font-semibold ${isDark ? 'text-slate-200' : 'text-gray-800'}`}>Report Builder</h3>
            <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>Select report sources and field visibility for the generated report.</p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={reportSections.sales}
              onChange={(e) => setReportSections((prev) => ({ ...prev, sales: e.target.checked }))}
              className="h-4 w-4"
            />
            Sales Report
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={reportSections.products}
              onChange={(e) => setReportSections((prev) => ({ ...prev, products: e.target.checked }))}
              className="h-4 w-4"
            />
            Product Performance
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={reportSections.categories}
              onChange={(e) => setReportSections((prev) => ({ ...prev, categories: e.target.checked }))}
              className="h-4 w-4"
            />
            Category Performance
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={reportSections.stock}
              onChange={(e) => setReportSections((prev) => ({ ...prev, stock: e.target.checked }))}
              className="h-4 w-4"
            />
            Stock Summary
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={reportSections.billing}
              onChange={(e) => setReportSections((prev) => ({ ...prev, billing: e.target.checked }))}
              className="h-4 w-4"
            />
            Billing Register
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={reportSections.payments}
              onChange={(e) => setReportSections((prev) => ({ ...prev, payments: e.target.checked }))}
              className="h-4 w-4"
            />
            Payment Summary
          </label>
        </div>

        {reportSections.sales && (
          <div className="mt-4">
            <div className="text-sm font-semibold mb-2">Sales Fields</div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(columnVisibility.sales).map(([key, value]) => (
                <label key={key} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={value}
                    onChange={(e) => setColumnVisibility((prev) => ({
                      ...prev,
                      sales: { ...prev.sales, [key]: e.target.checked }
                    }))}
                    className="h-4 w-4"
                  />
                  {key.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                </label>
              ))}
            </div>
          </div>
        )}

        {reportSections.products && (
          <div className="mt-4">
            <div className="text-sm font-semibold mb-2">Product Fields</div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(columnVisibility.products).map(([key, value]) => (
                <label key={key} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={value}
                    onChange={(e) => setColumnVisibility((prev) => ({
                      ...prev,
                      products: { ...prev.products, [key]: e.target.checked }
                    }))}
                    className="h-4 w-4"
                  />
                  {key.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                </label>
              ))}
            </div>
          </div>
        )}

        {reportSections.categories && (
          <div className="mt-4">
            <div className="text-sm font-semibold mb-2">Category Fields</div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(columnVisibility.categories).map(([key, value]) => (
                <label key={key} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={value}
                    onChange={(e) => setColumnVisibility((prev) => ({
                      ...prev,
                      categories: { ...prev.categories, [key]: e.target.checked }
                    }))}
                    className="h-4 w-4"
                  />
                  {key.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                </label>
              ))}
            </div>
          </div>
        )}

        {reportSections.stock && (
          <div className="mt-4">
            <div className="text-sm font-semibold mb-2">Stock Fields</div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(columnVisibility.stock).map(([key, value]) => (
                <label key={key} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={value}
                    onChange={(e) => setColumnVisibility((prev) => ({
                      ...prev,
                      stock: { ...prev.stock, [key]: e.target.checked }
                    }))}
                    className="h-4 w-4"
                  />
                  {key.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                </label>
              ))}
            </div>
          </div>
        )}

      </div>

      {/* Tables */}
      <div className="grid gap-6">
        {reportSections.sales && (
          <div className={`overflow-hidden rounded-xl border ${isDark ? 'border-slate-700' : 'border-gray-200'}`}>
            <div className={`border-b px-4 py-3 ${isDark ? 'border-slate-700 bg-slate-900' : 'border-gray-200 bg-gray-50'}`}>
              <h3 className={`font-semibold ${isDark ? 'text-slate-200' : 'text-gray-800'}`}>Sales Report</h3>
            </div>
            <table className="min-w-full divide-y text-sm">
              <thead className={tableHead}>
                <tr>
                  <th className={thCls}>Date</th>
                  {columnVisibility.sales.revenue && <th className={thCls}>Revenue</th>}
                  {columnVisibility.sales.total_cost && <th className={thCls}>Cost</th>}
                  {columnVisibility.sales.profit && <th className={thCls}>Profit</th>}
                  {columnVisibility.sales.total_discount && <th className={thCls}>Discount</th>}
                  {columnVisibility.sales.invoices_count && <th className={thCls}>Bills</th>}
                </tr>
              </thead>
              <tbody className={`divide-y ${tableBody}`}>
                {reportData.sales.length === 0 ? (
                  <tr><td colSpan={1 + Object.values(columnVisibility.sales).filter(Boolean).length} className={emptyCell}>No sales data for this period.</td></tr>
                ) : reportData.sales.map((s) => (
                  <tr key={s.date} className={isDark ? 'hover:bg-slate-700/50' : 'hover:bg-gray-50'}>
                    <td className={tdPrimary}>{s.date}</td>
                    {columnVisibility.sales.revenue && <td className="px-4 py-3 text-emerald-600 dark:text-emerald-400 font-medium">₹{s.revenue.toFixed(2)}</td>}
                    {columnVisibility.sales.total_cost && <td className={tdSecondary}>₹{Number(s.total_cost || 0).toFixed(2)}</td>}
                    {columnVisibility.sales.profit && <td className={`px-4 py-3 font-medium ${Number(s.profit || 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                      ₹{Number(s.profit || 0).toFixed(2)}
                    </td>}
                    {columnVisibility.sales.total_discount && <td className={tdSecondary}>₹{Number(s.total_discount || 0).toFixed(2)}</td>}
                    {columnVisibility.sales.invoices_count && <td className={tdSecondary}>{s.invoices_count}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {reportSections.products && (
          <div className={`overflow-hidden rounded-xl border ${isDark ? 'border-slate-700' : 'border-gray-200'}`}>
            <div className={`border-b px-4 py-3 ${isDark ? 'border-slate-700 bg-slate-900' : 'border-gray-200 bg-gray-50'}`}>
              <h3 className={`font-semibold ${isDark ? 'text-slate-200' : 'text-gray-800'}`}>Product Performance</h3>
            </div>
            <table className="min-w-full divide-y text-sm">
              <thead className={tableHead}>
                <tr>
                  <th className={thCls}>Product</th>
                  {columnVisibility.products.category && <th className={thCls}>Category</th>}
                  {columnVisibility.products.qty_sold && <th className={thCls}>Qty Sold</th>}
                  {columnVisibility.products.revenue && <th className={thCls}>Revenue</th>}
                  {columnVisibility.products.total_cost && <th className={thCls}>Cost</th>}
                  {columnVisibility.products.profit && <th className={thCls}>Profit</th>}
                </tr>
              </thead>
              <tbody className={`divide-y ${tableBody}`}>
                {reportData.products.length === 0 ? (
                  <tr><td colSpan={1 + Object.values(columnVisibility.products).filter(Boolean).length} className={emptyCell}>No product data for this period.</td></tr>
                ) : reportData.products.map((item, idx) => (
                  <tr key={`${item.product_name}-${idx}`} className={isDark ? 'hover:bg-slate-700/50' : 'hover:bg-gray-50'}>
                    <td className={tdPrimary}>{item.product_name}</td>
                    {columnVisibility.products.category && <td className={tdSecondary}>{item.category}</td>}
                    {columnVisibility.products.qty_sold && <td className={tdSecondary}>{item.qty_sold}</td>}
                    {columnVisibility.products.revenue && <td className="px-4 py-3 text-emerald-600 dark:text-emerald-400 font-medium">₹{item.revenue.toFixed(2)}</td>}
                    {columnVisibility.products.total_cost && <td className={tdSecondary}>₹{item.total_cost.toFixed(2)}</td>}
                    {columnVisibility.products.profit && <td className={`px-4 py-3 font-medium ${Number(item.profit || 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                      ₹{item.profit.toFixed(2)}
                    </td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {reportSections.categories && (
          <div className={`overflow-hidden rounded-xl border ${isDark ? 'border-slate-700' : 'border-gray-200'}`}>
            <div className={`border-b px-4 py-3 ${isDark ? 'border-slate-700 bg-slate-900' : 'border-gray-200 bg-gray-50'}`}>
              <h3 className={`font-semibold ${isDark ? 'text-slate-200' : 'text-gray-800'}`}>Category Performance</h3>
            </div>
            <table className="min-w-full divide-y text-sm">
              <thead className={tableHead}>
                <tr>
                  <th className={thCls}>Category</th>
                  {columnVisibility.categories.qty_sold && <th className={thCls}>Qty Sold</th>}
                  {columnVisibility.categories.revenue && <th className={thCls}>Revenue</th>}
                  {columnVisibility.categories.total_cost && <th className={thCls}>Cost</th>}
                  {columnVisibility.categories.profit && <th className={thCls}>Profit</th>}
                  {columnVisibility.categories.bills && <th className={thCls}>Bills</th>}
                </tr>
              </thead>
              <tbody className={`divide-y ${tableBody}`}>
                {reportData.categories.length === 0 ? (
                  <tr><td colSpan={1 + Object.values(columnVisibility.categories).filter(Boolean).length} className={emptyCell}>No category data for this period.</td></tr>
                ) : reportData.categories.map((item, idx) => (
                  <tr key={`${item.category}-${idx}`} className={isDark ? 'hover:bg-slate-700/50' : 'hover:bg-gray-50'}>
                    <td className={tdPrimary}>{item.category}</td>
                    {columnVisibility.categories.qty_sold && <td className={tdSecondary}>{item.qty_sold}</td>}
                    {columnVisibility.categories.revenue && <td className="px-4 py-3 text-emerald-600 dark:text-emerald-400 font-medium">₹{item.revenue.toFixed(2)}</td>}
                    {columnVisibility.categories.total_cost && <td className={tdSecondary}>₹{item.total_cost.toFixed(2)}</td>}
                    {columnVisibility.categories.profit && <td className={`px-4 py-3 font-medium ${Number(item.profit || 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                      ₹{item.profit.toFixed(2)}
                    </td>}
                    {columnVisibility.categories.bills && <td className={tdSecondary}>{item.bills}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {reportSections.stock && (
          <div className={`overflow-hidden rounded-xl border ${isDark ? 'border-slate-700' : 'border-gray-200'}`}>
            <div className={`border-b px-4 py-3 ${isDark ? 'border-slate-700 bg-slate-900' : 'border-gray-200 bg-gray-50'}`}>
              <h3 className={`font-semibold ${isDark ? 'text-slate-200' : 'text-gray-800'}`}>Stock Summary</h3>
            </div>
            <table className="min-w-full divide-y text-sm">
              <thead className={tableHead}>
                <tr>
                  <th className={thCls}>Product</th>
                  <th className={thCls}>Category</th>
                  {columnVisibility.stock.stock_qty && <th className={thCls}>Stock</th>}
                  {columnVisibility.stock.cost_price && <th className={thCls}>Cost Price</th>}
                  {columnVisibility.stock.selling_price && <th className={thCls}>Sell Price</th>}
                  {columnVisibility.stock.stock_value && <th className={thCls}>Stock Value</th>}
                </tr>
              </thead>
              <tbody className={`divide-y ${tableBody}`}>
                {reportData.stock.length === 0 ? (
                  <tr><td colSpan={2 + Object.values(columnVisibility.stock).filter(Boolean).length} className={emptyCell}>No stock data available.</td></tr>
                ) : reportData.stock.map((item, idx) => (
                  <tr key={`${item.product_name}-${idx}`} className={isDark ? 'hover:bg-slate-700/50' : 'hover:bg-gray-50'}>
                    <td className={tdPrimary}>{item.product_name}</td>
                    <td className={tdSecondary}>{item.category}</td>
                    {columnVisibility.stock.stock_qty && <td className={tdSecondary}>{item.stock_qty}</td>}
                    {columnVisibility.stock.cost_price && <td className={tdSecondary}>₹{item.cost_price.toFixed(2)}</td>}
                    {columnVisibility.stock.selling_price && <td className={tdSecondary}>₹{item.selling_price.toFixed(2)}</td>}
                    {columnVisibility.stock.stock_value && <td className={tdSecondary}>₹{item.stock_value.toFixed(2)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {reportSections.billing && (
          <div className={`overflow-hidden rounded-xl border ${isDark ? 'border-slate-700' : 'border-gray-200'}`}>
            <div className={`border-b px-4 py-3 ${isDark ? 'border-slate-700 bg-slate-900' : 'border-gray-200 bg-gray-50'}`}><h3 className={`font-semibold ${isDark ? 'text-slate-200' : 'text-gray-800'}`}>Billing Register</h3><p className={`mt-1 text-xs ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>Completed bills with customer, payment, discount, and cashier details.</p></div>
            <div className="overflow-x-auto"><table className="min-w-full divide-y text-sm"><thead className={tableHead}><tr><th className={thCls}>Bill</th><th className={thCls}>Date &amp; Time</th><th className={thCls}>Customer</th><th className={thCls}>Payment</th><th className={thCls}>Items</th><th className={thCls}>Subtotal</th><th className={thCls}>Discount</th><th className={thCls}>Total</th><th className={thCls}>Cashier</th></tr></thead><tbody className={`divide-y ${tableBody}`}>
              {reportData.billing.length === 0 ? <tr><td colSpan={9} className={emptyCell}>No bills for this period.</td></tr> : reportData.billing.map((bill) => <tr key={bill.id} className={isDark ? 'hover:bg-slate-700/50' : 'hover:bg-gray-50'}><td className={tdPrimary}>#{bill.id}</td><td className={tdSecondary}>{format(new Date(bill.created_at), 'dd MMM yyyy, hh:mm a')}</td><td className={tdSecondary}>{bill.customer_name || 'Walk-in'}{bill.customer_phone && <span className="block text-xs">{bill.customer_phone}</span>}</td><td className={tdSecondary}>{bill.payment_mode || 'Unspecified'}</td><td className={tdSecondary}>{bill.items_count} units / {bill.line_items} lines</td><td className={tdSecondary}>&#8377;{Number(bill.subtotal || 0).toFixed(2)}</td><td className={tdSecondary}>&#8377;{Number(bill.discount || 0).toFixed(2)}</td><td className="px-4 py-3 font-medium text-emerald-600 dark:text-emerald-400">&#8377;{Number(bill.total || 0).toFixed(2)}</td><td className={tdSecondary}>{bill.created_by || '—'}</td></tr>)}
            </tbody></table></div>
          </div>
        )}

        {reportSections.payments && (
          <div className={`overflow-hidden rounded-xl border ${isDark ? 'border-slate-700' : 'border-gray-200'}`}><div className={`border-b px-4 py-3 ${isDark ? 'border-slate-700 bg-slate-900' : 'border-gray-200 bg-gray-50'}`}><h3 className={`font-semibold ${isDark ? 'text-slate-200' : 'text-gray-800'}`}>Payment Summary</h3></div><table className="min-w-full divide-y text-sm"><thead className={tableHead}><tr><th className={thCls}>Payment Method</th><th className={thCls}>Bills</th><th className={thCls}>Revenue</th><th className={thCls}>Discount</th></tr></thead><tbody className={`divide-y ${tableBody}`}>
            {reportData.payments.length === 0 ? <tr><td colSpan={4} className={emptyCell}>No payment data for this period.</td></tr> : reportData.payments.map((payment) => <tr key={payment.payment_mode}><td className={tdPrimary}>{payment.payment_mode}</td><td className={tdSecondary}>{payment.bills}</td><td className="px-4 py-3 font-medium text-emerald-600 dark:text-emerald-400">&#8377;{Number(payment.revenue || 0).toFixed(2)}</td><td className={tdSecondary}>&#8377;{Number(payment.discount || 0).toFixed(2)}</td></tr>)}
          </tbody></table></div>
        )}
      </div>
    </div>
  );
}
