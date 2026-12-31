# Energy, Load & Analytics Dashboard (Member 4)

Owner: **Member 4** (`@member-4-energy`)  
API Prefix: `/api/energy`  
Exclusive Paths: `server/modules/energy/`, `public/modules/energy/`, `tests/energy.test.js`, `docs/modules/energy/`

## REST API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/energy/summary` | KPIs (`totalCapacityKw`, `currentLoadKw`, `headroomPct`, `utilizationPct`, `peakDemandKw`, `renewableSharePct`, `co2SavedKg`, `treesEquivalent`, `dlbSitesCount`, `generatedAt`) |
| `GET` | `/api/energy/sites` | List monitored site hubs with `count` |
| `PATCH` | `/api/energy/sites/:id` | Update `capacityKw` (`20–2000`), `reservePct` (`0–40`), or toggle `dlbEnabled` (`SITE-*` validated) |
| `GET` | `/api/energy/tou-rules` | List Time-of-Use smart charging rules with `count` |
| `POST` | `/api/energy/tou-rules` | Create TOU rule (`tier`: `Off-Peak` / `Mid-Peak` / `Peak`, `maxCapPct`: `10–100`) |
| `PATCH` | `/api/energy/tou-rules/:id/toggle` | Pause or enable TOU rule (`TOU-*` validated) |
| `GET` | `/api/energy/load-curve` | 24-hour load vs. capacity curve with `peakKw`, `minKw`, `avgKw`, `capKw` |
| `GET` | `/api/energy/esg` | Energy source mix (`solarPct`, `bessPct`, `gridGreenPct`, `gridStandardPct`), `renewablePct`, `totalPct` & carbon factor |

## Dynamic Load Balancing (DLB) Algorithm (`dlb.js`)

1. Reserve transformer safety margin: `usableCapacityKw = capacityKw * (1 - reservePct / 100)`.
2. Subtract non-EV base load: `availableForEvKw = max(0, usableCapacityKw - baseLoadKw)`.
3. If `sum(requestedKw) <= availableForEvKw`, grant full requested power.
4. Otherwise scale proportionally (`scale = availableForEvKw / totalRequested`) clamped to each connector's `maxKw`.
5. When live site load reaches **≥ 90% of `capacityKw`**, emit `energy:load.limit_reached`.

## ESG & Carbon Offset Methodology

- Baseline delta vs. petrol/diesel vehicle: **`0.62 kg CO₂ / kWh`**
- Tree absorption equivalence: **`21 kg CO₂ / tree-year`**
- Renewable share: `solarPct + bessPct + gridGreenPct` (total mix sums to **`100%`**)

## Cross-Module Event Contracts (`docs/contracts/events-v1.json`)

- **Consumes:**
  - `operations:session.started` → adds live kW to site load & checks ≥90% threshold
  - `operations:session.stopped` → reduces load & increments `cumulativeKwh` for ESG CO₂ offset
- **Publishes:**
  - `energy:load.limit_reached`

## Verification

```powershell
node tests/smoke.test.js
node tests/energy.test.js
```
