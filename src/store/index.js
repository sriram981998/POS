import create from 'zustand'
import { devtools } from 'zustand/middleware'
import api from '../electronApi'

/**
 * Central Zustand store for the POS app.
 *
 * Slices:
 *   - products: CRUD operations for inventory items (via Electron IPC).
 *   - categories: simple product grouping for store organization.
 *   - cart: items currently in the checkout basket.
 *   - checkout: creates an invoice, updates stock and clears the cart.
 */
export const useStore = create(devtools((set, get) => ({
  products: [],
  categories: [],
  cart: [],

  loadProducts: async () => {
    const products = await api.getProducts()
    set({ products })
  },

  loadCategories: async () => {
    const categories = await api.getCategories()
    set({ categories })
  },

  addProduct: async (product) => {
    await api.addProduct(product)
    const products = await api.getProducts()
    set({ products })
  },

  updateProduct: async (product) => {
    await api.updateProduct(product)
    const products = await api.getProducts()
    set({ products })
  },

  deleteProduct: async (id) => {
    await api.deleteProduct(id)
    const products = await api.getProducts()
    set({ products })
  },

  addCategory: async (category) => {
    await api.addCategory(category)
    const categories = await api.getCategories()
    set({ categories })
  },

  updateCategory: async (category) => {
    await api.updateCategory(category)
    const categories = await api.getCategories()
    set({ categories })
  },

  deleteCategory: async (id) => {
    await api.deleteCategory(id)
    const categories = await api.getCategories()
    set({ categories })
  },

  stockMovement: async (movement) => {
    await api.stockMovement(movement)
    const products = await api.getProducts()
    set({ products })
  },

  addToCart: (product, quantity = 1) => {
    set((state) => {
      const existing = state.cart.find((item) => item.product.id === product.id)
      if (existing) {
        return {
          cart: state.cart.map((item) =>
            item.product.id === product.id
              ? { ...item, quantity: item.quantity + quantity }
              : item
          ),
        }
      }
      return { cart: [...state.cart, { product, quantity }] }
    })
  },

  removeFromCart: (productId) => {
    set((state) => ({
      cart: state.cart.filter((item) => item.product.id !== productId),
    }))
  },

  updateCartQuantity: (productId, quantity) => {
    set((state) => ({
      cart: state.cart.map((item) =>
        item.product.id === productId ? { ...item, quantity } : item
      ),
    }))
  },

  clearCart: () => set({ cart: [] }),

  checkout: async (paymentInfo = {}) => {
    const { cart, clearCart, currentUser } = get()
    if (!cart.length) return null

    const subtotal = cart.reduce((sum, item) => sum + item.product.selling_price * item.quantity, 0)
    const tax = cart.reduce(
      (sum, item) => sum + (item.product.selling_price * item.quantity * (item.product.tax_rate || 0)) / 100,
      0
    )
    const discount = paymentInfo.discount || 0
    const total = subtotal + tax - discount

    // Pass cart lines directly — the main process reads product.id and quantity
    const invoice = {
      payment_mode: paymentInfo.payment_mode || paymentInfo.mode || 'cash',
      customerName: paymentInfo.customerName || '',
      customerPhone: paymentInfo.customerPhone || '',
      created_by: currentUser?.name || 'System',
      subtotal,
      discount,
      tax,
      total,
      items: cart, // raw cart lines: [{ product: {...}, quantity }]
    }

    const invoiceId = await api.createInvoice(invoice)
    clearCart()
    return invoiceId
  },

  // ---- Users & Settings ----
  currentUser: null,
  login: async (credentials) => {
    const user = await api.verifyPassword(credentials)
    set({ currentUser: user })
    await api.logActivity({ userId: user.id, userName: user.name, action: 'Login' })
  },
  logout: () => set({ currentUser: null }),
  
  settings: {},
  loadSettings: async () => {
    const settings = await api.getSettings()
    set({ settings })
  },
  saveSettings: async (settings) => {
    await api.saveSettings(settings)
    set({ settings })
  },

  // ---- Discounts ----
  discounts: [],
  loadDiscounts: async () => {
    const discounts = await api.getDiscounts()
    set({ discounts })
  },
})))

