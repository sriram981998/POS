import React, { useEffect, useState, useMemo } from 'react'
import {
  Box, Card, CardContent, Typography, TextField, Button,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  IconButton, Chip, Dialog, DialogTitle, DialogContent, DialogActions,
  MenuItem, Grid, InputAdornment, Alert
} from '@mui/material'
import { 
  Add as AddIcon, Edit as EditIcon, Delete as DeleteIcon, 
  Search, Inventory2 as InventoryIcon, AddBox as AddBoxIcon
} from '@mui/icons-material'
import { useStore } from '../store'
import { attachBarcodeListener } from '../barcode/scanner'

export default function Inventory() {
  const { products, loadProducts, addProduct, updateProduct, deleteProduct, categories, loadCategories, addCategory, stockMovement } = useStore()

  useEffect(() => {
    loadProducts()
    loadCategories()
  }, [loadProducts, loadCategories])

  const [search, setSearch] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [form, setForm] = useState({
    id: null,
    name: '',
    category_id: '',
    sku: '',
    barcode: '',
    size: '',
    color: '',
    cost_price: 0,
    selling_price: 0,
    reorder_level: 0,
  })

  const [isStockModalOpen, setIsStockModalOpen] = useState(false)
  const [stockForm, setStockForm] = useState({
    productId: null,
    productName: '',
    type: 'IN',
    quantity: '',
    reason: ''
  })

  useEffect(() => {
    if (isModalOpen) {
      const detach = attachBarcodeListener((code) => {
        setForm((prev) => ({ ...prev, barcode: code }))
      })
      return detach
    }
  }, [isModalOpen])

  const filteredProducts = useMemo(() => {
    if (!search.trim()) return products
    const q = search.toLowerCase()
    return products.filter((p) => {
      const text = [p.name, p.sku, p.barcode].filter(Boolean).join(' ').toLowerCase()
      return text.includes(q)
    })
  }, [products, search])

  const openModal = (product = null) => {
    if (product) {
      setForm({
        id: product.id,
        name: product.name || '',
        category_id: product.category_id || '',
        sku: product.sku || '',
        barcode: product.barcode || '',
        size: product.size || '',
        color: product.color || '',
        cost_price: product.cost_price || 0,
        selling_price: product.selling_price || 0,
        reorder_level: product.reorder_level || 0,
      })
    } else {
      setForm({
        id: null,
        name: '',
        category_id: '',
        sku: '',
        barcode: '',
        size: '',
        color: '',
        cost_price: 0,
        selling_price: 0,
        reorder_level: 0,
      })
    }
    setIsModalOpen(true)
  }

  const closeModal = () => setIsModalOpen(false)

  const openStockModal = (product) => {
    setStockForm({
      productId: product.id,
      productName: product.name,
      type: 'IN',
      quantity: '',
      reason: ''
    })
    setIsStockModalOpen(true)
  }

  const closeStockModal = () => setIsStockModalOpen(false)

  const handleChange = (e) => {
    const { name, value } = e.target
    const numericFields = ['cost_price', 'selling_price', 'reorder_level']
    setForm((prev) => ({
      ...prev,
      [name]: numericFields.includes(name) ? value : value,
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const payload = {
      ...form,
      category_id: form.category_id ? Number(form.category_id) : null,
      cost_price: Number(form.cost_price) || 0,
      selling_price: Number(form.selling_price) || 0,
      reorder_level: Number(form.reorder_level) || 0,
    }

    try {
      if (form.id) {
        await updateProduct(payload)
      } else {
        await addProduct(payload)
      }
      closeModal()
    } catch (err) {
      alert(err.message || 'Failed to save product.')
    }
  }

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this product?')) {
      try {
        await deleteProduct(id)
      } catch (err) {
        alert(err.message || 'Failed to delete product.')
      }
    }
  }

  const handleStockSubmit = async (e) => {
    e.preventDefault()
    try {
      await stockMovement({
        productId: stockForm.productId,
        type: stockForm.type,
        quantity: Number(stockForm.quantity),
        reason: stockForm.reason
      })
      closeStockModal()
    } catch (err) {
      alert(err.message || 'Failed to update stock.')
    }
  }

  return (
    <Box sx={{ p: 2 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', mb: 4, gap: 2 }}>
        <Box>
          <Typography variant="h4" component="h2" gutterBottom>Inventory Management</Typography>
          <Typography variant="body2" color="text.secondary">
            Manage your products, pricing, and stock levels.
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <TextField
            size="small"
            placeholder="Search items..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search fontSize="small" />
                </InputAdornment>
              ),
            }}
            sx={{ width: 300, bgcolor: 'background.paper' }}
          />
          <Button 
            variant="contained" 
            color="primary" 
            startIcon={<AddIcon />} 
            onClick={() => openModal()}
          >
            Add Product
          </Button>
        </Box>
      </Box>

      <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider' }}>
        <TableContainer sx={{ maxHeight: 'calc(100vh - 250px)' }}>
          <Table stickyHeader>
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>SKU / Barcode</TableCell>
                <TableCell>Category</TableCell>
                <TableCell align="right">Price</TableCell>
                <TableCell align="center">Stock</TableCell>
                <TableCell align="center">Status</TableCell>
                <TableCell align="center">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredProducts.map((p) => {
                const isLowStock = Number(p.stock_quantity) <= Number(p.reorder_level)
                const isOutOfStock = Number(p.stock_quantity) <= 0
                return (
                  <TableRow key={p.id} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight={500}>{p.name}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {p.size ? `Size: ${p.size} ` : ''} {p.color ? `Color: ${p.color}` : ''}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{p.sku || '—'}</Typography>
                      <Typography variant="caption" color="text.secondary">{p.barcode}</Typography>
                    </TableCell>
                    <TableCell>
                      {categories.find((c) => c.id === p.category_id)?.name || 'Uncategorized'}
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="body2" fontWeight={600}>₹{Number(p.selling_price).toFixed(2)}</Typography>
                      <Typography variant="caption" color="text.secondary">Cost: ₹{Number(p.cost_price).toFixed(2)}</Typography>
                    </TableCell>
                    <TableCell align="center">
                      <Typography variant="body2" fontWeight={600}>{p.stock_quantity ?? 0}</Typography>
                    </TableCell>
                    <TableCell align="center">
                      {isOutOfStock ? (
                        <Chip label="Out of Stock" color="error" size="small" variant="outlined" />
                      ) : isLowStock ? (
                        <Chip label="Low Stock" color="warning" size="small" variant="outlined" />
                      ) : (
                        <Chip label="In Stock" color="success" size="small" variant="outlined" />
                      )}
                    </TableCell>
                    <TableCell align="center">
                      <IconButton size="small" color="success" onClick={() => openStockModal(p)} title="Adjust Stock">
                        <AddBoxIcon fontSize="small" />
                      </IconButton>
                      <IconButton size="small" color="primary" onClick={() => openModal(p)} title="Edit">
                        <EditIcon fontSize="small" />
                      </IconButton>
                      <IconButton size="small" color="error" onClick={() => handleDelete(p.id)} title="Delete">
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                )
              })}
              {filteredProducts.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 6, color: 'text.secondary' }}>
                    <InventoryIcon sx={{ fontSize: 48, mb: 2, opacity: 0.2 }} />
                    <Typography>No products found.</Typography>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      {/* Product Form Modal */}
      <Dialog open={isModalOpen} onClose={closeModal} maxWidth="md" fullWidth>
        <DialogTitle sx={{ pb: 1 }}>
          <Typography variant="h5" fontWeight={600}>
            {form.id ? 'Edit Product' : 'New Product'}
          </Typography>
        </DialogTitle>
        <form onSubmit={handleSubmit}>
          <DialogContent dividers sx={{ p: 4 }}>
            <Alert severity="info" sx={{ mb: 4, borderRadius: 2 }}>
              Make sure to select the text field before scanning a barcode so the scanner fills it correctly.
            </Alert>
            
            <Grid container spacing={3}>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="Product Name" name="name" value={form.name} onChange={handleChange} required />
              </Grid>
              <Grid item xs={12} sm={6}>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <TextField fullWidth select label="Category" name="category_id" value={form.category_id} onChange={handleChange}>
                    <MenuItem value="">Uncategorized</MenuItem>
                    {categories.map((c) => (
                      <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
                    ))}
                  </TextField>
                  <Button variant="outlined" onClick={async () => {
                    const name = window.prompt('Enter new category name:');
                    if (name) {
                      await addCategory({ name });
                      loadCategories();
                    }
                  }}>New</Button>
                </Box>
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="SKU (Optional)" name="sku" value={form.sku} onChange={handleChange} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="Barcode (Scan or Type)" name="barcode" value={form.barcode} onChange={handleChange} />
              </Grid>

              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="Size (Optional)" name="size" value={form.size} onChange={handleChange} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="Color (Optional)" name="color" value={form.color} onChange={handleChange} />
              </Grid>

              <Grid item xs={12} sm={4}>
                <TextField fullWidth type="number" label="Cost Price (₹)" name="cost_price" value={form.cost_price} onChange={handleChange} required inputProps={{ min: 0, step: '0.01' }} />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField fullWidth type="number" label="Selling Price (₹)" name="selling_price" value={form.selling_price} onChange={handleChange} required inputProps={{ min: 0, step: '0.01' }} />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField fullWidth type="number" label="Reorder Level" name="reorder_level" value={form.reorder_level} onChange={handleChange} required inputProps={{ min: 0 }} />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions sx={{ p: 3, pt: 2 }}>
            <Button onClick={closeModal} color="inherit">Cancel</Button>
            <Button type="submit" variant="contained" color="primary">Save Product</Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Stock Adjustment Modal */}
      <Dialog open={isStockModalOpen} onClose={closeStockModal} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ pb: 1 }}>
          <Typography variant="h6" fontWeight={600}>
            Adjust Stock
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {stockForm.productName}
          </Typography>
        </DialogTitle>
        <form onSubmit={handleStockSubmit}>
          <DialogContent dividers sx={{ p: 3 }}>
            <Grid container spacing={3}>
              <Grid item xs={12}>
                <TextField 
                  fullWidth 
                  select 
                  label="Movement Type" 
                  value={stockForm.type} 
                  onChange={(e) => setStockForm({...stockForm, type: e.target.value})}
                >
                  <MenuItem value="IN">Add Stock (IN)</MenuItem>
                  <MenuItem value="OUT">Remove Stock (OUT)</MenuItem>
                </TextField>
              </Grid>
              <Grid item xs={12}>
                <TextField 
                  fullWidth 
                  type="number" 
                  label="Quantity" 
                  value={stockForm.quantity} 
                  onChange={(e) => setStockForm({...stockForm, quantity: e.target.value})} 
                  required 
                  inputProps={{ min: 1 }} 
                />
              </Grid>
              <Grid item xs={12}>
                <TextField 
                  fullWidth 
                  label="Reason (Optional)" 
                  value={stockForm.reason} 
                  onChange={(e) => setStockForm({...stockForm, reason: e.target.value})} 
                  placeholder={stockForm.type === 'IN' ? 'e.g. New delivery' : 'e.g. Damaged goods'}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions sx={{ p: 3, pt: 2 }}>
            <Button onClick={closeStockModal} color="inherit">Cancel</Button>
            <Button type="submit" variant="contained" color="primary">Update Stock</Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  )
}
