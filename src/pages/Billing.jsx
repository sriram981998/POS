import React, { useEffect, useMemo, useState } from 'react'
import { Paper } from '@mui/material'
import { useStore } from '../store'
import { attachBarcodeListener } from '../barcode/scanner'
import { getInvoiceModel } from '../printing/templateModel'
import { printInvoiceNormal } from '../printing/normalPrinterDriver'
import { printInvoiceThermal } from '../printing/thermalPrinterDriver'
import api from '../electronApi'

export default function Billing() {
  const {
    products,
    loadProducts,
    cart,
    addToCart,
    removeFromCart,
    updateCartQuantity,
    checkout,
    clearCart,
    discounts,
    loadDiscounts,
    settings
  } = useStore()
  const [search, setSearch] = useState('')
  const [paymentMode, setPaymentMode] = useState('cash')
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [selectedDiscountId, setSelectedDiscountId] = useState('')
  const [feedback, setFeedback] = useState('Scan a barcode or search for an item to begin billing.')

  useEffect(() => {
    loadProducts()
    loadDiscounts()

    const detach = attachBarcodeListener(async (code) => {
      const product = await api.getProductByBarcode(code)
      if (product) {
        handleAddToCart(product, 1)
      } else {
        setFeedback('Scanned barcode was not found in inventory.')
      }
    })

    return detach
  }, [loadProducts, loadDiscounts])

  const filteredProducts = useMemo(() => {
    if (!search.trim()) return products
    const query = search.toLowerCase()
    return products.filter((product) => {
      const haystack = [product.name, product.sku, product.barcode]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return haystack.includes(query)
    })
  }, [products, search])

  const subtotal = cart.reduce((sum, line) => sum + line.product.selling_price * line.quantity, 0)
  const tax = cart.reduce(
    (sum, line) => sum + (line.product.selling_price * line.quantity * (line.product.tax_rate || 0)) / 100,
    0
  )
  
  let discountAmount = 0;
  const activeDiscount = discounts.find(d => d.id === Number(selectedDiscountId));
  if (activeDiscount && subtotal >= (activeDiscount.min_subtotal || 0)) {
    if (activeDiscount.type === 'PERCENT') {
      discountAmount = (subtotal * activeDiscount.amount) / 100;
    } else {
      discountAmount = activeDiscount.amount;
    }
  }
  
  const total = subtotal + tax - discountAmount
  const totalItems = cart.reduce((sum, line) => sum + line.quantity, 0)

  const handleAddToCart = (product, quantity = 1) => {
    const currentInCart = cart.find((line) => line.product.id === product.id)?.quantity || 0
    const availableStock = Number(product.stock_quantity || 0)

    if (availableStock <= 0 || currentInCart + quantity > availableStock) {
      setFeedback(`${product.name} is out of stock.`)
      return
    }

    addToCart(product, quantity)
    setFeedback(`Added ${product.name} to the bill.`)
  }

  const handleQuantityChange = (productId, qty) => {
    const product = products.find((item) => item.id === productId)
    const maxStock = Number(product?.stock_quantity || 0)
    const quantity = Math.max(1, Number(qty) || 1)
    updateCartQuantity(productId, Math.min(maxStock || quantity, quantity))
  }

  const handleCheckout = async () => {
    try {
      const invoiceItems = cart.map((i) => ({
        name: i.product.name,
        quantity: i.quantity,
        unit_price: i.product.selling_price,
        line_total: i.product.selling_price * i.quantity,
      }))

      const invoiceData = {
        payment_mode: paymentMode,
        customerName,
        customerPhone,
        discount: discountAmount,
        items: cart,
      };
      
      const invoiceId = await checkout(invoiceData)
      if (invoiceId) {
        setFeedback(`Invoice ${invoiceId} created successfully. Printing...`)
        
        const fullInvoice = {
          id: invoiceId,
          ...invoiceData,
          items: invoiceItems,
          subtotal,
          tax,
          total,
        };
        const model = getInvoiceModel(fullInvoice, settings);
        
        try {
          if (settings.printerType === 'thermal') {
            await printInvoiceThermal(model);
          } else {
            await printInvoiceNormal(model);
          }
          setFeedback(`Invoice ${invoiceId} created and printed (${settings.printerType || 'normal'}).`)
        } catch (printErr) {
          console.error('Print failed', printErr)
          setFeedback(`Invoice ${invoiceId} created. Print failed: ${printErr?.message || 'unknown error'}`)
        }

        setPaymentMode('cash')
        setCustomerName('')
        setCustomerPhone('')
        setSelectedDiscountId('')
      }
    } catch (error) {
      setFeedback(error.message || 'Checkout failed.')
    }
  }

  const handleHoldBill = () => {
    const saved = cart.map((line) => ({
      productId: line.product.id,
      quantity: line.quantity,
    }))
    window.localStorage.setItem('savedCart', JSON.stringify(saved))
    clearCart()
    setFeedback('Bill held. You can resume it later.')
  }

  const handleResumeBill = () => {
    const saved = window.localStorage.getItem('savedCart')
    if (saved) {
      const items = JSON.parse(saved)
      items.forEach(({ productId, quantity }) => {
        const product = products.find((p) => p.id === productId)
        if (product) {
          addToCart(product, quantity)
        }
      })
      window.localStorage.removeItem('savedCart')
      setFeedback('Resumed saved bill.')
    }
  }

  const savedCartExists = Boolean(window.localStorage.getItem('savedCart'))

  return (
    <div className="p-4 space-y-6">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-2xl font-bold">Billing & Checkout</h2>
          <p className="text-sm text-gray-600">Fast barcode-driven billing with stock-aware checkout.</p>
        </div>
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          {feedback}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_0.95fr]">
        <Paper elevation={1} sx={{ p: 4 }}>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-lg font-semibold">Products</h3>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, SKU or barcode"
              className="w-72 rounded border border-gray-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-3 max-h-[600px] overflow-y-auto pr-2">
            {filteredProducts.map((product) => {
              const isOutOfStock = Number(product.stock_quantity || 0) <= 0
              return (
                <div key={product.id} className="flex items-center justify-between rounded-lg border border-gray-200 p-3">
                  <div>
                    <p className="font-medium">{product.name}</p>
                    <p className="text-sm text-gray-500">
                      SKU {product.sku || '—'} • Stock {product.stock_quantity ?? 0}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full px-2 py-1 text-xs font-medium ${
                        isOutOfStock ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {isOutOfStock ? 'Out of stock' : 'Available'}
                    </span>
                    <button
                      className="rounded bg-indigo-600 px-3 py-2 text-sm text-white hover:bg-indigo-700"
                      onClick={() => handleAddToCart(product, 1)}
                    >
                      Add
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </Paper>

        <Paper elevation={1} sx={{ p: 4, display: 'flex', flexDirection: 'column' }}>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-semibold">Current bill</h3>
            <div className="text-sm text-gray-500">Items: {totalItems}</div>
          </div>

          <div className="mb-4 grid gap-3 sm:grid-cols-2">
            <input
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Customer Name"
              className="rounded border border-gray-300 px-3 py-2 text-sm"
            />
            <input
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="Customer Phone"
              className="rounded border border-gray-300 px-3 py-2 text-sm"
            />
            <select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value)}
              className="rounded border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="cash">Cash</option>
              <option value="card">Card</option>
              <option value="upi">UPI</option>
            </select>
            <select
              value={selectedDiscountId}
              onChange={(e) => setSelectedDiscountId(e.target.value)}
              className="rounded border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="">No Discount</option>
              {discounts.filter(d => d.active).map(d => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.type === 'PERCENT' ? `${d.amount}%` : `₹${d.amount}`})
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-hidden rounded-lg border border-gray-200 flex-1">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-100 text-left">
                <tr>
                  <th className="p-2">Item</th>
                  <th className="p-2">Qty</th>
                  <th className="p-2">Price</th>
                  <th className="p-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {cart.map((line) => (
                  <tr key={line.product.id} className="border-t border-gray-200">
                    <td className="p-2 font-medium">{line.product.name}</td>
                    <td className="p-2">
                      <input
                        type="number"
                        min="1"
                        value={line.quantity}
                        onChange={(e) => handleQuantityChange(line.product.id, e.target.value)}
                        className="w-16 rounded border border-gray-300 px-2 py-1 text-center"
                      />
                    </td>
                    <td className="p-2">₹{(line.product.selling_price * line.quantity).toFixed(2)}</td>
                    <td className="p-2">
                      <button
                        className="rounded bg-red-100 text-red-600 px-2 py-1 text-xs font-semibold hover:bg-red-200"
                        onClick={() => removeFromCart(line.product.id)}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 rounded-lg bg-gray-50 p-4 text-sm">
            <div className="flex items-center justify-between mb-1">
              <span className="text-gray-600">Subtotal</span>
              <span className="font-medium">₹{subtotal.toFixed(2)}</span>
            </div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-gray-600">Tax</span>
              <span className="font-medium">₹{tax.toFixed(2)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex items-center justify-between mb-1 text-green-600">
                <span>Discount ({activeDiscount?.name})</span>
                <span>-₹{discountAmount.toFixed(2)}</span>
              </div>
            )}
            <div className="mt-3 flex items-center justify-between border-t border-gray-200 pt-3 text-lg font-bold text-gray-900">
              <span>Total</span>
              <span>₹{total.toFixed(2)}</span>
            </div>
          </div>

          <div className="mt-4 flex space-x-2">
            <button
              onClick={handleCheckout}
              disabled={cart.length === 0}
              className="flex-1 rounded-lg bg-indigo-600 px-4 py-3 text-white font-semibold shadow hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Checkout & Print
            </button>
            <button
              onClick={handleHoldBill}
              disabled={cart.length === 0}
              className="rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-700 font-semibold hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Hold
            </button>
            {savedCartExists && (
              <button
                onClick={handleResumeBill}
                className="rounded-lg bg-emerald-600 px-4 py-3 text-white font-semibold hover:bg-emerald-700"
              >
                Resume
              </button>
            )}
          </div>
        </Paper>
      </div>
    </div>
  )
}
