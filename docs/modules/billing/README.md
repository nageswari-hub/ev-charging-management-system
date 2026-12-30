# Billing, Finance & Tariff Dashboard (Member 2)

Owner: **Member 2** (`@member-2-billing`)  
API Prefix: `/api/billing`  
Exclusive Paths: `server/modules/billing/`, `public/modules/billing/`, `tests/billing.test.js`, `docs/modules/billing/`

## REST API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/billing/summary` | Finance KPIs (`totalRevenue`, `todayRevenue`, `totalKwhBilled`, `paidInvoices`, `pendingCdrs`, `failedInvoices`, `avgSessionValue`) |
| `GET` | `/api/billing/revenue-series` | 7-day gross collection trend (`Mon`–`Sun`) for SVG bar chart |
| `GET` | `/api/billing/tariffs` | List all active & inactive tariff plans |
| `POST` | `/api/billing/tariffs` | Create tariff plan (`201 Created`) |
| `PATCH` | `/api/billing/tariffs/:id/toggle` | Activate or deactivate tariff plan |
| `GET` | `/api/billing/cdrs?status=&search=` | Filtered Charge Detail Records (CDRs) |
| `POST` | `/api/billing/cdrs/:id/invoice` | Generate invoice from Pending CDR (`201 Created`, `409` if duplicate) |
| `GET` | `/api/billing/invoices` | Payment & invoice ledger |
| `PATCH` | `/api/billing/invoices/:id/status` | Transition invoice to `Paid`, `Refunded`, or `Failed` |
| `GET` | `/api/billing/invoices/export.csv` | RFC-4180 CSV download (`ev-invoices.csv`) |

## Tariff Matching Priority

When `operations:session.stopped` fires, `selectActiveTariff()` resolves pricing in order:
1. Active tariff matching exact `connectorType` (`CCS2`, `Type 2`, `CHAdeMO`)
2. Active fallback tariff with `connectorType === 'All'`
3. First active tariff in store
4. Safe default fallback (`TRF-DEFAULT`: ₹15/kWh, ₹15 connection fee, 18% GST)

## Pricing & GST Calculation (`pricing.js`)

- `energyCost = roundMoney(energyKwh * ratePerKwh)`
- `connectionFee = roundMoney(tariff.connectionFee)`
- `idleCost = roundMoney(idleMinutes * idleFeePerMin)`
- `subtotal = roundMoney(energyCost + connectionFee + idleCost)`
- `gst = roundMoney(subtotal * taxPct / 100)`
- `grandTotal = roundMoney(subtotal + gst)`

All currency values display using `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })` with 2 decimals.

## Cross-Module Event Contracts (`docs/contracts/events-v1.json`)

- **Consumes:** `operations:session.stopped` → idempotently creates one `Pending` CDR per `sessionId`
- **Publishes:**
  - `billing:cdr.created`
  - `billing:invoice.paid`

## Settlement & Reconciliation Workflow

1. Charging session stops in **Operations** → CDR auto-created as **`Pending`**.
2. Finance clicks **Generate Invoice** → CDR moves to **`Invoiced`**, invoice created as **`Unpaid`**.
3. Upon payment confirmation, mark **`Paid`** (emits `billing:invoice.paid`).
4. For disputes, issue **`Refund`** (closes invoice cleanly as **`Refunded`**).
5. Export **`ev-invoices.csv`** for accounting reconciliation.

## Verification

```powershell
node tests/smoke.test.js
node tests/billing.test.js
```
