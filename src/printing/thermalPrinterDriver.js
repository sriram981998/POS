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
  await api.printDocument({
    html,
    printerName: settings.printerName || undefined,
    silent: true, // Thermal printers always print silently/auto
    options: {
      pageSize: settings.pageSize || '80mm',
    },
  })
}
