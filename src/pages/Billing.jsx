import React, { useEffect, useMemo, useState } from 'react'
import { 
  Box, Card, CardContent, Typography, TextField, MenuItem, 
  Button, Table, TableBody, TableCell, TableContainer, 
  TableHead, TableRow, Chip, IconButton, Grid, Divider, Alert, Checkbox, FormControlLabel
} from '@mui/material'
import { Delete as DeleteIcon, ShoppingCart, PointOfSale, Search, AddShoppingCart } from '@mui/icons-material'
import { useStore } from '../store'
import { attachBarcodeListener } from '../barcode/scanner'
import { getInvoiceModel } from '../printing/templateModel'
import { printInvoiceNormal } from '../printing/normalPrinterDriver'
import { printInvoiceThermal } from '../printing/thermalPrinterDriver'
import api from '../electronApi'

// Price code encoder helper functions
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

export default function Billing() {
  const {
    products, loadProducts,
    cart, addToCart, removeFromCart, updateCartQuantity, checkout, clearCart,
    discounts, loadDiscounts,
    settings
  } = useStore()

  const [search, setSearch] = useState('')
  const [paymentMode, setPaymentMode] = useState('cash')
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [selectedDiscountId, setSelectedDiscountId] = useState('')
  const [customDiscount, setCustomDiscount] = useState('')
  const [sendWhatsApp, setSendWhatsApp] = useState(false)
  const [feedback, setFeedback] = useState('Scan a barcode or search for an item to begin billing.')
  const [feedbackSeverity, setFeedbackSeverity] = useState('info')

  useEffect(() => {
    loadProducts()
    loadDiscounts()

    const detach = attachBarcodeListener(async (code) => {
      const product = await api.getProductByBarcode(code)
      if (product) {
        handleAddToCart(product, 1)
      } else {
        setFeedback('Scanned barcode was not found in inventory.')
        setFeedbackSeverity('error')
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
  
  let discountAmount = 0;
  if (selectedDiscountId === 'custom') {
    discountAmount = Number(customDiscount) || 0;
  } else {
    const activeDiscount = discounts.find(d => d.id === Number(selectedDiscountId));
    if (activeDiscount && subtotal >= (activeDiscount.min_subtotal || 0)) {
      if (activeDiscount.type === 'PERCENT') {
        discountAmount = (subtotal * activeDiscount.amount) / 100;
      } else {
        discountAmount = activeDiscount.amount;
      }
    }
  }
  
  const total = subtotal - discountAmount
  const totalItems = cart.reduce((sum, line) => sum + line.quantity, 0)

  const handleAddToCart = (product, quantity = 1) => {
    const currentInCart = cart.find((line) => line.product.id === product.id)?.quantity || 0
    const availableStock = Number(product.stock_quantity || 0)

    if (availableStock <= 0 || currentInCart + quantity > availableStock) {
      setFeedback(`${product.name} is out of stock.`)
      setFeedbackSeverity('warning')
      return
    }

    addToCart(product, quantity)
    setFeedback(`Added ${product.name} to the bill.`)
    setFeedbackSeverity('success')
  }

  const handleQuantityChange = (productId, qty) => {
    const product = products.find((item) => item.id === productId)
    const maxStock = Number(product?.stock_quantity || 0)
    const quantity = Math.max(1, Number(qty) || 1)
    updateCartQuantity(productId, Math.min(maxStock || quantity, quantity))
  }

  const handleCheckout = async () => {
    // Enforce min_price: check that discounted price per item is not below min_price
    const discountRatio = subtotal > 0 ? discountAmount / subtotal : 0
    const violatingItems = cart.filter(line => {
      const mp = Number(line.product.min_price || 0)
      if (mp <= 0) return false
      const discountedUnitPrice = line.product.selling_price * (1 - discountRatio)
      return discountedUnitPrice < mp
    })
    if (violatingItems.length > 0) {
      const names = violatingItems.map(l => l.product.name).join(', ')
      setFeedback(`Discount would drop price below minimum for: ${names}. Please reduce discount.`)
      setFeedbackSeverity('error')
      return
    }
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
        setFeedbackSeverity('info')
        
        const fullInvoice = {
          id: invoiceId,
          ...invoiceData,
          items: invoiceItems,
          subtotal,
          total,
        };
        const model = getInvoiceModel(fullInvoice, settings);
        
        try {
          if (settings.printerType === 'thermal') {
            await printInvoiceThermal(model, settings);
          } else {
            await printInvoiceNormal(model, settings);
          }
          setFeedback(`Invoice ${invoiceId} created and printed (${settings.printerType || 'normal'}).`)
          setFeedbackSeverity('success')
        } catch (printErr) {
          console.error('Print failed', printErr)
          setFeedback(`Invoice ${invoiceId} created. Print failed: ${printErr?.message || 'unknown error'}`)
          setFeedbackSeverity('warning')
        }

        setPaymentMode('cash')
        setCustomerName('')
        setCustomerPhone('')
        setSelectedDiscountId('')
        setCustomDiscount('')
        setSendWhatsApp(false)
        
        // Send WhatsApp if checked
        if (sendWhatsApp && customerPhone) {
          try {
            const invoiceItems = cart.map((i) => ({
              name: i.product.name,
              quantity: i.quantity,
              unit_price: i.product.selling_price,
              line_total: i.product.selling_price * i.quantity,
            }))
            
            const text = createWhatsAppMessage(invoiceItems)
            const number = customerPhone.replace(/\D/g, '')
            const params = new URLSearchParams({ text })
            const whatsappUrl = `https://api.whatsapp.com/send?phone=${encodeURIComponent(number)}&${params.toString()}`
            
            await api.openExternal(whatsappUrl)
            setFeedback(`Invoice ${invoiceId} created. WhatsApp opened.`)
            setFeedbackSeverity('success')
          } catch (waErr) {
            console.error('WhatsApp failed', waErr)
            setFeedback(`Invoice created but WhatsApp failed: ${waErr?.message || 'unknown error'}`)
            setFeedbackSeverity('warning')
          }
        }
        clearCart()
      }
    } catch (error) {
      setFeedback(error.message || 'Checkout failed.')
      setFeedbackSeverity('error')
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
    setFeedbackSeverity('info')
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
      setFeedbackSeverity('success')
    }
  }

  const savedCartExists = Boolean(window.localStorage.getItem('savedCart'))

  const createWhatsAppMessage = (invoiceSummary) => {
    const lines = [
      'Hello from Your Shop!',
      '',
      'Here is your invoice summary:',
      `Customer: ${customerName || 'Guest'}`,
      customerPhone ? `Phone: ${customerPhone}` : null,
      '',
      `Subtotal: ₹${subtotal.toFixed(2)}`,
      discountAmount > 0 ? `Discount: -₹${discountAmount.toFixed(2)}` : null,
      `Total: ₹${total.toFixed(2)}`,
      '',
      'Items:',
      ...invoiceSummary.map((item) => `- ${item.name} x${item.quantity} = ₹${(item.unit_price * item.quantity).toFixed(2)}`),
      '',
      'Thank you for shopping with us!',
    ].filter(Boolean)

    return lines.join('\n')
  }

  const handleSendWhatsApp = async () => {
    if (cart.length === 0) {
      setFeedback('Add items to the bill before sending via WhatsApp.')
      setFeedbackSeverity('warning')
      return
    }

    const invoiceItems = cart.map((i) => ({
      name: i.product.name,
      quantity: i.quantity,
      unit_price: i.product.selling_price,
      line_total: i.product.selling_price * i.quantity,
    }))

    const text = createWhatsAppMessage(invoiceItems)
    const number = customerPhone ? customerPhone.replace(/\D/g, '') : ''
    const params = new URLSearchParams({ text })
    const whatsappUrl = number
      ? `https://api.whatsapp.com/send?phone=${encodeURIComponent(number)}&${params.toString()}`
      : `https://api.whatsapp.com/send?${params.toString()}`

    console.log('[WhatsApp] Opening URL:', whatsappUrl)
    try {
      await api.openExternal(whatsappUrl)
      setFeedback('WhatsApp invoice opened successfully.')
      setFeedbackSeverity('success')
    } catch (error) {
      console.error('[WhatsApp] Error:', error)
      setFeedback(error?.message || 'Could not open WhatsApp.')
      setFeedbackSeverity('error')
    }
  }

  return (
    <Box sx={{ p: 2 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', mb: 3, gap: 2 }}>
        <Box>
          <Typography variant="h4" component="h2" gutterBottom>Billing & Checkout</Typography>
          <Typography variant="body2" color="text.secondary">
            Fast barcode-driven billing with stock-aware checkout.
          </Typography>
        </Box>
        {feedback && (
          <Alert severity={feedbackSeverity} sx={{ minWidth: 300, borderRadius: 2 }}>
            {feedback}
          </Alert>
        )}
      </Box>

      <Grid container spacing={4}>
        {/* Products Column */}
        <Grid item xs={12} xl={6}>
          <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider', height: '100%', display: 'flex', flexDirection: 'column' }}>
            <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="h6">Products</Typography>
                <TextField
                  size="small"
                  placeholder="Search by name, SKU or barcode"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  InputProps={{ startAdornment: <Search color="action" sx={{ mr: 1 }} /> }}
                  sx={{ width: 300 }}
                />
              </Box>
              
              <Box sx={{ flex: 1, overflowY: 'auto', maxHeight: 600, pr: 1 }}>
                {filteredProducts.map((product) => {
                  const isOutOfStock = Number(product.stock_quantity || 0) <= 0;
                  return (
                    <Box 
                      key={product.id} 
                      sx={{ 
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center', 
                        p: 2, mb: 1.5, borderRadius: 2, border: '1px solid', borderColor: 'divider',
                        transition: 'all 0.2s',
                        '&:hover': { bgcolor: 'action.hover' }
                      }}
                    >
                      <Box>
                        <Typography variant="subtitle1" fontWeight={600}>{product.name}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          SKU {product.sku || '—'} • Stock {product.stock_quantity ?? 0}
                        </Typography>
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Chip 
                          label={isOutOfStock ? 'Out of stock' : 'Available'} 
                          color={isOutOfStock ? 'error' : 'success'} 
                          size="small" 
                          variant="outlined" 
                        />
                        <Button 
                          variant="contained" 
                          startIcon={<AddShoppingCart />} 
                          onClick={() => handleAddToCart(product, 1)}
                          disabled={isOutOfStock}
                          size="small"
                        >
                          Add
                        </Button>
                      </Box>
                    </Box>
                  )
                })}
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Current Bill Column */}
        <Grid item xs={12} xl={6}>
          <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider', height: '100%', display: 'flex', flexDirection: 'column' }}>
            <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                <Typography variant="h6">Current Bill</Typography>
                <Chip icon={<ShoppingCart />} label={`${totalItems} Items`} color="primary" variant="outlined" />
              </Box>

              <Grid container spacing={2} sx={{ mb: 3 }}>
                <Grid item xs={12} sm={6}>
                  <TextField fullWidth size="small" label="Customer Name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField fullWidth size="small" label="Customer Phone" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField fullWidth select size="small" label="Payment Mode" value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)}>
                    <MenuItem value="cash">Cash</MenuItem>
                    <MenuItem value="card">Card</MenuItem>
                    <MenuItem value="upi">UPI</MenuItem>
                  </TextField>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <TextField fullWidth select size="small" label="Discount" value={selectedDiscountId} onChange={(e) => setSelectedDiscountId(e.target.value)}>
                      <MenuItem value="">No Discount</MenuItem>
                      <MenuItem value="custom">Custom (₹)</MenuItem>
                      {discounts.filter(d => d.active).map(d => (
                        <MenuItem key={d.id} value={d.id}>
                          {d.name} ({d.type === 'PERCENT' ? `${d.amount}%` : `₹${d.amount}`})
                        </MenuItem>
                      ))}
                    </TextField>
                    {selectedDiscountId === 'custom' && (
                      <TextField 
                        size="small" 
                        type="number" 
                        label="Amount" 
                        value={customDiscount} 
                        onChange={(e) => setCustomDiscount(e.target.value)} 
                        sx={{ width: 140 }}
                        inputProps={{ min: 0 }}
                      />
                    )}
                  </Box>
                </Grid>
              </Grid>

              <TableContainer sx={{ flex: 1, border: '1px solid', borderColor: 'divider', borderRadius: 2, mb: 3, maxHeight: 400 }}>
                <Table stickyHeader size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Item</TableCell>
                      <TableCell align="center">Qty</TableCell>
                      <TableCell align="right">Price</TableCell>
                      <TableCell align="center">Action</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {cart.map((line) => (
                      <TableRow key={line.product.id}>
                        <TableCell>
                          <Typography variant="body2" fontWeight={500}>{line.product.name}</Typography>
                        </TableCell>
                        <TableCell align="center">
                          <TextField 
                            type="number" 
                            size="small" 
                            inputProps={{ min: 1, style: { textAlign: 'center', padding: '4px' } }}
                            value={line.quantity}
                            onChange={(e) => handleQuantityChange(line.product.id, e.target.value)}
                            sx={{ width: 60 }}
                          />
                        </TableCell>
                        <TableCell align="right">
                          ₹{(line.product.selling_price * line.quantity).toFixed(2)}
                        </TableCell>
                        <TableCell align="center">
                          <IconButton color="error" size="small" onClick={() => removeFromCart(line.product.id)}>
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    ))}
                    {cart.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={4} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                          No items added yet.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>

              <Box sx={{ bgcolor: 'background.default', p: 3, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Typography color="text.secondary">Subtotal</Typography>
                  <Typography fontWeight={500}>₹{subtotal.toFixed(2)}</Typography>
                </Box>
                {discountAmount > 0 && (
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography color="success.main">
                      Discount {selectedDiscountId === 'custom' ? '(Custom)' : `(${discounts.find(d => d.id === Number(selectedDiscountId))?.name})`}
                    </Typography>
                    <Typography color="success.main">-₹{discountAmount.toFixed(2)}</Typography>
                  </Box>
                )}
                <Divider sx={{ my: 2 }} />
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                  <Typography variant="h6">Total</Typography>
                  <Box sx={{ textAlign: 'right' }}>
                    <Typography variant="h5" color="primary.main" fontWeight={700}>₹{total.toFixed(2)}</Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace', letterSpacing: 1, display: 'block', mt: 0.5 }}>
                      Code: {encodePriceCode(total)}
                    </Typography>
                  </Box>
                </Box>
                {cart.length > 0 && (
                  <Box sx={{ mt: 2, pt: 2, borderTop: '1px solid', borderColor: 'divider' }}>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1, fontWeight: 600 }}>
                      Item Price Codes (MRP/Min):
                    </Typography>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                      {cart.map((line) => (
                        <Chip
                          key={line.product.id}
                          label={`${line.product.name}: ${buildPriceLabel(line.product.selling_price, line.product.min_price)}`}
                          size="small"
                          variant="outlined"
                          sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}
                        />
                      ))}
                    </Box>
                  </Box>
                )}
              </Box>

              {customerPhone && (
                <Box sx={{ mt: 2, pt: 2, borderTop: '1px solid', borderColor: 'divider' }}>
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={sendWhatsApp}
                        onChange={(e) => setSendWhatsApp(e.target.checked)}
                      />
                    }
                    label="Send invoice to WhatsApp after checkout"
                  />
                </Box>
              )}

              {/* Action Buttons */}
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, mt: 3 }}>
                <Button 
                  variant="contained" 
                  color="primary" 
                  size="large" 
                  startIcon={<PointOfSale />}
                  onClick={handleCheckout} 
                  disabled={cart.length === 0}
                >
                  Checkout & Print
                </Button>
                {!customerPhone && (
                  <Button 
                    variant="outlined" 
                    size="large"
                    onClick={handleSendWhatsApp} 
                    disabled={cart.length === 0}
                    sx={{ minWidth: 160 }}
                  >
                    Send via WhatsApp
                  </Button>
                )}
                <Button 
                  variant="outlined" 
                  size="large"
                  onClick={handleHoldBill} 
                  disabled={cart.length === 0}
                  sx={{ minWidth: 120 }}
                >
                  Hold
                </Button>
                {savedCartExists && (
                  <Button 
                    variant="contained" 
                    color="secondary"
                    size="large"
                    onClick={handleResumeBill} 
                    sx={{ minWidth: 120 }}
                  >
                    Resume
                  </Button>
                )}
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  )
}
