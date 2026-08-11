/**
 * Normal (A4/A5/Letter) invoice printer driver.
 * @param {object} invoiceModel - Output of getInvoiceModel()
 * @param {object} settings - Shop settings (printerName, pageSize, silentPrint)
 */
export async function printInvoiceNormal(invoiceModel, settings = {}) {
  const html = `
    <html>
      <head>
        <title>Invoice ${invoiceModel.invoiceNo}</title>
        <style>
          body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; padding: 40px; color: #333; }
          .header { text-align: center; margin-bottom: 30px; }
          .header h1 { margin: 0; font-size: 24px; color: #111; }
          .header p { margin: 4px 0; color: #555; font-size: 14px; }
          .details { display: flex; justify-content: space-between; margin-bottom: 30px; font-size: 14px; border-bottom: 2px solid #eee; padding-bottom: 20px; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
          th, td { padding: 12px; text-align: left; border-bottom: 1px solid #ddd; }
          th { background: #f9f9f9; font-weight: 600; }
          .text-right { text-align: right; }
          .totals { width: 300px; margin-left: auto; }
          .totals-row { display: flex; justify-content: space-between; padding: 8px 0; font-size: 14px; }
          .totals-row.bold { font-weight: bold; font-size: 18px; border-top: 2px solid #333; padding-top: 12px; }
          .savings { background: #e8f5e9; border: 2px solid #4caf50; border-radius: 4px; padding: 12px; margin: 12px 0; text-align: center; }
          .savings-text { font-size: 16px; color: #2e7d32; font-weight: bold; margin: 0; }
          .savings-amount { font-size: 20px; color: #1b5e20; font-weight: bold; margin: 4px 0; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>${invoiceModel.shopName}</h1>
          <p>${invoiceModel.shopAddress}</p>
          <p>Ph: ${invoiceModel.shopPhone} ${invoiceModel.gstin ? `| GSTIN: ${invoiceModel.gstin}` : ''}</p>
        </div>
        
        <div class="details">
          <div>
            <p><strong>Billed To:</strong> ${invoiceModel.customerName}</p>
            ${invoiceModel.customerPhone ? `<p>Phone: ${invoiceModel.customerPhone}</p>` : ''}
          </div>
          <div class="text-right">
            <p><strong>Invoice No:</strong> ${invoiceModel.invoiceNo}</p>
            <p><strong>Date:</strong> ${invoiceModel.date}</p>
            <p><strong>Cashier:</strong> ${invoiceModel.createdBy}</p>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th class="text-right">Qty</th>
              <th class="text-right">Price</th>
              <th class="text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            ${invoiceModel.items.map(item => `
              <tr>
                <td>${item.name}</td>
                <td class="text-right">${item.qty}</td>
                <td class="text-right">₹${item.price.toFixed(2)}</td>
                <td class="text-right">₹${item.total.toFixed(2)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div class="totals">
          <div class="totals-row">
            <span>Subtotal</span>
            <span>₹${invoiceModel.subtotal.toFixed(2)}</span>
          </div>
          <div class="totals-row">
            <span>Discount</span>
            <span>-₹${invoiceModel.discount.toFixed(2)}</span>
          </div>
          ${invoiceModel.discount > 0 ? `
          <div class="savings">
            <p class="savings-text">🎉 You Saved</p>
            <p class="savings-amount">₹${invoiceModel.discount.toFixed(2)}</p>
          </div>
          ` : ''}
          <div class="totals-row bold">
            <span>Total (${invoiceModel.paymentMode.toUpperCase()})</span>
            <span>₹${invoiceModel.total.toFixed(2)}</span>
          </div>
        </div>
      </body>
    </html>
  `;
  
  const { default: api } = await import('../electronApi')
  const isSilent = settings.silentPrint === true || settings.silentPrint === 'true'
  console.log('[Print] Invoking print with silent:', isSilent, 'printerName:', settings.printerName)
  
  try {
    await api.printDocument({
      html,
      printerName: settings.printerName || undefined,
      silent: isSilent,
      options: {
        pageSize: settings.pageSize || 'A4',
      },
    })
    console.log('[Print] Print completed successfully')
  } catch (err) {
    console.error('[Print] Error:', err)
    throw err
  }
}
