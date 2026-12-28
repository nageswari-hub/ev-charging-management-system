# Maintenance & Diagnostics Dashboard (Member 3)

Owner: **Member 3** (`@member-3-maint`)  
API Prefix: `/api/maintenance`  
Exclusive Paths: `server/modules/maintenance/`, `public/modules/maintenance/`, `tests/maintenance.test.js`, `docs/modules/maintenance/`

## REST API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/maintenance/summary` | KPIs (`openTickets`, `criticalFaults`, `slaBreaches`, `inProgress`, `resolvedTickets`, `mttrHours`, `firmwareCompliancePct`) |
| `GET` | `/api/maintenance/tickets?status=&severity=&search=` | Filtered fault tickets annotated with `ageHours`, `slaLimitHours` & `slaBreached` |
| `POST` | `/api/maintenance/tickets` | Create manual maintenance ticket (`201 Created`) |
| `PATCH` | `/api/maintenance/tickets/:id` | Assign technician, append note, or resolve (`409` if already Resolved) |
| `GET` | `/api/maintenance/error-catalog` | OCPP 1.6J/2.0.1 error codes grouped by subsystem with remediation guides |
| `GET` | `/api/maintenance/firmware` | OTA firmware rollout campaigns with clamped `progressPct` |
| `POST` | `/api/maintenance/firmware/:id/advance` | Advance rollout by 25% batch (`409` if already Completed) |

## Cross-Module Event Contracts (`docs/contracts/events-v1.json`)

- **Consumes:**
  - `operations:connector.faulted` → auto-creates `Open` ticket
  - `operations:connector.recovered` → appends recovery note to matching open tickets
- **Publishes:**
  - `maintenance:ticket.created`
  - `maintenance:ticket.resolved`

## SLA Targets

| Severity | Target Resolution Window | Escalation Rule |
|---|---|---|
| `Critical` | **4 hours** | `slaBreached = true` when open > 4h |
| `High` | **12 hours** | `slaBreached = true` when open > 12h |
| `Medium` | **24 hours** | `slaBreached = true` when open > 24h |
| `Low` | **48 hours** | `slaBreached = true` when open > 48h |

## OCPP Fault Troubleshooting Matrix

| Code | Subsystem | First Action |
|---|---|---|
| `GroundFailure` | Electrical | Isolate breaker, check earth resistance `< 5Ω`, inspect RCD |
| `OverCurrentFailure` | Power Module | Check DC contactor welding, inspect vehicle inlet, reset soft limit |
| `HighTemperature` | Thermal | Clean dust filters, check fan RPM, derate to 70% |
| `ConnectorLockFailure` | Mechanical | Send remote `UnlockConnector`, inspect solenoid actuator |
| `PowerSwitchFailure` | Communications | Verify grid phase balance & LTE/Ethernet modem link |
| `ReaderFailure` | RFID / HMI | Restart HMI service & test with master service card |

## OTA Firmware Rollout & Rollback Checklist

1. Verify `< 5` active `Critical` tickets before starting a batch.
2. Advance in **25% staged batches** (`POST /api/maintenance/firmware/:id/advance`).
3. Monitor NOC heartbeat stability for 30 minutes after each batch.
4. Once `currentVersion === targetVersion`, UI shows **`Up to date`** and disables further batches.
5. **Rollback:** If fault rate spikes > 5%, pause campaign, issue `Reset(Hard)` from NOC, and re-target previous stable version (`v2.4.0`).

## Verification

```powershell
node tests/smoke.test.js
node tests/maintenance.test.js
```
