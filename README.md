# VoltGrid — EV Charging Station Management System (CSMS)

A zero-dependency, modular **EV Charging Station Management System** featuring **6 role-based dashboards**, real-time **Server-Sent Events (SSE)** updates, contract-first cross-module **EventBus** integration, isolated per-module persistence, automated tests, and CI verification.

## Dashboards

| Dashboard | Domain | API Prefix | Key Features |
|---|---|---|---|
| **Live Operations & NOC** | NOC Operations | `/api/operations` | Station KPIs, interactive zone map, CRUD & filters, remote start/stop/fault/recover/reboot, stale heartbeat detection, OCPP log feed |
| **Billing, Finance & Tariffs** | Finance & Billing | `/api/billing` | Revenue KPIs, weekly bar chart, tariff CRUD & toggle, auto-generated CDRs, GST calculation, invoicing, refunds, CSV export |
| **Maintenance & Diagnostics** | Field Reliability | `/api/maintenance` | Reliability & MTTR KPIs, auto-created fault tickets, SLA breach tracking, technician dispatch, OCPP error catalog, OTA firmware rollouts |
| **Energy, Load & Analytics** | Grid & Energy | `/api/energy` | Grid capacity KPIs, 24h Load vs. Limit area chart, DLB power sharing, TOU smart charging rules, ESG renewable mix & CO₂ offset |
| **Fleet & Depot Scheduling** | Fleet Dispatch | `/api/fleet` | Fleet vehicle directory, SoC % progress bars, departure risk scoring, proportional Smart Depot Charge Scheduler, CSV export |
| **Drivers, RFID & Support** | Driver Support | `/api/drivers` | Driver accounts, RFID card issuance/blocking, prepaid wallet reloads & ledger, support disputes with automatic wallet refunds |

## Quick Start

### Option 1: Double-click `start.bat`
Runs the server on `http://localhost:3000`.

### Option 2: PowerShell / Terminal
```powershell
npm start
# Or custom port:
$env:PORT = '5000'; node server/index.js
```
Open **`http://localhost:3000`** (or your custom port).

## Verification & Testing

```powershell
npm run check   # Syntax check all core & module entrypoints
npm test        # Run all 7 unit, contract & smoke test suites
```

## Cross-Module Event Contracts (`docs/contracts/events-v1.json`)

- `operations:session.started` → updates **Energy** site load & triggers ≥ 90% load limit alerts
- `operations:session.stopped` → creates **Billing** CDR, updates **Energy** CO₂ offset, attributes **Fleet** cost & **Driver** usage
- `operations:connector.faulted` → auto-creates ticket in **Maintenance**
- `operations:connector.recovered` → appends recovery note to open **Maintenance** ticket
- `billing:cdr.created`, `billing:invoice.paid`, `maintenance:ticket.created`, `maintenance:ticket.resolved`, `energy:load.limit_reached` → streamed live via SSE
