/**
 * Editable print & message templates.
 *
 * Syntax supported:
 *   {{variable}}                      — simple substitution
 *   {{#items}} ... {{/items}}         — repeated once per cart/invoice item
 *   {{#if variable}} ... {{/if}}      — rendered only when variable is truthy
 * Inside the items loop the extra variables are available:
 *   {{name}} {{qty}} {{price}} {{total}} {{itemIndex}}
 */

export const TEMPLATE_VARIABLE_NOTES = [
  '{{shopName}}, {{shopAddress}}, {{shopPhone}}, {{gstin}}',
  '{{invoiceNo}}, {{date}}, {{cashier}}',
  '{{customerName}}, {{customerPhone}}',
  '{{subtotal}}, {{discount}}, {{total}}',
  '{{paymentMode}}, {{paymentModeUpper}}',
  '{{#items}} ... {{/items}} with {{name}}, {{qty}}, {{price}}, {{total}}, {{itemIndex}}',
  '{{#if customerPhone}} ... {{/if}}, {{#if hasDiscount}} ... {{/if}}, {{#if gstin}} ... {{/if}}',
]

/**
 * Simple default templates — PLAIN TEXT, no HTML knowledge required.
 * Formatting rules understood by the printer drivers:
 *   == Text        → centred heading (shop name line)
 *   --             → divider line (alone on its own line)
 *   **text**       → bold
 *   blank line     → vertical spacing
 * Everything else is printed as-is after {{variables}} are filled in.
 */

export const DEFAULT_NORMAL_TEMPLATE = `== {{shopName}}
{{shopAddress}}
Ph: {{shopPhone}}{{#if gstin}} | GSTIN: {{gstin}}{{/if}}
--
Billed To: {{customerName}}{{#if customerPhone}} | Ph: {{customerPhone}}{{/if}}
Invoice: {{invoiceNo}} | Date: {{date}}
Cashier: {{cashier}}
--
{{#items}}{{itemIndex}}. {{name}}
   {{qty}} × ₹{{price}} = ₹{{total}}
{{/items}}--
Subtotal: ₹{{subtotal}}
{{#if hasDiscount}}Discount: -₹{{discount}}
🎉 You Saved: ₹{{discount}}
{{/if}}**TOTAL ({{paymentModeUpper}}): ₹{{total}}**

Thank you for shopping with us!`

export const DEFAULT_THERMAL_TEMPLATE = `== {{shopName}}
{{shopAddress}}
Ph: {{shopPhone}}
{{#if gstin}}GSTIN: {{gstin}}
{{/if}}--
Receipt: {{invoiceNo}} | {{date}}
Cashier: {{cashier}}
{{#if isRealCustomer}}Customer: {{customerName}}{{#if customerPhone}} | {{customerPhone}}{{/if}}
{{/if}}--
{{#items}}{{name}}
{{qty}} x ₹{{price}} = ₹{{total}}
{{/items}}--
Subtotal: ₹{{subtotal}}
{{#if hasDiscount}}Discount: -₹{{discount}}
{{/if}}**TOTAL ({{paymentModeUpper}}): ₹{{total}}**
{{#if hasDiscount}}🎉 YOU SAVED: ₹{{discount}}
{{/if}}--
Thank you! Please visit again.`

export const DEFAULT_WHATSAPP_TEMPLATE = `🛍️ *{{shopName}}*
{{#if shopAddress}}📍 {{shopAddress}}
{{/if}}{{#if shopPhone}}☎️ {{shopPhone}}
{{/if}}━━━━━━━━━━━━━━━━━━━━
🧾 *TAX INVOICE*
🔖 Invoice No: {{invoiceNo}}
📅 {{date}}
💳 Payment: {{paymentModeUpper}}

👤 {{customerName}}
{{#if customerPhone}}📱 {{customerPhone}}
{{/if}}━━━━━━━━━━━━━━━━━━━━
🛒 *ITEMS*
{{#items}}▪️ *{{itemIndex}}. {{name}}* — ₹{{price}}
   Qty: {{qty}}  |  *Total: ₹{{total}}*
{{/items}}━━━━━━━━━━━━━━━━━━━━
💰 Subtotal: ₹{{subtotal}}
{{#if hasDiscount}}🏷️ Discount: -₹{{discount}}
{{/if}}✅ *TOTAL PAID: ₹{{total}}*

🙏 Thank you for shopping with us!`

function substituteVars(text, vars) {
  return text.replace(/\{\{(\w+)\}\}/g, (match, key) => {
    const value = vars[key]
    return value === undefined || value === null ? '' : String(value)
  })
}

function renderConditionals(text, vars) {
  const re = /\{\{#if (\w+)\}\}([\s\S]*?)\{\{\/if\}\}/
  let out = text
  let match
  while ((match = re.exec(out)) !== null) {
    const truthy = Boolean(vars[match[1]])
    // Use a function replacement so "$" sequences in the body are safe
    out = out.replace(match[0], () => (truthy ? match[2] : ''))
  }
  return out
}

export function renderTemplate(template, vars) {
  if (!template) return ''
  const loopRe = /\{\{#items\}\}([\s\S]*?)\{\{\/items\}\}/
  let out = template

  const loopMatch = loopRe.exec(out)
  if (loopMatch) {
    const items = Array.isArray(vars.items) ? vars.items : []
    const renderedItems = items.map((item, index) => {
      const scope = { ...vars, ...item, itemIndex: index + 1 }
      return renderConditionals(substituteVars(loopMatch[1], scope), scope)
    }).join('')
    out = out.replace(loopRe, () => renderedItems)
  }

  out = renderConditionals(out, vars)
  out = substituteVars(out, vars)
  return out
}

export function buildInvoiceVars(model, extras = {}) {
  const money = (n) => (Number(n) || 0).toFixed(2)
  return {
    shopName: model.shopName,
    shopAddress: model.shopAddress,
    shopPhone: model.shopPhone,
    gstin: model.gstin,
    invoiceId: model.invoiceId,
    invoiceNo: model.invoiceNo,
    date: model.date,
    customerName: model.customerName || 'Walk-in',
    customerPhone: model.customerPhone || '',
    isRealCustomer: model.customerName && model.customerName !== 'Walk-in' ? true : '',
    cashier: model.createdBy || 'System',
    subtotal: money(model.subtotal),
    discount: money(model.discount),
    total: money(model.total),
    totalFormatted: model.totalFormatted || `₹${money(model.total)}`,
    paymentMode: model.paymentMode || 'cash',
    paymentModeUpper: (model.paymentMode || 'cash').toUpperCase(),
    hasDiscount: Number(model.discount) > 0 ? true : '',
    itemCount: Array.isArray(model.items) ? model.items.length : 0,
    items: (Array.isArray(model.items) ? model.items : []).map((i) => ({
      name: i.name,
      qty: i.qty,
      price: money(i.price),
      total: money(i.total),
    })),
    ...extras,
  }
}

/**
 * Renders the WhatsApp invoice message.
 * Uses settings.whatsappTemplate when provided, else the built-in default.
 */
export function renderWhatsappMessage(model, customTemplate) {
  return renderTemplate(customTemplate || DEFAULT_WHATSAPP_TEMPLATE, buildInvoiceVars(model))
}

// ── Simple text → print HTML ─────────────────────────────────────────────
// Users edit plain-text templates; these stylesheets turn them into
// properly styled print documents.

export const NORMAL_DOC_CSS = `
  body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; padding: 40px; color: #333; font-size: 14px; }
  .title { text-align: center; font-size: 26px; font-weight: bold; color: #111; margin: 0 0 4px; }
  .line { margin: 3px 0; }
  .gap { height: 8px; }
  hr { border: none; border-bottom: 2px solid #e5e5e5; margin: 18px 0; }
  strong { font-weight: 700; }
`

export const THERMAL_DOC_CSS = `
  @page { margin: 0; }
  body { font-family: 'Courier New', Courier, monospace; margin: 0; padding: 10px; width: {{paperWidth}}; font-size: 12px; color: #000; }
  .title { text-align: center; font-size: 16px; font-weight: bold; margin: 0 0 2px; }
  .line { margin: 2px 0; }
  .gap { height: 4px; }
  hr { border: none; border-top: 1px dashed #000; margin: 8px 0; }
  strong { font-weight: bold; }
`

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/**
 * Converts a simple plain-text template into a full printable HTML document.
 * Rules: "== Text" → centred heading, "--" → divider, blank line → spacing,
 * "**text**" → bold. Legacy full-HTML templates are detected by the drivers
 * and passed through untouched.
 */
export function renderSimpleDocument(template, vars, css, title) {
  const expanded = renderTemplate(template || '', vars)
  const body = expanded.replace(/\r/g, '').split('\n').map((rawLine) => {
    const line = rawLine.trim()
    if (!line) return '<div class="gap"></div>'
    if (line === '--') return '<hr/>'
    if (line.startsWith('== ')) return `<div class="title">${escapeHtml(line.slice(3))}</div>`
    const content = escapeHtml(line).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    return `<div class="line">${content}</div>`
  }).join('\n')

  const finalCss = css.replace('{{paperWidth}}', vars.paperWidth || '302px')
  return `<!DOCTYPE html>
<html>
  <head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>${finalCss}</style></head>
  <body>${body}</body>
</html>`
}
