# Live Operations & NOC Dashboard (Member 1)

Owner: **Member 1** (`@member-1-ops`)  
API Prefix: `/api/operations`  
Exclusive Paths: `server/modules/operations/`, `public/modules/operations/`, `tests/operations.test.js`, `docs/modules/operations/`

## REST API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/operations/summary` | Network KPIs (`totalStations`, `onlineStations`, `activeSessions`, `availableConnectors`, `faultedConnectors`, `livePowerKw`, `utilizationPct`) |
| `GET` | `/api/operations/stations?search=&status=&region=` | Filtered station directory with `isStale` heartbeat flag (>30m) |
| `GET` | `/api/operations/stations/:id` | Single station detail (validates `STN-*` ID format) |
| `POST` | `/api/operations/stations` | Provision new station (`201 Created`) |
| `DELETE` | `/api/operations/stations/:id` | Remove station from directory |
| `POST` | `/api/operations/stations/:id/reboot` | Bring offline station back online (`Reset(Hard)`) |
| `POST` | `/api/operations/stations/:id/connectors/:cid/start` | Start remote charging session (`201 Created`, `409` if busy) |
| `POST` | `/api/operations/stations/:id/connectors/:cid/stop` | Stop session, compute kWh & emit billing CDR event (`409` if idle) |
| `POST` | `/api/operations/stations/:id/connectors/:cid/fault` | Simulate fault (`Critical`/`High`/`Medium`/`Low`, `409` if already Faulted) |
| `POST` | `/api/operations/stations/:id/connectors/:cid/recover` | Clear Faulted/Offline connector (`Reset(Soft)`) |
| `GET` | `/api/operations/sessions` | List active & completed charging sessions |
| `GET` | `/api/operations/logs` | Latest 40 OCPP command audit entries |

## Published Event Contracts (`docs/contracts/events-v1.json`)

- `operations:station.created`
- `operations:session.started` → consumed by **Energy**
- `operations:session.stopped` → consumed by **Billing** (auto-CDR) & **Energy**
- `operations:connector.faulted` → consumed by **Maintenance** (auto-ticket)
- `operations:connector.recovered` → consumed by **Maintenance**
- `operations:station.rebooted`

## Operator Troubleshooting Runbook

1. **Stale Heartbeat (`⚠ Stale >30m`):** Select station → click **↻ Reboot** (`Reset(Hard)`). If still offline, verify ticket in **Maintenance**.
2. **Faulted Connector:** Check `faultCode` on connector deck → confirm auto-ticket exists in **Maintenance** → after fix, click **✓ Clear Fault**.
3. **HTTP `409` Conflict on Start/Stop:** Connector state does not allow transition (`Available ↔ Charging`, `Faulted → Available`). Refresh dashboard to sync latest SSE state.

## Verification

```powershell
& "D:\25-12-2026 DATA\Downloads\node.exe" tests/smoke.test.js
& "D:\25-12-2026 DATA\Downloads\node.exe" tests/operations.test.js
```
