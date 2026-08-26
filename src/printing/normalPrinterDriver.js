/**
 * Normal (A4/A5/Letter) invoice printer driver.
 * Users edit a SIMPLE plain-text template (settings.invoiceTemplateHtml);
 * it is converted to styled HTML here. Legacy full-HTML templates are
 * still supported and passed through as-is.
 */
import { DEFAULT_NORMAL_TEMPLATE, NORMAL_DOC_CSS, buildInvoiceVars, renderSimpleDocument } from './templates'

export async function printInvoiceNormal(invoiceModel, settings = {}) {
  const template = settings.invoiceTemplateHtml || DEFAULT_NORMAL_TEMPLATE
  const vars = buildInvoiceVars(invoiceModel)

  // Backward compatibility: an old saved template that is already full HTML
  let html
  if (/<html[\s>]/i.test(template)) {
    const { renderTemplate } = await import('./templates')
    html = renderTemplate(template, vars)
  } else {
    html = renderSimpleDocument(template, vars, NORMAL_DOC_CSS, `Invoice ${invoiceModel.invoiceNo}`)
  }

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
