/**
 * Thermal (58mm/80mm) receipt printer driver.
 * Users edit a SIMPLE plain-text template (settings.thermalTemplateHtml);
 * it is converted to styled HTML here. Legacy full-HTML templates are
 * still supported and passed through as-is.
 */
import { DEFAULT_THERMAL_TEMPLATE, THERMAL_DOC_CSS, buildInvoiceVars, renderSimpleDocument } from './templates'

export async function printInvoiceThermal(invoiceModel, settings = {}) {
  // Determine paper width based on page size setting
  const paperWidth = (settings.pageSize === '58mm') ? '200px' : '302px'
  const template = settings.thermalTemplateHtml || DEFAULT_THERMAL_TEMPLATE
  const vars = buildInvoiceVars(invoiceModel, { paperWidth })

  // Backward compatibility: an old saved template that is already full HTML
  let html
  if (/<html[\s>]/i.test(template)) {
    const { renderTemplate } = await import('./templates')
    html = renderTemplate(template, vars)
  } else {
    html = renderSimpleDocument(template, vars, THERMAL_DOC_CSS, `Receipt ${invoiceModel.invoiceNo}`)
  }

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
