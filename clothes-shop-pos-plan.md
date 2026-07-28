# Clothes Shop Management System — Execution Plan

**Type:** Offline Desktop POS Application
**Scope:** Single shop
**Core modules:** Billing, Inventory, Pricing, Maintenance/Admin, Reports

---

## 1. Overview

A standalone desktop application that runs fully offline on the shop's PC, storing all
data in a local database. It handles day-to-day billing at the counter, tracks stock
levels in real time as sales happen, manages pricing/discounts, and gives the owner
basic reports and admin tools.

**Design principles**
- Offline-first: no internet dependency for core operations
- Single-file local database (easy manual backup — just copy the file)
- Fast billing screen — optimized for speed at checkout, not clicks
- Simple enough for non-technical shop staff to use

---

## 2. Tech Stack (recommended)

| Layer | Choice |
|---|---|
| App shell | Electron |
| UI | React + Tailwind CSS |
| Local database | SQLite (via `better-sqlite3`) |
| State management | Zustand or React Context |
| Printing | Custom **print abstraction layer** (see §3.4) — supports both a normal printer (A4/A5 via Electron's `webContents.print()` / PDF) and a thermal roll printer (58mm/80mm via `electron-pos-printer`, ESC/POS commands) |
| Barcode scanning | USB barcode scanner (HID/keyboard-emulation type — no driver needed, works as fast keystroke input in any focused text field) |
| Barcode generation | `jsbarcode` or `bwip-js` (render Code128/EAN13 barcodes for printing product labels) |
| Packaging | `electron-builder` (produces .exe / .dmg installer) |

**Alternative:** Python + PyQt + SQLite, if hardware integration (barcode/printer/cash
drawer) becomes the priority over UI polish.

---

## 3. Core Modules & Features

### 3.1 Billing / POS
- **Barcode-first item entry:** scanning a product's barcode adds it straight to the
  cart (scanner input is captured by a persistent listener on the billing screen, so the
  cashier doesn't need to click into a field first)
- Fast item search (by name, barcode, or SKU) as a fallback when there's no barcode
- Cart with quantity, size, color variants
- Auto price lookup + manual discount override (% or flat)
- Multiple payment modes: cash, card, UPI (mark as paid, no live gateway needed offline)
- Split payment support
- Generate & print invoice/receipt — cashier picks **normal printer** or **thermal
  roll printer** per bill, or it defaults to whatever is set in Settings (see §3.4)
- Hold/resume a bill (for walk-away customers)
- Returns & exchanges linked to original invoice

### 3.2 Inventory Management
- **Barcode-first stock entry:** scanning a barcode during "Add/Receive Stock" either
  (a) auto-fills the matching product and prompts for quantity received, or
  (b) if the barcode is unrecognized, opens a new-product form pre-filled with the
  scanned code, ready for the rest of the details
- Add/edit products with: name, category, size, color, SKU/barcode, cost price, selling price
- Stock in (purchase entry from supplier) and stock out (auto on sale)
- Low-stock alerts / reorder threshold
- Stock adjustment (damage, loss, manual correction) with reason log
- Barcode generation & printing for new items that don't come with one from the supplier
  (e.g., in-house tags for tailored/altered items)
- Category/brand/supplier tagging for filtering

### 3.3 Pricing
- Base price + tax rate per item/category
- Support for MRP vs selling price
- Seasonal/bulk discount rules (e.g., "Buy 2 Get 10% off")
- Price history log (so you can see when/why a price changed)

### 3.4 Scalable Printing (normal printer + thermal roll printer)
- Every printable document (invoice, barcode label) is rendered from **one shared
  template model**, then handed to whichever print driver is active — the layout logic
  isn't duplicated per printer type
- **Normal printer path:** renders the invoice as a clean A4/A5 HTML/PDF layout and
  sends it to any Windows/system printer via the standard print dialog
- **Thermal roll printer path:** renders a narrow 58mm or 80mm layout and sends raw
  ESC/POS commands via `electron-pos-printer` (auto-cuts the paper if the printer supports it)
- **Settings → Printing:** pick default printer type (Normal / Thermal 58mm / Thermal
  80mm), select the specific Windows printer/port, and set a default (with the option to
  override per-invoice at checkout)
- Same architecture reused for barcode label printing (small thermal labels or A4 label
  sheets for a normal printer)
- New printer models can be added later by writing one new driver module — the rest of
  the app doesn't need to change

### 3.5 Maintenance / Admin
- User accounts with roles (Owner/Admin, Cashier) and PIN or password login
- Activity log (who billed what, who edited stock/prices)
- Data backup & restore (export/import the SQLite file, or scheduled auto-backup to USB/local folder)
- Shop settings: shop name, address, GSTIN, invoice numbering, printer setup

### 3.6 Reports & Analytics
- Daily/weekly/monthly sales summary
- Best-selling items, slow-moving stock
- Profit margin report (selling price − cost price)
- Stock valuation report (current inventory worth)
- GST summary report (for filing)

---

## 4. Database Schema (outline)

```
products        (id, name, category_id, sku, barcode, size, color, cost_price,
                 selling_price, tax_rate, reorder_level, created_at)

categories      (id, name)

suppliers       (id, name, contact, address)

stock_entries   (id, product_id, type[IN/OUT/ADJUST], quantity, reason,
                 reference_invoice_id, created_at)

invoices        (id, invoice_no, customer_name, customer_phone, subtotal,
                 discount, tax, total, payment_mode, status, created_at, created_by)

invoice_items   (id, invoice_id, product_id, quantity, unit_price, discount, tax, line_total)

price_history   (id, product_id, old_price, new_price, changed_by, changed_at)

users           (id, name, role, pin_hash)

activity_log    (id, user_id, action, details, timestamp)

settings        (key, value)   -- shop name, GSTIN, invoice prefix, default_printer_type
                                -- (normal/thermal58/thermal80), printer_name/port, etc.
```

---

## 5. Application Structure

```
clothes-shop-pos/
├── electron/              # Electron main process
│   ├── main.js
│   └── preload.js
├── src/                   # React frontend
│   ├── pages/
│   │   ├── Billing.jsx
│   │   ├── Inventory.jsx
│   │   ├── Pricing.jsx
│   │   ├── Reports.jsx
│   │   └── Settings.jsx
│   ├── components/
│   ├── store/              # state management
│   ├── db/                 # SQLite queries
│   ├── printing/            # print abstraction layer
│   │   ├── templateModel.js  # shared invoice/label data model
│   │   ├── normalPrinterDriver.js
│   │   └── thermalPrinterDriver.js
│   └── barcode/             # scanner input listener + barcode label rendering
├── db/
│   └── shop.sqlite          # local database file (gitignored, backed up separately)
├── assets/
├── package.json
└── electron-builder.yml
```

---

## 6. Development Phases & Milestones

| Phase | Deliverable | Est. effort |
|---|---|---|
| **Phase 0 — Setup** | Electron + React boilerplate, SQLite connected, app shell with navigation | 2–3 days |
| **Phase 1 — Inventory core** | Product CRUD, categories, stock in/out, barcode scan-to-add-stock / scan-to-lookup | 5–6 days |
| **Phase 2 — Billing core** | Cart, checkout, invoice generation, stock auto-deduction, barcode scan-to-cart | 5–6 days |
| **Phase 3 — Pricing & discounts** | Discount rules, price history, tax handling | 2–3 days |
| **Phase 4 — Printing** | Print abstraction layer; normal-printer (A4/PDF) driver + thermal (58mm/80mm ESC/POS) driver; printer settings screen; barcode label printing | 4–5 days |
| **Phase 5 — Reports** | Sales/stock/profit reports with date filters | 3–4 days |
| **Phase 6 — Admin & security** | User roles, PIN login, activity log, backup/restore | 3–4 days |
| **Phase 7 — Polish & packaging** | UI polish, error handling, `.exe`/`.dmg` build, installer testing | 3–4 days |

**Total estimate:** ~4–6 weeks for a single developer working part-time; faster with focused full-time effort.

---

## 7. Hardware Checklist

- [ ] Barcode scanner (USB, keyboard-emulation/HID type — plug and play, no driver code
      needed; works for both billing and inventory)
- [ ] A normal printer (any A4-capable inkjet/laser you already use) — for full-page invoices
- [ ] A thermal roll printer (58mm or 80mm) — for quick receipt-style invoices; confirm
      whether it needs a USB or network/Bluetooth connection so the right driver is used
- [ ] Optional: cash drawer (usually triggered via the receipt printer)
- [ ] Optional: barcode label printer or A4 label sheets (for printing your own product tags)

---

## 8. Non-Functional Requirements

- **Offline-first:** must work with zero internet connection
- **Backup:** automatic daily backup of the SQLite file to a local folder or USB
- **Data safety:** confirm-before-delete on products/invoices; soft-delete where possible
- **Performance:** billing screen should respond instantly even with 10,000+ products
- **GST compliance:** invoice format should include GSTIN, HSN codes, tax breakup if the shop is GST-registered

---

## 9. Next Steps

1. Confirm final feature list (any POS-specific needs like loyalty points, layaway/credit sales?)
2. Set up the project skeleton (Phase 0)
3. Build Inventory module first — since Billing depends on it
4. Iterate module by module per the phase table above

---

*This plan is a starting point — happy to help scaffold the actual project code, starting with Phase 0, whenever you're ready.*
