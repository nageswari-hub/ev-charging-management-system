# EV Charging Station Management System (CSMS)

A zero-dependency, modular **EV CSMS** built with a **strict zero-merge-conflict architecture** designed for a **4-member engineering team**, where each member owns **1 complete dashboard** (backend + frontend + isolated JSON data store + tests + docs) with a **30-PR end-to-end delivery plan** (120 PRs total).

## Dashboards & Ownership

| Member | Dashboard | Backend Route Prefix | Exclusive Paths |
|---|---|---|---|
| **Member 1** | Live Operations & NOC | `/api/operations` | `server/modules/operations/`, `public/modules/operations/`, `tests/operations.test.js` |
| **Member 2** | Billing, Finance & Tariff | `/api/billing` | `server/modules/billing/`, `public/modules/billing/`, `tests/billing.test.js` |
| **Member 3** | Maintenance & Diagnostics | `/api/maintenance` | `server/modules/maintenance/`, `public/modules/maintenance/`, `tests/maintenance.test.js` |
| **Member 4** | Energy, Load & Analytics | `/api/energy` | `server/modules/energy/`, `public/modules/energy/`, `tests/energy.test.js` |

## Quick Start

### Option 1: Double-click `start.bat`
Runs the server using `node` from PATH (or `D:\25-12-2026 DATA\Downloads\node.exe`).

### Option 2: PowerShell / Terminal
```powershell
& "D:\25-12-2026 DATA\Downloads\node.exe" D:\ev-charging-management-system\server\index.js
```
Open **http://localhost:3000** in your browser.

## Run Tests
```powershell
& "D:\25-12-2026 DATA\Downloads\node.exe" D:\ev-charging-management-system\tests\smoke.test.js
```

## Team Delivery Plans (PDFs)
Generated in `docs/pdfs/`:
1. `00_Master_Architecture_and_Merge_Free_Plan.pdf`
2. `Member1_Live_Operations_NOC_Dashboard_30PR_Plan.pdf`
3. `Member2_Billing_Finance_Tariff_Dashboard_30PR_Plan.pdf`
4. `Member3_Maintenance_Diagnostics_Dashboard_30PR_Plan.pdf`
5. `Member4_Energy_Load_Analytics_Dashboard_30PR_Plan.pdf`

## Cross-Module Event Contracts (Frozen v1)
- `operations:session.started` → consumed by `energy`
- `operations:session.stopped` → consumed by `billing` (auto-creates CDR draft) & `energy`
- `operations:connector.faulted` → consumed by `maintenance` (auto-creates fault ticket)
- `operations:connector.recovered` → consumed by `maintenance`
- `energy:load.limit_reached` → logged on live SSE stream
- `billing:invoice.paid` → logged on live SSE stream
- `maintenance:ticket.resolved` → logged on live SSE stream
