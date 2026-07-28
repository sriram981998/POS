export function getInvoiceModel(invoiceData, shopSettings) {
  // Convert raw invoice data into a format suitable for both normal and thermal printers.
  return {
    shopName: shopSettings?.shopName || 'Shop POS',
    shopAddress: shopSettings?.shopAddress || '',
    shopPhone: shopSettings?.shopPhone || '',
    gstin: shopSettings?.gstin || '',
    invoicePrefix: shopSettings?.invoicePrefix || 'INV-',
    
    invoiceId: invoiceData.id,
    invoiceNo: `${shopSettings?.invoicePrefix || 'INV-'}${invoiceData.id.toString().padStart(4, '0')}`,
    customerName: invoiceData.customer_name || 'Walk-in',
    customerPhone: invoiceData.customer_phone || '',
    date: new Date().toLocaleString(),
    
    items: invoiceData.items.map(item => ({
      name: item.name || 'Item',
      qty: item.quantity,
      price: item.unit_price,
      total: item.line_total
    })),
    
    subtotal: invoiceData.subtotal,
    discount: invoiceData.discount,
    tax: invoiceData.tax,
    total: invoiceData.total,
    paymentMode: invoiceData.payment_mode,
    createdBy: invoiceData.created_by || 'System',
    
    totalFormatted: `₹${invoiceData.total.toFixed(2)}`,
  };
}
