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
    // Support both camelCase (from Billing.jsx) and snake_case (from DB) field names
    customerName: invoiceData.customerName || invoiceData.customer_name || 'Walk-in',
    customerPhone: invoiceData.customerPhone || invoiceData.customer_phone || '',
    date: new Date().toLocaleString(),
    
    items: invoiceData.items.map(item => ({
      name: item.name || 'Item',
      qty: item.quantity,
      price: Number(item.unit_price) || 0,
      total: Number(item.line_total) || 0,
    })),
    
    subtotal: Number(invoiceData.subtotal) || 0,
    discount: Number(invoiceData.discount) || 0,
    total: Number(invoiceData.total) || 0,
    paymentMode: invoiceData.payment_mode || invoiceData.paymentMode || 'cash',
    createdBy: invoiceData.created_by || invoiceData.createdBy || 'System',
    
    totalFormatted: `₹${(Number(invoiceData.total) || 0).toFixed(2)}`,
  };
}
