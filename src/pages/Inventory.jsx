import React, { useEffect, useState, useMemo, useRef } from 'react'
import {
  Box, Card, Typography, TextField, Button,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  IconButton, Chip, Dialog, DialogTitle, DialogContent, DialogActions,
  MenuItem, Grid, InputAdornment, Alert, Autocomplete, Tooltip,
  ToggleButton, ToggleButtonGroup, Divider, Stack
} from '@mui/material'
import {
  Add as AddIcon, Edit as EditIcon, Delete as DeleteIcon,
  Search, Inventory2 as InventoryIcon, AddBox as AddBoxIcon,
  Print as PrintIcon, QrCode as QrCodeIcon, Refresh as RefreshIcon
} from '@mui/icons-material'
import { useStore } from '../store'
import { attachBarcodeListener } from '../barcode/scanner'

// ---------- Price Code Encoder ----------
const PRICE_CODE_MAP = { '1': 'A', '2': 'M', '3': 'B', '4': 'I', '5': 'K', '6': 'a', '7': 'T', '8': 'E', '9': 'X', '0': 't' }
function encodePriceCode(amount) {
  const str = String(Math.round(Number(amount) || 0))
  return str.split('').map(d => PRICE_CODE_MAP[d] || d).join('')
}
function buildPriceLabel(sellingPrice, minPrice) {
  const sellingCode = encodePriceCode(sellingPrice)
  const minCode = encodePriceCode(minPrice)
  return `${sellingCode}/${minCode}`
}

// ---------- SKU Generator ----------
function generateSku(name, categoryName) {
  const prefix = (name || 'PRD').substring(0, 3).toUpperCase().replace(/[^A-Z]/g, 'X').padEnd(3, 'X')
  const catCode = (categoryName || 'GEN').substring(0, 2).toUpperCase().replace(/[^A-Z]/g, 'X').padEnd(2, 'X')
  const suffix = Date.now().toString(36).toUpperCase().slice(-4)
  return `${prefix}-${catCode}-${suffix}`
}

// ---------- Common Product Suggestions ----------
const CLOTHING_SUGGESTIONS = [
  'Saree', 'Silk Saree', 'Cotton Saree', 'Designer Saree', 'Printed Saree',
  'Lehenga', 'Bridal Lehenga', 'Anarkali Suit', 'Salwar Kameez', 'Churidar',
  'Kurta', 'Kurti', 'Palazzo Set', 'Dupatta', 'Blouse',
  'Dress Material', 'Embroidered Suit', 'Party Wear Suit',
  'Shirt', 'T-Shirt', 'Jeans', 'Trousers', 'Formal Shirt',
  'Sherwani', 'Dhoti', 'Lungi', 'Vest', 'Briefs',
  'Kids Frock', 'Kids Shirt', 'Kids Jeans', 'School Uniform',
  'Jacket', 'Blazer', 'Sweater', 'Cardigan', 'Hoodie',
  'Nightwear', 'Lingerie Set', 'Innerwear',
  'Dupatta', 'Stole', 'Scarf', 'Belt', 'Socks',
]

const SIZE_OPTIONS = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', 'Free Size', '26', '28', '30', '32', '34', '36', '38', '40']
const COLOR_OPTIONS = ['Black', 'White', 'Red', 'Blue', 'Green', 'Yellow', 'Pink', 'Purple', 'Orange', 'Brown', 'Grey', 'Navy Blue', 'Maroon', 'Golden', 'Silver', 'Multi-color', 'Cream', 'Beige']

// ---------- Barcode SVG Generator (using simple Code128 pattern) ----------
function BarcodeDisplay({ value, priceLabel, productName }) {
  const canvasRef = useRef(null)
  const [barcodeDataUrl, setBarcodeDataUrl] = useState('')

  useEffect(() => {
    if (!value) return
    // Use bwip-js if available, otherwise render simple bars
    const renderBarcode = async () => {
      try {
        const bwipjs = await import('bwip-js')
        const canvas = canvasRef.current
        if (!canvas) return
        bwipjs.default.toCanvas(canvas, {
          bcid: 'code128',
          text: value,
          scale: 2,
          height: 12,
          includetext: true,
          textxalign: 'center',
          textsize: 8,
        })
        setBarcodeDataUrl(canvas.toDataURL('image/png'))
      } catch (e) {
        console.error('Barcode render error', e)
      }
    }
    renderBarcode()
  }, [value])

  if (!value) return null
  return (
    <Box sx={{ textAlign: 'center', p: 2, border: '1px dashed', borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper' }}>
      <Typography variant="caption" display="block" sx={{ fontWeight: 700, letterSpacing: 1, mb: 0.5 }}>
        {priceLabel}
      </Typography>
      <canvas ref={canvasRef} style={{ maxWidth: '100%', display: barcodeDataUrl ? 'none' : 'block' }} />
      {barcodeDataUrl && <img src={barcodeDataUrl} alt="barcode" style={{ maxWidth: '100%' }} />}
      <Typography variant="caption" display="block" sx={{ mt: 0.5, color: 'text.secondary', fontSize: '0.65rem' }}>
        {productName}
      </Typography>
    </Box>
  )
}

function printBarcodeLabel({ sku, priceLabel, productName, sellingPrice, size, color }) {
  const canvas = document.querySelector('canvas')
  let barcodeImg = ''
  if (canvas) barcodeImg = canvas.toDataURL('image/png')

  const html = `<!DOCTYPE html><html><head>
  <meta charset="utf-8"/>
  <title>Label</title>
  <style>
    @page { size: 58mm 40mm; margin: 2mm; }
    body { margin: 0; font-family: Arial, sans-serif; }
    .label { width: 54mm; text-align: center; }
    .shop { font-size: 8pt; font-weight: bold; }
    .code { font-size: 9pt; font-weight: bold; letter-spacing: 1px; margin: 2px 0; }
    .barcode img { max-width: 100%; height: auto; }
    .price { font-size: 10pt; font-weight: bold; }
    .detail { font-size: 6pt; color: #555; }
  </style></head><body>
  <div class="label">
    <div class="shop">Sri Ambica Collections</div>
    <div class="code">${priceLabel}</div>
    <div class="barcode">${barcodeImg ? `<img src="${barcodeImg}"/>` : `<div style="font-family:monospace;font-size:8pt;">${sku}</div>`}</div>
    <div class="price">MRP: ₹${sellingPrice}</div>
    <div class="detail">${[productName, size, color].filter(Boolean).join(' | ')}</div>
  </div>
  </body></html>`

  const win = window.open('', '_blank', 'width=300,height=250')
  if (win) {
    win.document.write(html)
    win.document.close()
    win.focus()
    setTimeout(() => { win.print(); win.close() }, 500)
  }
}

// ---------- Main Component ----------
export default function Inventory() {
  const {
    products, loadProducts, addProduct, updateProduct, deleteProduct,
    categories, loadCategories, addCategory, stockMovement
  } = useStore()

  useEffect(() => {
    loadProducts()
    loadCategories()
  }, [loadProducts, loadCategories])

  const [search, setSearch] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isBarcodeModalOpen, setIsBarcodeModalOpen] = useState(false)
  const [barcodeProduct, setBarcodeProduct] = useState(null)
  const emptyForm = {
    id: null, name: '', category_id: '', sku: '', barcode: '',
    size: '', color: '', cost_price: '', selling_price: '', min_price: '', reorder_level: 0,
  }
  const [form, setForm] = useState(emptyForm)

  const [isStockModalOpen, setIsStockModalOpen] = useState(false)
  const [stockForm, setStockForm] = useState({ productId: null, productName: '', type: 'IN', quantity: '', reason: '' })

  // Validation warning for min price
  const minPriceWarning = useMemo(() => {
    const sp = Number(form.selling_price)
    const mp = Number(form.min_price)
    if (mp > 0 && sp > 0 && mp >= sp) return 'Min price should be less than selling price'
    return ''
  }, [form.selling_price, form.min_price])

  // Auto-generate SKU whenever name or category changes
  const autoSku = useMemo(() => {
    const catName = categories.find(c => c.id === Number(form.category_id))?.name || ''
    return generateSku(form.name, catName)
  }, [form.name, form.category_id, categories])

  // Price code label
  const priceLabel = useMemo(() => buildPriceLabel(form.selling_price, form.min_price), [form.selling_price, form.min_price])

  useEffect(() => {
    if (isModalOpen && !form.id) {
      setForm(prev => ({ ...prev, sku: autoSku, barcode: autoSku }))
    }
  }, [autoSku, isModalOpen, form.id])

  useEffect(() => {
    if (isModalOpen) {
      const detach = attachBarcodeListener((code) => setForm(prev => ({ ...prev, barcode: code })))
      return detach
    }
  }, [isModalOpen])

  const filteredProducts = useMemo(() => {
    if (!search.trim()) return products
    const q = search.toLowerCase()
    return products.filter(p => [p.name, p.sku, p.barcode].filter(Boolean).join(' ').toLowerCase().includes(q))
  }, [products, search])

  const openModal = (product = null) => {
    if (product) {
      setForm({
        id: product.id, name: product.name || '', category_id: product.category_id || '',
        sku: product.sku || '', barcode: product.barcode || '', size: product.size || '',
        color: product.color || '', cost_price: product.cost_price || '', selling_price: product.selling_price || '',
        min_price: product.min_price || '', reorder_level: product.reorder_level || 0,
      })
    } else {
      setForm(emptyForm)
    }
    setIsModalOpen(true)
  }

  const openBarcodeModal = (product) => {
    setBarcodeProduct(product)
    setIsBarcodeModalOpen(true)
  }

  const openStockModal = (product) => {
    setStockForm({ productId: product.id, productName: product.name, type: 'IN', quantity: '', reason: '' })
    setIsStockModalOpen(true)
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (minPriceWarning) return
    const payload = {
      ...form,
      category_id: form.category_id ? Number(form.category_id) : null,
      cost_price: Number(form.cost_price) || 0,
      selling_price: Number(form.selling_price) || 0,
      min_price: Number(form.min_price) || 0,
      reorder_level: Number(form.reorder_level) || 0,
    }
    try {
      if (form.id) { await updateProduct(payload) } else { await addProduct(payload) }
      setIsModalOpen(false)
    } catch (err) { alert(err.message || 'Failed to save product.') }
  }

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this product?')) {
      try { await deleteProduct(id) } catch (err) { alert(err.message || 'Failed to delete product.') }
    }
  }

  const handleStockSubmit = async (e) => {
    e.preventDefault()
    try {
      await stockMovement({ productId: stockForm.productId, type: stockForm.type, quantity: Number(stockForm.quantity), reason: stockForm.reason })
      setIsStockModalOpen(false)
    } catch (err) { alert(err.message || 'Failed to update stock.') }
  }

  return (
    <Box sx={{ p: 2 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', mb: 4, gap: 2 }}>
        <Box>
          <Typography variant="h4" component="h2" gutterBottom>Inventory Management</Typography>
          <Typography variant="body2" color="text.secondary">Manage products, stock, pricing and barcode labels.</Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <TextField size="small" placeholder="Search items..." value={search} onChange={e => setSearch(e.target.value)}
            InputProps={{ startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> }}
            sx={{ width: 280, bgcolor: 'background.paper' }} />
          <Button variant="contained" color="primary" startIcon={<AddIcon />} onClick={() => openModal()}>Add Product</Button>
        </Box>
      </Box>

      {/* Table */}
      <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider' }}>
        <TableContainer sx={{ maxHeight: 'calc(100vh - 250px)' }}>
          <Table stickyHeader size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>SKU / Barcode</TableCell>
                <TableCell>Category</TableCell>
                <TableCell align="right">Prices</TableCell>
                <TableCell align="center">Stock</TableCell>
                <TableCell align="center">Status</TableCell>
                <TableCell align="center">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredProducts.map(p => {
                const isLow = Number(p.stock_quantity) > 0 && Number(p.stock_quantity) <= Number(p.reorder_level)
                const isOut = Number(p.stock_quantity) <= 0
                const pLabel = buildPriceLabel(p.selling_price, p.min_price)
                return (
                  <TableRow key={p.id} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>{p.name}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {[p.size && `Size: ${p.size}`, p.color && `Color: ${p.color}`].filter(Boolean).join(' • ')}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>{p.sku || '—'}</Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>{p.barcode}</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{categories.find(c => c.id === p.category_id)?.name || 'Uncategorized'}</Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="body2" fontWeight={700}>₹{Number(p.selling_price).toFixed(2)}</Typography>
                      <Typography variant="caption" color="text.secondary">Cost: ₹{Number(p.cost_price).toFixed(2)}</Typography>
                      {p.min_price > 0 && <Typography variant="caption" color="warning.main" display="block">Min: ₹{Number(p.min_price).toFixed(2)}</Typography>}
                      {pLabel !== '/' && <Chip label={pLabel} size="small" sx={{ fontSize: '0.6rem', height: 18, mt: 0.5 }} />}
                    </TableCell>
                    <TableCell align="center">
                      <Typography variant="body2" fontWeight={700}>{p.stock_quantity ?? 0}</Typography>
                    </TableCell>
                    <TableCell align="center">
                      {isOut ? <Chip label="Out of Stock" color="error" size="small" variant="outlined" />
                        : isLow ? <Chip label="Low Stock" color="warning" size="small" variant="outlined" />
                          : <Chip label="In Stock" color="success" size="small" variant="outlined" />}
                    </TableCell>
                    <TableCell align="center">
                      <Tooltip title="Adjust Stock"><IconButton size="small" color="success" onClick={() => openStockModal(p)}><AddBoxIcon fontSize="small" /></IconButton></Tooltip>
                      <Tooltip title="Print Barcode Label"><IconButton size="small" color="secondary" onClick={() => openBarcodeModal(p)}><QrCodeIcon fontSize="small" /></IconButton></Tooltip>
                      <Tooltip title="Edit"><IconButton size="small" color="primary" onClick={() => openModal(p)}><EditIcon fontSize="small" /></IconButton></Tooltip>
                      <Tooltip title="Delete"><IconButton size="small" color="error" onClick={() => handleDelete(p.id)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
                    </TableCell>
                  </TableRow>
                )
              })}
              {filteredProducts.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 8 }}>
                    <InventoryIcon sx={{ fontSize: 56, mb: 2, opacity: 0.15 }} />
                    <Typography color="text.secondary">No products found.</Typography>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      {/* ---- Product Form Modal ---- */}
      <Dialog open={isModalOpen} onClose={() => setIsModalOpen(false)} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ pb: 0 }}>
          <Typography variant="h5" fontWeight={700}>{form.id ? 'Edit Product' : 'New Product'}</Typography>
          <Typography variant="body2" color="text.secondary">Fill in product details. SKU and barcode are auto-generated from name.</Typography>
        </DialogTitle>
        <form onSubmit={handleSubmit}>
          <DialogContent sx={{ pt: 2, pb: 1 }}>
            <Grid container spacing={2.5}>

              {/* Name with autocomplete */}
              <Grid item xs={12} sm={7}>
                <Autocomplete
                  freeSolo
                  options={CLOTHING_SUGGESTIONS}
                  value={form.name}
                  onInputChange={(_, val) => setForm(prev => ({ ...prev, name: val }))}
                  renderInput={(params) => (
                    <TextField {...params} label="Product Name *" name="name" required fullWidth
                      helperText="Start typing or pick a common clothing item" />
                  )}
                />
              </Grid>

              {/* Category */}
              <Grid item xs={12} sm={5}>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <TextField fullWidth select label="Category" name="category_id" value={form.category_id} onChange={handleChange}>
                    <MenuItem value="">Uncategorized</MenuItem>
                    {categories.map(c => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
                  </TextField>
                  <Tooltip title="Add new category">
                    <Button variant="outlined" sx={{ minWidth: 52 }} onClick={async () => {
                      const name = window.prompt('New category name:')
                      if (name) { await addCategory({ name }); loadCategories() }
                    }}>+Cat</Button>
                  </Tooltip>
                </Box>
              </Grid>

              {/* SKU (auto-generated, editable) */}
              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="SKU (Auto-generated)" name="sku" value={form.sku} onChange={handleChange}
                  InputProps={{
                    endAdornment: (
                      <InputAdornment position="end">
                        <Tooltip title="Re-generate SKU">
                          <IconButton size="small" onClick={() => setForm(prev => ({ ...prev, sku: autoSku, barcode: autoSku }))}>
                            <RefreshIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </InputAdornment>
                    )
                  }}
                  helperText="Auto-generated from name. You can edit it." />
              </Grid>

              {/* Barcode */}
              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="Barcode (Scan or Type)" name="barcode" value={form.barcode} onChange={handleChange}
                  helperText="Scan a physical barcode or keep the auto-generated one." />
              </Grid>

              {/* Size */}
              <Grid item xs={12} sm={4}>
                <Autocomplete freeSolo options={SIZE_OPTIONS} value={form.size}
                  onInputChange={(_, val) => setForm(prev => ({ ...prev, size: val }))}
                  renderInput={(params) => <TextField {...params} label="Size (Optional)" />} />
              </Grid>

              {/* Color */}
              <Grid item xs={12} sm={4}>
                <Autocomplete freeSolo options={COLOR_OPTIONS} value={form.color}
                  onInputChange={(_, val) => setForm(prev => ({ ...prev, color: val }))}
                  renderInput={(params) => <TextField {...params} label="Color (Optional)" />} />
              </Grid>

              {/* Reorder Level */}
              <Grid item xs={12} sm={4}>
                <TextField fullWidth type="number" label="Reorder Level" name="reorder_level"
                  value={form.reorder_level} onChange={handleChange} inputProps={{ min: 0 }} />
              </Grid>

              <Grid item xs={12}><Divider><Typography variant="caption" color="text.secondary">Pricing</Typography></Divider></Grid>

              {/* Cost Price */}
              <Grid item xs={12} sm={4}>
                <TextField fullWidth type="number" label="Cost Price (₹) *" name="cost_price"
                  value={form.cost_price} onChange={handleChange} required inputProps={{ min: 0, step: '0.01' }}
                  helperText="Purchase cost per unit" />
              </Grid>

              {/* Selling Price */}
              <Grid item xs={12} sm={4}>
                <TextField fullWidth type="number" label="Selling Price (₹) *" name="selling_price"
                  value={form.selling_price} onChange={handleChange} required inputProps={{ min: 0, step: '0.01' }}
                  helperText="Listed price for customer" />
              </Grid>

              {/* Min Price */}
              <Grid item xs={12} sm={4}>
                <TextField fullWidth type="number" label="Min Price (₹)" name="min_price"
                  value={form.min_price} onChange={handleChange} inputProps={{ min: 0, step: '0.01' }}
                  error={!!minPriceWarning} helperText={minPriceWarning || 'Selling price after discount cannot go below this'} />
              </Grid>

              {/* Price Code Preview */}
              {(form.cost_price || form.min_price) && (
                <Grid item xs={12}>
                  <Alert severity="info" sx={{ borderRadius: 2 }}>
                    <strong>Price Label Code:</strong> <code style={{ fontSize: '1rem', letterSpacing: 2 }}>{priceLabel}</code>
                    <Typography variant="caption" display="block" sx={{ mt: 0.5 }}>
                      Cost ₹{form.cost_price} → <strong>{encodePriceCode(form.cost_price)}</strong> / Min ₹{form.min_price} → <strong>{encodePriceCode(form.min_price)}</strong>
                    </Typography>
                  </Alert>
                </Grid>
              )}

              {/* Barcode Preview */}
              {form.barcode && (
                <Grid item xs={12}>
                  <BarcodeDisplay value={form.barcode} priceLabel={priceLabel} productName={form.name} />
                </Grid>
              )}

            </Grid>
          </DialogContent>
          <DialogActions sx={{ p: 3, pt: 1 }}>
            <Button onClick={() => setIsModalOpen(false)} color="inherit">Cancel</Button>
            <Button type="submit" variant="contained" color="primary" disabled={!!minPriceWarning}>
              Save Product
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* ---- Barcode / Label Print Modal ---- */}
      <Dialog open={isBarcodeModalOpen} onClose={() => setIsBarcodeModalOpen(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle>
          <Typography variant="h6" fontWeight={700}>Barcode Label</Typography>
          <Typography variant="body2" color="text.secondary">{barcodeProduct?.name}</Typography>
        </DialogTitle>
        <DialogContent>
          {barcodeProduct && (
            <Stack spacing={2}>
              <BarcodeDisplay
                value={barcodeProduct.barcode || barcodeProduct.sku}
                priceLabel={buildPriceLabel(barcodeProduct.selling_price, barcodeProduct.min_price)}
                productName={barcodeProduct.name}
              />
              <Box sx={{ bgcolor: 'background.default', p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
                <Grid container spacing={1} sx={{ fontSize: '0.8rem' }}>
                  <Grid item xs={6}><Typography variant="caption" color="text.secondary">SKU</Typography><Typography variant="body2" fontWeight={600} sx={{ fontFamily: 'monospace' }}>{barcodeProduct.sku}</Typography></Grid>
                  <Grid item xs={6}><Typography variant="caption" color="text.secondary">MRP</Typography><Typography variant="body2" fontWeight={700} color="primary">₹{Number(barcodeProduct.selling_price).toFixed(2)}</Typography></Grid>
                  <Grid item xs={6}><Typography variant="caption" color="text.secondary">Price Code</Typography><Typography variant="body2" fontWeight={600} sx={{ fontFamily: 'monospace', letterSpacing: 1 }}>{buildPriceLabel(barcodeProduct.selling_price, barcodeProduct.min_price)}</Typography></Grid>
                  <Grid item xs={6}><Typography variant="caption" color="text.secondary">Min Price</Typography><Typography variant="body2">{barcodeProduct.min_price > 0 ? `₹${Number(barcodeProduct.min_price).toFixed(2)}` : '—'}</Typography></Grid>
                </Grid>
              </Box>
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setIsBarcodeModalOpen(false)} color="inherit">Close</Button>
          <Button variant="contained" startIcon={<PrintIcon />} onClick={() => {
            if (barcodeProduct) {
              printBarcodeLabel({
                sku: barcodeProduct.barcode || barcodeProduct.sku,
                priceLabel: buildPriceLabel(barcodeProduct.selling_price, barcodeProduct.min_price),
                productName: barcodeProduct.name,
                sellingPrice: Number(barcodeProduct.selling_price).toFixed(2),
                size: barcodeProduct.size,
                color: barcodeProduct.color,
              })
            }
          }}>Print Label</Button>
        </DialogActions>
      </Dialog>

      {/* ---- Stock Adjustment Modal ---- */}
      <Dialog open={isStockModalOpen} onClose={() => setIsStockModalOpen(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ pb: 1 }}>
          <Typography variant="h6" fontWeight={700}>Adjust Stock</Typography>
          <Typography variant="body2" color="text.secondary">{stockForm.productName}</Typography>
        </DialogTitle>
        <form onSubmit={handleStockSubmit}>
          <DialogContent dividers sx={{ p: 3 }}>
            <Stack spacing={3}>
              <ToggleButtonGroup value={stockForm.type} exclusive fullWidth
                onChange={(_, val) => val && setStockForm(p => ({ ...p, type: val }))}>
                <ToggleButton value="IN" color="success" sx={{ fontWeight: 700 }}>+ Add Stock</ToggleButton>
                <ToggleButton value="OUT" color="error" sx={{ fontWeight: 700 }}>- Remove Stock</ToggleButton>
              </ToggleButtonGroup>
              <TextField fullWidth type="number" label="Quantity" value={stockForm.quantity}
                onChange={e => setStockForm(p => ({ ...p, quantity: e.target.value }))}
                required inputProps={{ min: 1 }} />
              <TextField fullWidth label="Reason (Optional)" value={stockForm.reason}
                onChange={e => setStockForm(p => ({ ...p, reason: e.target.value }))}
                placeholder={stockForm.type === 'IN' ? 'e.g. New delivery' : 'e.g. Damaged goods'} />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ p: 2 }}>
            <Button onClick={() => setIsStockModalOpen(false)} color="inherit">Cancel</Button>
            <Button type="submit" variant="contained" color={stockForm.type === 'IN' ? 'success' : 'error'}>Update Stock</Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  )
}
