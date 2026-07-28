import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Paper } from '@mui/material'
import { useStore } from '../store'
import { attachBarcodeListener } from '../barcode/scanner'

const emptyForm = {
  name: '',
  category_id: '',
  sku: '',
  barcode: '',
  size: '',
  color: '',
  cost_price: 0,
  selling_price: 0,
  tax_rate: 0,
  reorder_level: 0,
}

export default function Inventory() {
  const {
    products,
    categories,
    loadProducts,
    loadCategories,
    addProduct,
    updateProduct,
    deleteProduct,
    addCategory,
    stockMovement,
  } = useStore()

  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [search, setSearch] = useState('')
  const [stockAction, setStockAction] = useState('IN')
  const [stockQuantity, setStockQuantity] = useState(1)
  const [stockReason, setStockReason] = useState('')
  const [categoryName, setCategoryName] = useState('')
  const [feedback, setFeedback] = useState('Scan a barcode or add a product manually to start.')

  const productsRef = useRef(products)

  useEffect(() => {
    productsRef.current = products
  }, [products])

  useEffect(() => {
    loadProducts()
    loadCategories()

    const detach = attachBarcodeListener(async (code) => {
      const existing = productsRef.current.find((product) => product.barcode === code)
      if (existing) {
        setEditing(existing)
        setForm({ ...existing, category_id: existing.category_id || '' })
        setFeedback(`Loaded ${existing.name} for updates.`)
      } else {
        setEditing(null)
        setForm((previous) => ({ ...previous, barcode: code }))
        setFeedback('Barcode scanned. Create a new product entry or continue editing an existing one.')
      }
    })

    return detach
  }, [loadProducts, loadCategories])

  const filteredProducts = useMemo(() => {
    if (!search.trim()) return products
    const query = search.toLowerCase()
    return products.filter((product) => {
      const haystack = [product.name, product.sku, product.barcode, product.size, product.color]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return haystack.includes(query)
    })
  }, [products, search])

  const lowStockProducts = useMemo(
    () => products.filter((product) => Number(product.stock_quantity || 0) <= Number(product.reorder_level || 0)),
    [products]
  )

  const selectedProduct = editing ? products.find((product) => product.id === editing.id) || editing : null

  const handleChange = (event) => {
    const { name, value } = event.target
    const numericFields = ['cost_price', 'selling_price', 'tax_rate', 'reorder_level']
    setForm((previous) => ({
      ...previous,
      [name]: numericFields.includes(name) ? Number(value || 0) : value,
    }))
  }

  const resetForm = () => {
    setEditing(null)
    setForm(emptyForm)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const payload = {
      ...form,
      category_id: form.category_id ? Number(form.category_id) : null,
      cost_price: Number(form.cost_price) || 0,
      selling_price: Number(form.selling_price) || 0,
      tax_rate: Number(form.tax_rate) || 0,
      reorder_level: Number(form.reorder_level) || 0,
    }

    if (editing) {
      await updateProduct({ ...payload, id: editing.id })
      setFeedback(`${payload.name || 'Product'} updated.`)
    } else {
      await addProduct(payload)
      setFeedback(`${payload.name || 'Product'} added to inventory.`)
    }

    resetForm()
    await loadProducts()
  }

  const startEdit = (product) => {
    setEditing(product)
    setForm({ ...product, category_id: product.category_id || '' })
    setFeedback(`Editing ${product.name}.`)
  }

  const handleDelete = async (id) => {
    if (window.confirm('Delete this product?')) {
      await deleteProduct(id)
      await loadProducts()
      setFeedback('Product removed.')
    }
  }

  const handleStockSubmit = async (event) => {
    event.preventDefault()
    if (!selectedProduct) {
      setFeedback('Select a product before changing stock.')
      return
    }

    const quantity = Number(stockQuantity) || 0
    if (!quantity) {
      setFeedback('Enter a quantity greater than zero.')
      return
    }

    await stockMovement({
      productId: selectedProduct.id,
      type: stockAction,
      quantity,
      reason: stockReason || `Manual ${stockAction === 'IN' ? 'stock receipt' : 'stock adjustment'}`,
    })

    setFeedback(`${selectedProduct.name} stock updated.`)
    setStockQuantity(1)
    setStockReason('')
    await loadProducts()
  }

  const handleCategorySubmit = async (event) => {
    event.preventDefault()
    const trimmed = categoryName.trim()
    if (!trimmed) return

    await addCategory({ name: trimmed })
    setCategoryName('')
    setFeedback(`Category ${trimmed} added.`)
    await loadCategories()
  }

  return (
    <div className="space-y-6">
      <Paper component="section" elevation={1} sx={{ borderRadius: 4, p: 6, backgroundColor: 'background.paper', color: 'text.primary' }}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.28em] text-slate-500 dark:text-slate-400">Inventory dashboard</p>
            <h1 className="mt-3 text-3xl font-semibold text-slate-900 dark:text-white">Warehouse overview</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">A refreshed inventory experience for managing products, stock and categories with a modern light/dark layout.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Paper elevation={0} sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider', backgroundColor: 'background.paper', p: 4, textAlign: 'center' }}>
              <p className="text-sm uppercase tracking-[0.28em] text-slate-500 dark:text-slate-400">Total items</p>
              <p className="mt-3 text-3xl font-semibold text-slate-900 dark:text-white">{products.length}</p>
            </Paper>
            <Paper elevation={0} sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider', backgroundColor: 'background.paper', p: 4, textAlign: 'center' }}>
              <p className="text-sm uppercase tracking-[0.28em] text-slate-500 dark:text-slate-400">Low stock</p>
              <p className="mt-3 text-3xl font-semibold text-amber-700 dark:text-amber-300">{lowStockProducts.length}</p>
            </Paper>
            <Paper elevation={0} sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider', backgroundColor: 'background.paper', p: 4, textAlign: 'center' }}>
              <p className="text-sm uppercase tracking-[0.28em] text-slate-500 dark:text-slate-400">Search result</p>
              <p className="mt-3 text-3xl font-semibold text-slate-900 dark:text-white">{filteredProducts.length}</p>
            </Paper>
          </div>
        </div>
      </Paper>

      <div className="grid gap-6 xl:grid-cols-[1.5fr_0.9fr]">
        <Paper elevation={1} sx={{ borderRadius: 4, p: 4, backgroundColor: 'background.paper', color: 'text.primary', border: '1px solid', borderColor: 'divider' }}>
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-xl font-semibold text-slate-900 dark:text-white">Product catalog</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">Live inventory search and quick stock insights.</p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">{filteredProducts.length} products</div>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, barcode or SKU"
                className="w-full min-w-[220px] rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <Paper elevation={0} sx={{ mt: 5, overflow: 'hidden', borderRadius: 3, border: '1px solid', borderColor: 'divider', backgroundColor: 'background.default' }}>
            <table className="min-w-full border-separate border-spacing-0 text-left text-sm text-slate-700 dark:text-slate-300">
              <thead className="bg-slate-100 dark:bg-slate-900">
                <tr>
                  <th className="px-5 py-4">Product</th>
                  <th className="px-5 py-4">Stock</th>
                  <th className="px-5 py-4">Price</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((product) => (
                  <tr key={product.id} className="border-t border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:hover:bg-slate-900">
                    <td className="px-5 py-4">
                      <div className="font-semibold text-slate-900 dark:text-white">{product.name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">SKU {product.sku || '—'} • {product.barcode || 'No barcode'}</div>
                    </td>
                    <td className="px-5 py-4">
                      <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${Number(product.stock_quantity || 0) <= Number(product.reorder_level || 0) ? 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200'}`}>
                        {product.stock_quantity ?? 0}
                      </span>
                    </td>
                    <td className="px-5 py-4">₹{Number(product.selling_price || 0).toFixed(2)}</td>
                    <td className="px-5 py-4 text-sm font-medium text-slate-700 dark:text-slate-300">
                      {Number(product.stock_quantity || 0) <= Number(product.reorder_level || 0) ? 'Reorder' : 'Healthy'}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap gap-2">
                        <button className="rounded-2xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white" onClick={() => startEdit(product)}>Edit</button>
                        <button className="rounded-2xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white" onClick={() => handleDelete(product.id)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Paper>
        </Paper>

        <aside className="space-y-6">
          <Paper elevation={1} sx={{ borderRadius: 4, p: 6, backgroundColor: 'background.paper', color: 'text.primary' }}>
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.28em] text-slate-500 dark:text-slate-400">Quick editor</p>
                <h2 className="mt-3 text-xl font-semibold text-slate-900 dark:text-white">Add new product</h2>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">{editing ? 'Update mode' : 'Fresh entry'}</span>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 grid gap-3">
              <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-900 dark:text-slate-300">
                <strong>Field guide:</strong> <span className="block mt-1">"Cost price" = purchase cost per unit. "Selling price" = display/sales price. "Tax %" = percent tax applied to item. "Reorder level" = threshold to flag low stock.</span>
              </div>
              <input name="name" placeholder="Product name" value={form.name} onChange={handleChange} required className="rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100" />
              <input name="barcode" placeholder="Barcode" value={form.barcode} onChange={handleChange} className="rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100" />
              <input name="sku" placeholder="SKU" value={form.sku} onChange={handleChange} className="rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100" />
              <select name="category_id" value={form.category_id} onChange={handleChange} className="rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
                <option value="">Choose category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </select>
              <div>
                <div className="mb-2 text-xs text-slate-500 dark:text-slate-400">Size / Color</div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input name="size" placeholder="Size (eg. M, L, 32)" value={form.size} onChange={handleChange} className="rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100" />
                  <div className="relative">
                    <input name="color" placeholder="Color (name or #hex)" value={form.color} onChange={handleChange} className="w-full rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 pr-12 text-sm text-slate-900 outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100" />
                    <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-6 w-6 rounded-full border border-slate-300" style={{ background: form.color || 'transparent' }} />
                  </div>
                </div>
              </div>

              <div>
                <div className="mt-3 mb-2 text-xs text-slate-500 dark:text-slate-400">Cost / Selling price</div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input type="number" name="cost_price" placeholder="Cost price" value={form.cost_price} onChange={handleChange} className="rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100" />
                  <input type="number" name="selling_price" placeholder="Selling price" value={form.selling_price} onChange={handleChange} className="rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100" />
                </div>
              </div>

              <div>
                <div className="mt-3 mb-2 text-xs text-slate-500 dark:text-slate-400">Tax % / Reorder level</div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input type="number" name="tax_rate" placeholder="Tax %" value={form.tax_rate} onChange={handleChange} className="rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100" />
                  <input type="number" name="reorder_level" placeholder="Reorder level" value={form.reorder_level} onChange={handleChange} className="rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100" />
                </div>
              </div>
              <button type="submit" className="rounded-3xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700">{editing ? 'Update Product' : 'Add Product'}</button>
              {editing && <button type="button" onClick={resetForm} className="rounded-3xl border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900">Cancel</button>}
            </form>
          </Paper>

          <Paper elevation={1} sx={{ borderRadius: 4, p: 6, backgroundColor: 'background.paper', color: 'text.primary' }}>
            <div className="flex flex-col gap-4">
              <div>
                <p className="text-sm uppercase tracking-[0.28em] text-slate-500 dark:text-slate-400">Stock control</p>
                <h2 className="mt-3 text-xl font-semibold text-slate-900 dark:text-white">Adjust inventory</h2>
              </div>
              <form onSubmit={handleStockSubmit} className="grid gap-3">
                <select value={stockAction} onChange={(event) => setStockAction(event.target.value)} className="rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
                  <option value="IN">Receive stock</option>
                  <option value="OUT">Reduce stock</option>
                </select>
                <input type="number" min="1" value={stockQuantity} onChange={(event) => setStockQuantity(event.target.value)} className="rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100" placeholder="Quantity" />
                <input value={stockReason} onChange={(event) => setStockReason(event.target.value)} placeholder="Reason" className="rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100" />
                <button type="submit" className="rounded-3xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white hover:bg-sky-700">Update stock</button>
              </form>
              <div className="rounded-3xl border border-slate-100 bg-slate-50 p-4 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                <p className="font-semibold">Selected product</p>
                <p>{selectedProduct?.name || 'None selected'}</p>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Pick a row in the table to bring it into the editor.</p>
              </div>
            </div>
          </Paper>

          <Paper elevation={1} sx={{ borderRadius: 4, p: 6, backgroundColor: 'background.paper', border: '1px solid', borderColor: 'divider' }}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm uppercase tracking-[0.28em] text-slate-500 dark:text-slate-400">Categories</p>
                <h2 className="mt-3 text-xl font-semibold text-slate-900 dark:text-white">Product types</h2>
              </div>
            </div>
            <form onSubmit={handleCategorySubmit} className="mt-5 flex gap-3">
              <input value={categoryName} onChange={(event) => setCategoryName(event.target.value)} placeholder="New category" className="flex-1 rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100" />
              <button type="submit" className="rounded-3xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700">Add</button>
            </form>
            <div className="mt-5 flex flex-wrap gap-2">
              {categories.map((category) => (
                <span key={category.id} className="rounded-full border border-slate-200 bg-slate-100 px-4 py-2 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">{category.name}</span>
              ))}
            </div>
          </Paper>
        </aside>
      </div>
    </div>
  )
}
