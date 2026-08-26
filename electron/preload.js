const { contextBridge, ipcRenderer } = require('electron')

// Expose a minimal, safe API surface to the renderer (React) process.
// All heavy‑lifting (DB access, file I/O) runs in the main process.
contextBridge.exposeInMainWorld('api', {
  // ---- Product CRUD ---------------------------------------------------
  getProducts: () => ipcRenderer.invoke('db-get-products'),
  addProduct: (product) => ipcRenderer.invoke('db-add-product', product),
  updateProduct: (product) => ipcRenderer.invoke('db-update-product', product),
  deleteProduct: (id) => ipcRenderer.invoke('db-delete-product', id),
  getProductByBarcode: (barcode) => ipcRenderer.invoke('db-get-product-by-barcode', barcode),

  // ---- Category CRUD -------------------------------------------------
  getCategories: () => ipcRenderer.invoke('db-get-categories'),
  addCategory: (category) => ipcRenderer.invoke('db-add-category', category),
  updateCategory: (category) => ipcRenderer.invoke('db-update-category', category),
  deleteCategory: (id) => ipcRenderer.invoke('db-delete-category', id),

  // ---- Stock handling ------------------------------------------------
  stockMovement: (movement) => ipcRenderer.invoke('db-stock-movement', movement),

  // ---- Invoicing -----------------------------------------------------
  createInvoice: (invoice) => ipcRenderer.invoke('db-create-invoice', invoice),

  // ---- Users & Security ----------------------------------------------
  getUsers: () => ipcRenderer.invoke('db-get-users'),
  addUser: (user) => ipcRenderer.invoke('db-add-user', user),
  verifyPassword: (credentials) => ipcRenderer.invoke('db-verify-password', credentials),
  verifyPin: (credentials) => ipcRenderer.invoke('db-verify-password', credentials),
  logActivity: (data) => ipcRenderer.invoke('db-log-activity', data),
  getActivityLog: () => ipcRenderer.invoke('db-get-activity-log'),
  exportDatabase: () => ipcRenderer.invoke('db-export-database'),
  importDatabase: (jsonText) => ipcRenderer.invoke('db-import-database', jsonText),
  resetUserPin: (data) => ipcRenderer.invoke('db-reset-user-pin', data),
  exportSalesReport: (params) => ipcRenderer.invoke('db-export-sales-report', params),

  // ---- Settings ------------------------------------------------------
  getSettings: () => ipcRenderer.invoke('db-get-settings'),
  saveSettings: (settings) => ipcRenderer.invoke('db-save-settings', settings),

  // ---- Pricing & Discounts -------------------------------------------
  getDiscounts: () => ipcRenderer.invoke('db-get-discounts'),
  addDiscount: (discount) => ipcRenderer.invoke('db-add-discount', discount),
  toggleDiscount: (data) => ipcRenderer.invoke('db-toggle-discount', data),
  deleteDiscount: (id) => ipcRenderer.invoke('db-delete-discount', id),
  getPriceHistory: () => ipcRenderer.invoke('db-get-price-history'),

  // ---- Reports & Analytics -------------------------------------------
  getSalesReport: (dates) => ipcRenderer.invoke('db-get-sales-report', dates),
  getReportData: (options) => ipcRenderer.invoke('db-get-report-data', options),
  getTopProducts: () => ipcRenderer.invoke('db-get-top-products'),
  getKpis: () => ipcRenderer.invoke('db-get-kpis'),

  // ---- Printing ------------------------------------------------------
  getSystemPrinters: () => ipcRenderer.invoke('get-system-printers'),
  printDocument: (data) => ipcRenderer.invoke('print-document', data),

  // ---- External Links & Paste ----------------------------------------
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  pasteHtml: (html) => ipcRenderer.invoke('paste-html', html),
})
window.addEventListener('DOMContentLoaded', () => {
  // No additional preload logic needed for now.
})
