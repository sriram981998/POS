// A small safe wrapper around the renderer's `window.api` exposed by
// the Electron preload script. When the app is opened in a regular
// browser (e.g. Vite dev server) `window.api` won't exist — this
// wrapper provides clear runtime errors instead of crashing with
// "cannot read property ... of undefined".

const isRenderer = typeof window !== 'undefined'

const api = (() => {
  if (!isRenderer) {
    return new Proxy({}, {
      get: () => () => { throw new Error('`window` is not available in this environment') }
    })
  }

  if (window.api) return window.api

  // Only use the mock API if the developer explicitly opts in via Vite env.
  // This avoids accidental browser-only mock behavior when Electron is available.
  try {
    if (
      typeof import.meta !== 'undefined' &&
      import.meta.env &&
      import.meta.env.DEV &&
      import.meta.env.VITE_USE_MOCK_API === 'true'
    ) {
      const state = {
        nextProductId: 1,
        nextCategoryId: 1,
        nextDiscountId: 1,
        nextInvoiceId: 1,
        products: [],
        categories: [],
        discounts: [],
        invoices: [],
        activityLog: [],
        settings: {
          shopName: 'My Shop',
          shopAddress: '123 Retail Road',
          shopPhone: '0000000000',
          gstin: '',
          invoicePrefix: 'INV-',
          printerType: 'normal',
        },
        users: [
          { id: 1, name: 'Admin', role: 'Admin', created_at: new Date().toISOString(), password: '1234' },
          { id: 2, name: 'Cashier', role: 'Cashier', created_at: new Date().toISOString(), password: '5678' },
        ],
      }

      const mock = {
        getProducts: async () => state.products.map((product) => ({ ...product })),
        addProduct: async (product) => {
          const newProduct = {
            ...product,
            id: state.nextProductId++,
            stock_quantity: Number(product.stock_quantity || 0),
            min_price: Number(product.min_price || 0),
          }
          state.products.push(newProduct)
          return { id: newProduct.id }
        },
        updateProduct: async (product) => {
          const index = state.products.findIndex((item) => item.id === product.id)
          if (index === -1) throw new Error('Product not found')
          state.products[index] = { ...state.products[index], ...product }
          return { success: true }
        },
        deleteProduct: async (id) => {
          state.products = state.products.filter((item) => item.id !== id)
          return { success: true }
        },
        getProductByBarcode: async (barcode) => state.products.find((item) => item.barcode === barcode) || null,
        getCategories: async () => state.categories.map((category) => ({ ...category })),
        addCategory: async (category) => {
          const newCategory = { id: state.nextCategoryId++, ...category }
          state.categories.push(newCategory)
          return { id: newCategory.id }
        },
        updateCategory: async (category) => {
          const index = state.categories.findIndex((item) => item.id === category.id)
          if (index === -1) throw new Error('Category not found')
          state.categories[index] = { ...state.categories[index], ...category }
          return { success: true }
        },
        deleteCategory: async (id) => {
          state.categories = state.categories.filter((item) => item.id !== id)
          return { success: true }
        },
        stockMovement: async ({ productId, type, quantity, reason }) => {
          const product = state.products.find((item) => item.id === productId)
          if (!product) throw new Error('Product not found')
          const delta = type === 'IN' ? quantity : -quantity
          product.stock_quantity = Math.max(0, Number(product.stock_quantity || 0) + delta)
          state.activityLog.unshift({
            id: state.activityLog.length + 1,
            user_name: 'Dev User',
            action: `Stock ${type}`,
            details: `${quantity} ${type === 'IN' ? 'received' : 'removed'} for ${product.name}`,
            timestamp: new Date().toISOString(),
          })
          return { success: true }
        },
        createInvoice: async (invoice) => {
          const id = state.nextInvoiceId++
          const newInvoice = {
            id,
            ...invoice,
            status: 'COMPLETED',
            created_at: new Date().toISOString()
          }
          state.invoices.push(newInvoice)
          state.activityLog.unshift({
            id: state.activityLog.length + 1,
            user_name: invoice.created_by || 'System',
            action: 'Invoice created',
            details: `Invoice ${id} total ₹${invoice.total.toFixed(2)}`,
            timestamp: new Date().toISOString(),
          })
          return id
        },
        getUsers: async () => state.users.map(({ id, name, role, created_at }) => ({ id, name, role, created_at })),
        addUser: async ({ name, role, password } = {}) => {
          if (!name || !role || !password) throw new Error('Name, role, and password are required')
          if (state.users.some((user) => user.name === name)) {
            throw new Error('A user with that name already exists')
          }
          const newUser = {
            id: state.users.length + 1,
            name,
            role,
            password,
            created_at: new Date().toISOString(),
          }
          state.users.push(newUser)
          return { id: newUser.id, name: newUser.name, role: newUser.role, created_at: newUser.created_at }
        },
        verifyPassword: async ({ username, password } = {}) => {
          const user = state.users.find((user) => user.name === username && user.password === password)
          if (!user) throw new Error('Invalid username or password')
          return { id: user.id, name: user.name, role: user.role }
        },
        verifyPin: async ({ username, password } = {}) => {
          const user = state.users.find((user) => user.name === username && user.password === password)
          if (!user) throw new Error('Invalid username or password')
          return { id: user.id, name: user.name, role: user.role }
        },
        logActivity: async (data) => {
          state.activityLog.unshift({
            id: state.activityLog.length + 1,
            user_name: data.userName || 'System',
            action: data.action,
            details: data.details || null,
            timestamp: new Date().toISOString(),
          })
          return { success: true }
        },
        getActivityLog: async () => state.activityLog.slice(0, 100),
        getSettings: async () => ({ ...state.settings }),
        saveSettings: async (settings) => {
          state.settings = { ...state.settings, ...settings }
          return { success: true }
        },
        exportDatabase: async () => {
          const payload = {
            products: state.products,
            categories: state.categories,
            discounts: state.discounts,
            users: state.users.map(({ password, ...rest }) => rest),
            activityLog: state.activityLog,
            settings: state.settings,
          }
          const filename = `pos-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`
          const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
          const url = URL.createObjectURL(blob)
          const anchor = document.createElement('a')
          anchor.href = url
          anchor.download = filename
          document.body.appendChild(anchor)
          anchor.click()
          anchor.remove()
          URL.revokeObjectURL(url)
          return { success: true, filePath: filename }
        },
        exportSalesReport: async ({ startDate, endDate, dateRange } = {}) => {
          const rows = state.activityLog
            .filter((entry) => entry.action.toLowerCase().includes('invoice'))
            .map((entry) => ({
              date: entry.timestamp.split('T')[0],
              revenue: 0,
              total_cost: 0,
              profit: 0,
              total_discount: 0,
              invoices_count: 1,
            }))
          const headers = ['Date', 'Revenue', 'Cost', 'Profit', 'Discount', 'Invoices Count']
          const csv = [headers.join(',')].concat(rows.map((r) => [r.date, r.revenue, r.total_cost, r.profit, r.total_discount, r.invoices_count].join(',')).join('\n'))
          const filename = `sales-report-${dateRange || 'custom'}-${new Date().toISOString().replace(/[:.]/g, '-')}.csv`
          const blob = new Blob([csv.join('\n')], { type: 'text/csv;charset=utf-8;' })
          const url = URL.createObjectURL(blob)
          const anchor = document.createElement('a')
          anchor.href = url
          anchor.download = filename
          document.body.appendChild(anchor)
          anchor.click()
          anchor.remove()
          URL.revokeObjectURL(url)
          return { success: true, filePath: filename }
        },
        getDiscounts: async () => state.discounts.map((discount) => ({ ...discount })),
        addDiscount: async (discount) => {
          const newDiscount = { id: state.nextDiscountId++, ...discount }
          state.discounts.push(newDiscount)
          return { id: newDiscount.id }
        },
        toggleDiscount: async ({ id, active }) => {
          const item = state.discounts.find((discount) => discount.id === id)
          if (!item) throw new Error('Discount not found')
          item.active = active
          return { success: true }
        },
        deleteDiscount: async (id) => {
          state.discounts = state.discounts.filter((discount) => discount.id !== id)
          return { success: true }
        },
        getPriceHistory: async () => [],
        getSalesReport: async () => {
          const report = {};
          for (const inv of state.invoices) {
            if (inv.status !== 'COMPLETED') continue;
            const date = inv.created_at.split('T')[0];
            if (!report[date]) {
              report[date] = { date, revenue: 0, total_cost: 0, profit: 0, invoices_count: 0, total_discount: 0 };
            }
            report[date].revenue += inv.total;
            report[date].total_discount += inv.discount || 0;
            report[date].invoices_count += 1;
            if (Array.isArray(inv.items)) {
              report[date].total_cost += inv.items.reduce((sum, item) => sum + ((item.product?.cost_price || 0) * item.quantity), 0);
            }
            report[date].profit = report[date].revenue - report[date].total_cost;
          }
          return Object.values(report);
        },
        getReportData: async ({ reportType, startDate, endDate }) => {
          const report = [];
          const filteredInvoices = state.invoices.filter((inv) => inv.status === 'COMPLETED');

          const fromDate = new Date(startDate)
          const toDate = new Date(endDate)
          toDate.setHours(23, 59, 59, 999)

          const invoiceMatchesDate = (inv) => {
            const invDate = new Date(inv.created_at)
            return invDate >= fromDate && invDate <= toDate
          }

          if (reportType === 'sales') {
            const grouped = {}
            for (const inv of filteredInvoices.filter(invoiceMatchesDate)) {
              const date = inv.created_at.split('T')[0]
              grouped[date] = grouped[date] || { date, revenue: 0, total_cost: 0, profit: 0, total_discount: 0, invoices_count: 0 }
              grouped[date].revenue += inv.total
              grouped[date].total_discount += inv.discount || 0
              grouped[date].invoices_count += 1
              if (Array.isArray(inv.items)) {
                grouped[date].total_cost += inv.items.reduce((sum, item) => sum + ((item.product?.cost_price || 0) * item.quantity), 0)
              }
              grouped[date].profit = grouped[date].revenue - grouped[date].total_cost
            }
            return Object.values(grouped)
          }

          if (reportType === 'products') {
            const grouped = {}
            for (const inv of filteredInvoices.filter(invoiceMatchesDate)) {
              for (const item of inv.items) {
                const id = item.product?.id || item.productId
                const name = item.product?.name || item.name || 'Product'
                const category = item.product?.category || 'Uncategorized'
                grouped[id] = grouped[id] || { product_name: name, category, qty_sold: 0, revenue: 0, total_cost: 0, profit: 0 }
                grouped[id].qty_sold += item.quantity
                grouped[id].revenue += item.line_total || item.product?.selling_price * item.quantity || 0
                grouped[id].total_cost += (item.product?.cost_price || 0) * item.quantity
                grouped[id].profit = grouped[id].revenue - grouped[id].total_cost
              }
            }
            return Object.values(grouped)
          }

          if (reportType === 'categories') {
            const grouped = {}
            for (const inv of filteredInvoices.filter(invoiceMatchesDate)) {
              for (const item of inv.items) {
                const category = item.product?.category || 'Uncategorized'
                grouped[category] = grouped[category] || { category, qty_sold: 0, revenue: 0, total_cost: 0, profit: 0, bills: 0 }
                grouped[category].qty_sold += item.quantity
                grouped[category].revenue += item.line_total || item.product?.selling_price * item.quantity || 0
                grouped[category].total_cost += (item.product?.cost_price || 0) * item.quantity
              }
            }
            for (const inv of filteredInvoices.filter(invoiceMatchesDate)) {
              const categories = new Set((inv.items || []).map((item) => item.product?.category || 'Uncategorized'))
              categories.forEach((category) => {
                grouped[category].bills += 1
              })
            }
            return Object.values(grouped)
          }

          if (reportType === 'stock') {
            return state.products.map((product) => ({
              product_name: product.name,
              category: product.category || 'Uncategorized',
              stock_qty: Number(product.stock_quantity || 0),
              cost_price: Number(product.cost_price || 0),
              selling_price: Number(product.selling_price || 0),
              stock_value: (Number(product.stock_quantity || 0) * Number(product.cost_price || 0)),
            }))
          }

          return report
        },
        getTopProducts: async () => {
          const products = {};
          for (const inv of state.invoices) {
             if (inv.status !== 'COMPLETED') continue;
             for (const item of inv.items) {
                const pId = item.product.id;
                if (!products[pId]) {
                   products[pId] = { name: item.product.name, sold_qty: 0, revenue: 0 };
                }
                products[pId].sold_qty += item.quantity;
                products[pId].revenue += (item.product.selling_price * item.quantity);
             }
          }
          return Object.values(products).sort((a,b) => b.sold_qty - a.sold_qty).slice(0, 10);
        },
        getKpis: async (dates) => {
          let revenue = 0;
          let invoicesCount = 0;
          let totalCost = 0;
          const fromDate = dates && dates.startDate ? new Date(dates.startDate) : new Date(0);
          const toDate = dates && dates.endDate ? new Date(dates.endDate) : new Date();
          if (dates && dates.endDate) toDate.setHours(23, 59, 59, 999);
          for (const inv of state.invoices) {
             const invDate = new Date(inv.created_at);
             if (inv.status === 'COMPLETED' && invDate >= fromDate && invDate <= toDate) {
                revenue += inv.total;
                invoicesCount++;
                if (Array.isArray(inv.items)) {
                  totalCost += inv.items.reduce((sum, item) => sum + ((item.product?.cost_price || 0) * item.quantity), 0);
                }
             }
          }
          const profit = revenue - totalCost;
          const profitMargin = revenue ? (profit / revenue) * 100 : 0;
          const stockValue = state.products.reduce((acc, p) => acc + (p.cost_price || 0) * (p.stock_quantity || 0), 0);
          return { revenue, invoices: invoicesCount, stockValue, profit, profitMargin };
        },
        getSystemPrinters: async () => [
          { name: 'Mock Printer 1', displayName: 'Mock Printer 1', isDefault: true },
          { name: 'Mock Thermal', displayName: 'Mock Thermal', isDefault: false }
        ],
        printDocument: async () => ({ success: true }),
        openExternal: async (url) => {
          if (!url || typeof url !== 'string') {
            throw new Error('Invalid URL')
          }
          window.open(url, '_blank')
          return { success: true }
        },
      }
      return mock
    }
  } catch (err) {
    // ignore errors while feature-detecting import.meta
  }

  const apiBaseUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5174'

  const fetchJson = async (url, options = {}) => {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      throw new Error(body.error || `${res.status} ${res.statusText}`)
    }
    return res.json()
  }

  return {
    getProducts: async () => fetchJson(`${apiBaseUrl}/api/products`),
    addProduct: async (product) => fetchJson(`${apiBaseUrl}/api/products`, {
      method: 'POST',
      body: JSON.stringify(product),
    }),
    updateProduct: async (product) => fetchJson(`${apiBaseUrl}/api/products/${product.id}`, {
      method: 'PUT',
      body: JSON.stringify(product),
    }),
    deleteProduct: async (id) => fetchJson(`${apiBaseUrl}/api/products/${id}`, {
      method: 'DELETE',
    }),
    getProductByBarcode: async (barcode) => fetchJson(`${apiBaseUrl}/api/products/barcode/${encodeURIComponent(barcode)}`),
    getCategories: async () => fetchJson(`${apiBaseUrl}/api/categories`),
    addCategory: async (category) => fetchJson(`${apiBaseUrl}/api/categories`, {
      method: 'POST',
      body: JSON.stringify(category),
    }),
    updateCategory: async (category) => fetchJson(`${apiBaseUrl}/api/categories/${category.id}`, {
      method: 'PUT',
      body: JSON.stringify(category),
    }),
    deleteCategory: async (id) => fetchJson(`${apiBaseUrl}/api/categories/${id}`, {
      method: 'DELETE',
    }),
    stockMovement: async (movement) => fetchJson(`${apiBaseUrl}/api/stock-movement`, {
      method: 'POST',
      body: JSON.stringify(movement),
    }),
    createInvoice: async (invoice) => fetchJson(`${apiBaseUrl}/api/create-invoice`, {
      method: 'POST',
      body: JSON.stringify(invoice),
    }),
    getUsers: async () => fetchJson(`${apiBaseUrl}/api/users`),
    addUser: async (user) => fetchJson(`${apiBaseUrl}/api/users`, {
      method: 'POST',
      body: JSON.stringify(user),
    }),
    verifyPassword: async (credentials) => fetchJson(`${apiBaseUrl}/api/verify-password`, {
      method: 'POST',
      body: JSON.stringify(credentials),
    }),
    verifyPin: async (credentials) => fetchJson(`${apiBaseUrl}/api/verify-pin`, {
      method: 'POST',
      body: JSON.stringify(credentials),
    }),
    logActivity: async (data) => fetchJson(`${apiBaseUrl}/api/log-activity`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
    getActivityLog: async () => fetchJson(`${apiBaseUrl}/api/activity-log`),
    exportDatabase: async () => {
      const resp = await fetch(`${apiBaseUrl}/api/export-database`)
      if (!resp.ok) {
        const body = await resp.json().catch(() => ({}))
        throw new Error(body.error || `Export failed (${resp.status})`)
      }
      const blob = await resp.blob()
      const filename = `pos-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.sqlite`
      const downloadUrl = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = downloadUrl
      anchor.download = filename
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(downloadUrl)
      return { success: true, filePath: filename }
    },
    importDatabase: async (payload) => {
      if (window.api && window.api.importDatabase) return window.api.importDatabase(payload)
      let body
      const headers = {}
      if (payload instanceof ArrayBuffer || payload instanceof Uint8Array || ArrayBuffer.isView(payload)) {
        body = payload instanceof Uint8Array ? payload : new Uint8Array(payload)
        headers['Content-Type'] = 'application/octet-stream'
      } else {
        body = typeof payload === 'string' ? payload : JSON.stringify(payload)
        headers['Content-Type'] = 'application/json'
      }
      return fetchJson(`${apiBaseUrl}/api/import-database`, {
        method: 'POST',
        headers,
        body,
      })
    },
    resetUserPin: async ({ userId, adminUsername, adminPassword, newPin }) => {
      if (window.api && window.api.resetUserPin) {
        return window.api.resetUserPin({ userId, adminUsername, adminPassword, newPin })
      }
      return fetchJson(`${apiBaseUrl}/api/users/${userId}/reset-pin`, {
        method: 'POST',
        body: JSON.stringify({ adminUsername, adminPassword, newPin }),
      })
    },
    exportSalesReport: async (params) => {
      const url = `${apiBaseUrl}/api/export-sales-report?startDate=${encodeURIComponent(params.startDate)}&endDate=${encodeURIComponent(params.endDate)}&dateRange=${encodeURIComponent(params.dateRange)}`
      const res = await fetch(url)
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || `${res.status} ${res.statusText}`)
      }
      const blob = await res.blob()
      const filename = `sales-report-${params.dateRange || 'custom'}-${new Date().toISOString().replace(/[:.]/g, '-')}.csv`
      const downloadUrl = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = downloadUrl
      anchor.download = filename
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(downloadUrl)
      return { success: true, filePath: filename }
    },
    getSettings: async () => fetchJson(`${apiBaseUrl}/api/settings`),
    saveSettings: async (settings) => fetchJson(`${apiBaseUrl}/api/settings`, {
      method: 'POST',
      body: JSON.stringify(settings),
    }),
    getDiscounts: async () => fetchJson(`${apiBaseUrl}/api/discounts`),
    addDiscount: async (discount) => fetchJson(`${apiBaseUrl}/api/discounts`, {
      method: 'POST',
      body: JSON.stringify(discount),
    }),
    toggleDiscount: async (data) => fetchJson(`${apiBaseUrl}/api/discounts/${data.id}/toggle`, {
      method: 'POST',
      body: JSON.stringify({ active: data.active }),
    }),
    deleteDiscount: async (id) => fetchJson(`${apiBaseUrl}/api/discounts/${id}`, {
      method: 'DELETE',
    }),
    getPriceHistory: async () => fetchJson(`${apiBaseUrl}/api/price-history`),
    getSalesReport: async (dates) => fetchJson(`${apiBaseUrl}/api/sales-report?startDate=${encodeURIComponent(dates.startDate)}&endDate=${encodeURIComponent(dates.endDate)}`),
    getReportData: async ({ reportType, startDate, endDate }) => fetchJson(`${apiBaseUrl}/api/report-data?reportType=${encodeURIComponent(reportType)}&startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`),
    getTopProducts: async () => fetchJson(`${apiBaseUrl}/api/top-products`),
    getKpis: async (dates) => {
      let url = `${apiBaseUrl}/api/kpis`
      if (dates && dates.startDate && dates.endDate) {
        url += `?startDate=${encodeURIComponent(dates.startDate)}&endDate=${encodeURIComponent(dates.endDate)}`
      }
      return fetchJson(url)
    },
    getSystemPrinters: async () => {
      // Try IPC first if available
      if (window.api && window.api.getSystemPrinters) {
        return window.api.getSystemPrinters()
      }
      return fetchJson(`${apiBaseUrl}/api/system-printers`)
    },
    printDocument: async (data) => {
      // Use IPC (window.api) if available in Electron. The backend's print
      // endpoint is intentionally only a development stub, so using it here
      // made browser-mode checkout report success without ever showing a dialog.
      if (window.api && window.api.printDocument) {
        console.log('[electronApi] Using IPC for printDocument')
        return window.api.printDocument(data)
      }

      console.log('[electronApi] Using browser print dialog')
      if (!data?.html) {
        throw new Error('No printable document was provided')
      }

      return new Promise((resolve, reject) => {
        const frame = document.createElement('iframe')
        const documentUrl = URL.createObjectURL(new Blob([data.html], { type: 'text/html' }))
        let cleanedUp = false

        const cleanup = () => {
          if (cleanedUp) return
          cleanedUp = true
          frame.remove()
          URL.revokeObjectURL(documentUrl)
        }

        frame.style.display = 'none'
        frame.onload = () => {
          const printWindow = frame.contentWindow
          if (!printWindow) {
            cleanup()
            reject(new Error('Unable to open the browser print dialog'))
            return
          }

          try {
            // Queue the dialog, then let checkout continue. The print dialog is
            // still shown, but its completion/cancellation is deliberately not
            // used to control checkout or the festive wheel.
            setTimeout(() => {
              try {
                printWindow.focus()
                printWindow.print()
              } finally {
                cleanup()
              }
            }, 0)
            resolve({ success: true })
          } catch (error) {
            cleanup()
            reject(error)
          }
        }
        frame.src = documentUrl
        document.body.appendChild(frame)
      })
    },
    getServerInfo: async () => {
      try {
        return await fetchJson(`${apiBaseUrl}/api/server-info`)
      } catch (e) {
        return {
          localIp: window.location.hostname || 'localhost',
          port: 5174,
          wheelUrl: `http://${window.location.hostname || 'localhost'}:5174/wheel`
        }
      }
    },
    openExternal: async (url) => {
      if (!url || typeof url !== 'string') {
        throw new Error('Invalid URL for external opening')
      }
      // Use window.api if available (Electron), otherwise fall back to window.open
      if (window.api && window.api.openExternal) {
        return window.api.openExternal(url)
      }
      window.open(url, '_blank')
      return { success: true }
    },
    pasteHtml: async (html) => {
      const apiBase = import.meta.env?.VITE_BACKEND_URL || `http://${window.location.hostname}:5174`
      const resp = await fetch(`${apiBase}/api/wheel-host`, {
        method: 'POST',
        headers: { 'Content-Type': 'text/html' },
        body: html,
      })
      if (!resp.ok) throw new Error('Wheel host upload failed')
      const { url } = await resp.json()
      return url
    },
  }

})()

export default api
