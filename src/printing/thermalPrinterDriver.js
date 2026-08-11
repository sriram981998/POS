/**
 * Thermal (58mm/80mm) receipt printer driver.
 * @param {object} invoiceModel - Output of getInvoiceModel()
 * @param {object} settings - Shop settings (printerName, pageSize, silentPrint)
 */
export async function printInvoiceThermal(invoiceModel, settings = {}) {
  // Determine paper width based on page size setting
  const paperWidth = (settings.pageSize === '58mm') ? '200px' : '302px';

  const html = `
    <html>
      <head>
        <title>Receipt ${invoiceModel.invoiceNo}</title>
        <style>
          @page { margin: 0; }
          body { 
            font-family: 'Courier New', Courier, monospace; 
            margin: 0; 
            padding: 10px; 
            width: ${paperWidth};
            font-size: 12px;
            color: #000;
          }
          .text-center { text-align: center; }
          .text-right { text-align: right; }
          .bold { font-weight: bold; }
          .divider { border-bottom: 1px dashed #000; margin: 8px 0; }
          .header h2 { margin: 0; font-size: 16px; }
          .header p { margin: 2px 0; font-size: 12px; }
          table { width: 100%; border-collapse: collapse; margin-top: 10px; }
          th, td { padding: 4px 0; vertical-align: top; }
          th { border-bottom: 1px dashed #000; text-align: left; }
          .col-qty { width: 15%; text-align: center; }
          .col-price { width: 25%; text-align: right; }
          .col-total { width: 25%; text-align: right; }
          .totals { margin-top: 10px; }
          .totals-row { display: flex; justify-content: space-between; padding: 2px 0; }
          .footer { text-align: center; margin-top: 20px; font-size: 10px; }
          .savings-banner { text-align: center; padding: 8px; margin: 8px 0; border-top: 1px solid #000; border-bottom: 1px solid #000; font-weight: bold; font-size: 11px; }
          .savings-amount-thermal { text-align: center; font-size: 14px; font-weight: bold; margin: 4px 0; }
        </style>
      </head>
      <body>
        <div class="header text-center">
          <h2>${invoiceModel.shopName}</h2>
          <p>${invoiceModel.shopAddress}</p>
          <p>Ph: ${invoiceModel.shopPhone}</p>
          ${invoiceModel.gstin ? `<p>GSTIN: ${invoiceModel.gstin}</p>` : ''}
        </div>
        
        <div class="divider"></div>
        
        <div>
          <p>Receipt: ${invoiceModel.invoiceNo}</p>
          <p>Date: ${invoiceModel.date}</p>
          <p>Cashier: ${invoiceModel.createdBy}</p>
          ${invoiceModel.customerName !== 'Walk-in' ? `<p>Customer: ${invoiceModel.customerName}${invoiceModel.customerPhone ? ` | ${invoiceModel.customerPhone}` : ''}</p>` : ''}
        </div>

        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th class="col-qty">Qty</th>
              <th class="col-price">Price</th>
              <th class="col-total">Total</th>
            </tr>
          </thead>
          <tbody>
            ${invoiceModel.items.map(item => `
              <tr>
                <td>${item.name}</td>
                <td class="col-qty">${item.qty}</td>
                <td class="col-price">${item.price.toFixed(2)}</td>
                <td class="col-total">${item.total.toFixed(2)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div class="divider"></div>

        <div class="totals">
          <div class="totals-row">
            <span>Subtotal:</span>
            <span>${invoiceModel.subtotal.toFixed(2)}</span>
          </div>
          ${invoiceModel.discount > 0 ? `
          <div class="totals-row">
            <span>Discount:</span>
            <span>-${invoiceModel.discount.toFixed(2)}</span>
          </div>` : ''}
          <div class="divider"></div>
          <div class="totals-row bold" style="font-size: 14px;">
            <span>TOTAL (${invoiceModel.paymentMode.toUpperCase()}):</span>
            <span>${invoiceModel.total.toFixed(2)}</span>
          </div>
          ${invoiceModel.discount > 0 ? `
          <div class="divider"></div>
          <div class="savings-banner">🎉 YOU SAVED: ₹${invoiceModel.discount.toFixed(2)}</div>
          ` : ''}
        </div>

        <div class="divider"></div>
        <div class="footer">
          <p>Thank you for shopping with us!</p>
          <p>Please visit again</p>
        </div>
      </body>
    </html>
  `;
  
  const { default: api } = await import('../electronApi')
  const isSilent = settings.silentPrint === true || settings.silentPrint === 'true'
  console.log('[ThermalPrint] Invoking print with silent:', isSilent, 'printerName:', settings.printerName)
  
  try {
    await api.printDocument({
      html,
      printerName: settings.printerName || undefined,
      silent: isSilent,
      options: {
        pageSize: settings.pageSize || '80mm',
      },
    })
    console.log('[ThermalPrint] Print completed successfully')
  } catch (err) {
    console.error('[ThermalPrint] Error:', err)
    throw err
  }
}
