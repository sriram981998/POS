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

  // If we're in Vite development (or otherwise in DEV), provide a lightweight
  // mock so UI development can continue inside Docker/Vite without Electron.
  // This is strictly for dev convenience and should not run in production.
  try {
    if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.DEV) {
      const state = {
        nextProductId: 1,
        nextCategoryId: 1,
        nextDiscountId: 1,
        nextInvoiceId: 1,
        products: [],
        categories: [],
        discounts: [],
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
              total_discount: 0,
              total_tax: 0,
              invoices_count: 1,
            }))
          const headers = ['Date', 'Revenue', 'Discount', 'Tax', 'Invoices Count']
          const csv = [headers.join(',')].concat(rows.map((r) => [r.date, r.revenue, r.total_discount, r.total_tax, r.invoices_count].join(',')).join('\n'))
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
        getSalesReport: async () => [],
        getTopProducts: async () => [],
        getKpis: async () => ({ revenue: 0, invoices: 0, stockValue: 0 }),
        getSystemPrinters: async () => [],
        printDocument: async () => ({ success: true }),
      }
      return mock
    }
  } catch (err) {
    // ignore errors while feature-detecting import.meta
  }

  // Provide a helpful proxy that throws with guidance when called
  return new Proxy({}, {
    get: (_target, prop) => {
      return () => {
        throw new Error(
          `window.api is not available. Tried to call "${String(prop)}". ` +
          'This usually means you are running the app in a browser (not Electron), or the preload script did not load.'
        )
      }
    }
  })
})()

export default api
