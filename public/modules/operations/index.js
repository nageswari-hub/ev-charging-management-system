import { esc, fmtTime, statusBadge } from '/js/api.js';
import { opsClient } from './client.js';

function renderKpiStrip(summary) {
  const utilPct = summary.utilizationPct ?? (summary.totalConnectors ? Math.round((summary.chargingConnectors / summary.totalConnectors) * 100) : 0);
  return `
    <div class="kpi-grid">
      <div class="kpi-card" style="--kpi-color:#10b981"><div class="kpi-label">Total Stations</div><div class="kpi-value">${summary.totalStations}</div><div class="kpi-sub">${summary.onlineStations} Online · ${summary.offlineStations} Offline</div></div>
      <div class="kpi-card" style="--kpi-color:#3b82f6"><div class="kpi-label">Active Sessions</div><div class="kpi-value">${summary.activeSessions}</div><div class="kpi-sub">${summary.chargingConnectors} charging · ${utilPct}% util</div></div>
      <div class="kpi-card" style="--kpi-color:#22c55e"><div class="kpi-label">Available Guns</div><div class="kpi-value">${summary.availableConnectors}<span class="muted" style="font-size:14px"> / ${summary.totalConnectors}</span></div><div class="kpi-sub">Ready for dispatch</div></div>
      <div class="kpi-card" style="--kpi-color:#ef4444"><div class="kpi-label">Faulted Connectors</div><div class="kpi-value">${summary.faultedConnectors}</div><div class="kpi-sub">Auto-triggers Maintenance ticket</div></div>
      <div class="kpi-card" style="--kpi-color:#06b6d4"><div class="kpi-label">Live Power Output</div><div class="kpi-value">${summary.livePowerKw} <span style="font-size:14px">kW</span></div><div class="kpi-sub">Real-time aggregate draw</div></div>
    </div>`;
}

function renderStationTable(stations) {
  if (!stations.length) {
    return '<tr><td colspan="7" class="empty-state">No stations match your filter</td></tr>';
  }
  return stations.map((s) => {
    const load = s.connectors.reduce((a, c) => a + (c.currentKw || 0), 0);
    const busy = s.connectors.filter((c) => c.status === 'Charging').length;
    const fault = s.connectors.filter((c) => c.status === 'Faulted').length;
    return `<tr>
      <td><strong>${esc(s.name)}</strong><div class="mono muted">${esc(s.id)} · ${esc(s.firmware)}</div></td>
      <td>${esc(s.region)}</td>
      <td>${statusBadge(s.status)}</td>
      <td>${s.connectors.length} total · <span style="color:#1d4ed8;font-weight:500">${busy} chg</span>${fault ? ` · <span style="color:#b91c1c;font-weight:500">${fault} fault</span>` : ''}</td>
      <td class="mono">${load} kW</td>
      <td class="muted">${fmtTime(s.lastHeartbeat)}${s.isStale ? `<div class="stale-warn">⚠ Stale (${s.minutesSinceHeartbeat}m)</div>` : ''}</td>
      <td>
        <button class="btn btn-secondary btn-sm" data-select="${esc(s.id)}">Manage</button>
        <button class="btn btn-secondary btn-sm" data-reboot="${esc(s.id)}">↻ Reboot</button>
      </td>
    </tr>`;
  }).join('');
}

const MAX_VISIBLE_LOGS = 40;

function renderActivityFeed(logs) {
  if (!logs.length) return '<div class="empty-state">No recent OCPP commands</div>';
  return logs.slice(0, MAX_VISIBLE_LOGS).map((l) => `
    <div class="log-item">
      <div>
        <div class="mono"><strong>${esc(l.stationId)}</strong> · ${esc(l.connectorId)}</div>
        <div class="muted">${esc(l.command)}</div>
      </div>
      <div style="text-align:right">
        <span class="badge ${l.status === 'Alerted' ? 'badge-red' : 'badge-green'}">${esc(l.status)}</span>
        <div class="muted" style="font-size:10px;margin-top:2px">${fmtTime(l.createdAt)}</div>
      </div>
    </div>`).join('');
}

function openAddStationModal(ctx, onCreated) {
  ctx.openModal('Add New Charging Station', `
    <form id="add-stn-form" class="form-grid">
      <div class="field"><label>Station Name</label><input class="input" name="name" required minlength="2" placeholder="e.g. Gachibowli Mall Hub" /></div>
      <div class="form-row">
        <div class="field"><label>Region / City</label><input class="input" name="region" required minlength="2" placeholder="e.g. Hyderabad" /></div>
        <div class="field"><label>Connector Type</label><select class="select" name="connectorType"><option>CCS2</option><option>CHAdeMO</option><option>Type 2</option></select></div>
      </div>
      <div class="field"><label>Street Address</label><input class="input" name="address" placeholder="Plot / Road" /></div>
      <div class="form-row">
        <div class="field"><label>Connectors</label><input class="input" type="number" name="connectorCount" value="2" min="1" max="6" /></div>
        <div class="field"><label>Max Power (kW)</label><input class="input" type="number" name="maxKw" value="120" min="7" max="350" /></div>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-secondary" id="cancel-stn">Cancel</button>
        <button type="submit" class="btn btn-emerald">Create Station</button>
      </div>
    </form>`, (body, close) => {
    body.querySelector('#cancel-stn').addEventListener('click', close);
    body.querySelector('#add-stn-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const raw = Object.fromEntries(new FormData(e.target).entries());
      try {
        const res = await opsClient.createStation({
          ...raw,
          connectorCount: Number(raw.connectorCount),
          maxKw: Number(raw.maxKw)
        });
        close();
        ctx.toast(`Station ${res.station.id} provisioned online`);
        onCreated(res.station);
      } catch (err) { ctx.toast(err.message, 'error'); }
    });
  });
}

function renderConnectorDeck(selected) {
  if (!selected) return '';
  return `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Remote Control — ${esc(selected.name)} (${esc(selected.id)})</h2>
          <div class="card-sub">${esc(selected.address)} · Starting/stopping sessions updates Billing & Energy live via EventBus</div>
        </div>
        <div class="flex-row">
          ${statusBadge(selected.status)}
          <button class="btn btn-secondary btn-sm" data-reboot="${esc(selected.id)}">Hard Reboot Station</button>
          <button class="btn btn-danger btn-sm" data-delete-stn="${esc(selected.id)}">Delete Station</button>
        </div>
      </div>
      <div class="connector-grid">
        ${selected.connectors.map((c) => {
          const loadPct = c.maxKw ? Math.min(100, Math.round((c.currentKw / c.maxKw) * 100)) : 0;
          return `
            <div class="conn-box">
              <div class="space-between">
                <strong class="mono">${esc(c.id)} · ${esc(c.type)}</strong>
                ${statusBadge(c.status)}
              </div>
              <div class="muted" style="font-size:12px">Max: <strong>${c.maxKw} kW</strong> · Live: <strong>${c.currentKw} kW</strong> (${loadPct}%)</div>
              <div class="progress-track"><div class="progress-fill" style="width:${loadPct}%;background:${c.status === 'Faulted' ? '#ef4444' : '#10b981'}"></div></div>
              ${c.faultCode ? `<div style="font-size:11px;color:#b91c1c;font-weight:500">Fault: ${esc(c.faultCode)}</div>` : ''}
              ${c.activeSessionId ? `<div class="mono muted" style="font-size:11px">Session: ${esc(c.activeSessionId)}</div>` : ''}
              <div class="flex-row" style="margin-top:4px">
                ${c.status === 'Available' ? `<button class="btn btn-emerald btn-sm" data-start="${esc(selected.id)}|${esc(c.id)}">▶ Start</button>` : ''}
                ${c.status === 'Charging' ? `<button class="btn btn-primary btn-sm" data-stop="${esc(selected.id)}|${esc(c.id)}">■ Stop & Bill</button>` : ''}
                ${c.status === 'Faulted' ? `<button class="btn btn-amber btn-sm" data-recover="${esc(selected.id)}|${esc(c.id)}">✓ Clear Fault</button>` : ''}
                ${c.status !== 'Faulted' && c.status !== 'Offline' ? `<button class="btn btn-danger btn-sm" data-fault="${esc(selected.id)}|${esc(c.id)}">⚠ Sim Fault</button>` : ''}
              </div>
            </div>`;
        }).join('')}
      </div>
    </div>`;
}

function renderZoneMap(stations, selectedId) {
  if (!stations.length) return '<div class="empty-state">No stations visible in map</div>';
  return stations.map((s) => {
    const hasFault = s.connectors.some((c) => c.status === 'Faulted');
    const color = s.status === 'Offline' ? '#64748b' : hasFault ? '#ef4444' : '#10b981';
    const busy = s.connectors.filter((c) => c.status === 'Charging').length;
    const cls = s.id === selectedId ? 'map-pin selected' : 'map-pin';
    return `<div class="${cls}" data-select="${esc(s.id)}" title="${esc(s.name)} — ${esc(s.status)}" style="left:${s.mapX}%;top:${s.mapY}%;color:${color}">
      <div class="pin-dot" style="background:${color}"></div>
      <div class="pin-label">${esc(s.region)} (${busy}/${s.connectors.length})</div>
    </div>`;
  }).join('');
}

export async function mount(root, ctx) {
  let state = { status: 'All', region: 'All', search: '', selectedId: null };

  async function loadAndRender() {
    const [summary, stationsRes, logsRes] = await Promise.all([
      opsClient.getSummary(),
      opsClient.getStations(state),
      opsClient.getLogs()
    ]);
    const stations = stationsRes.stations || [];
    const logs = logsRes.logs || [];
    const regions = ['All', ...new Set(stations.map((s) => s.region))];
    if (!state.selectedId && stations.length) state.selectedId = stations[0].id;
    const selected = stations.find((s) => s.id === state.selectedId) || stations[0] || null;

    root.innerHTML = `
      <div class="mod-operations">
        ${renderKpiStrip(summary)}

        <div class="grid-2">
          <div class="card" style="margin-bottom:0">
            <div class="card-header">
              <div><h2 class="card-title">Network Zone Map</h2><div class="card-sub">Click any station pin to inspect connectors & send OCPP commands</div></div>
              <span class="badge badge-green">Live Telemetry</span>
            </div>
            <div class="map-wrap">
              ${renderZoneMap(stations, state.selectedId)}
            </div>
          </div>

          <div class="card" style="margin-bottom:0">
            <div class="card-header">
              <div><h2 class="card-title">Recent OCPP Commands & Alerts</h2><div class="card-sub">Cross-module event feed</div></div>
            </div>
            <div class="log-list">
              ${renderActivityFeed(logs)}
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div><h2 class="card-title">Station Directory & Filters</h2><div class="card-sub">Manage stations, filter by status/region, or add a new hub</div></div>
            <div class="toolbar">
              <input id="ops-search" class="input" placeholder="Search ID, name, city..." value="${esc(state.search)}" />
              <select id="ops-status" class="select">
                ${['All', 'Online', 'Offline', 'Charging', 'Faulted'].map((st) => `<option ${state.status === st ? 'selected' : ''}>${st}</option>`).join('')}
              </select>
              <select id="ops-region" class="select">
                ${regions.map((r) => `<option ${state.region === r ? 'selected' : ''}>${esc(r)}</option>`).join('')}
              </select>
              ${(state.search || state.status !== 'All' || state.region !== 'All') ? '<button id="ops-reset-filters" class="btn btn-secondary btn-sm">Clear</button>' : ''}
              <button id="ops-add-btn" class="btn btn-emerald">+ Add Station</button>
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Station</th><th>Region</th><th>Status</th><th>Connectors</th><th>Live Load</th><th>Heartbeat</th><th>Action</th></tr></thead>
              <tbody>
                ${renderStationTable(stations)}
              </tbody>
            </table>
          </div>
        </div>

        ${renderConnectorDeck(selected)}
      </div>`;

    bindEvents();
  }

  let searchTimer = null;
  function bindEvents() {
    root.querySelector('#ops-search')?.addEventListener('input', (e) => {
      state.search = e.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => loadAndRender(), 250);
    });
    root.querySelector('#ops-status')?.addEventListener('change', (e) => { state.status = e.target.value; loadAndRender(); });
    root.querySelector('#ops-region')?.addEventListener('change', (e) => { state.region = e.target.value; loadAndRender(); });
    root.querySelector('#ops-reset-filters')?.addEventListener('click', () => {
      state.search = '';
      state.status = 'All';
      state.region = 'All';
      loadAndRender();
    });
    root.querySelectorAll('[data-select]').forEach((el) => {
      el.addEventListener('click', () => { state.selectedId = el.dataset.select; loadAndRender(); });
    });
    root.querySelectorAll('[data-reboot]').forEach((el) => {
      el.addEventListener('click', () => runWithBusy(el, async () => {
        await opsClient.rebootStation(el.dataset.reboot);
        ctx.toast(`Station ${el.dataset.reboot} rebooted online`);
        loadAndRender();
      }));
    });
    root.querySelectorAll('[data-delete-stn]').forEach((el) => {
      el.addEventListener('click', () => {
        const sid = el.dataset.deleteStn;
        ctx.openModal(`Delete Station ${sid}?`, `
          <div class="form-grid">
            <p class="muted" style="margin:0">This permanently removes station <strong class="mono">${esc(sid)}</strong> and all its connectors from the NOC directory.</p>
            <div class="form-actions">
              <button type="button" class="btn btn-secondary" id="cancel-del-stn">Cancel</button>
              <button type="button" class="btn btn-danger" id="confirm-del-stn">Delete Permanently</button>
            </div>
          </div>`, (body, close) => {
          body.querySelector('#cancel-del-stn').addEventListener('click', close);
          body.querySelector('#confirm-del-stn').addEventListener('click', async () => {
            try {
              await opsClient.deleteStation(sid);
              close();
              if (state.selectedId === sid) state.selectedId = null;
              ctx.toast(`Station ${sid} deleted`, 'info');
              loadAndRender();
            } catch (err) { ctx.toast(err.message, 'error'); }
          });
        });
      });
    });
    async function runWithBusy(btn, action) {
      if (btn.disabled) return;
      btn.disabled = true;
      try {
        await action();
      } catch (err) {
        ctx.toast(err.message, 'error');
      } finally {
        btn.disabled = false;
      }
    }

    root.querySelectorAll('[data-start]').forEach((el) => {
      el.addEventListener('click', () => runWithBusy(el, async () => {
        const [sid, cid] = el.dataset.start.split('|');
        const r = await opsClient.startSession(sid, cid, {});
        ctx.toast(`Session ${r.session.id} started on ${sid}/${cid}`);
        loadAndRender();
      }));
    });
    root.querySelectorAll('[data-stop]').forEach((el) => {
      el.addEventListener('click', () => runWithBusy(el, async () => {
        const [sid, cid] = el.dataset.stop.split('|');
        const r = await opsClient.stopSession(sid, cid);
        ctx.toast(`Session stopped (${r.session.kwhDelivered} kWh). CDR auto-sent to Billing!`);
        loadAndRender();
      }));
    });
    root.querySelectorAll('[data-fault]').forEach((el) => {
      el.addEventListener('click', () => runWithBusy(el, async () => {
        const [sid, cid] = el.dataset.fault.split('|');
        await opsClient.triggerFault(sid, cid, {
          errorCode: 'OverCurrentFailure',
          severity: 'Critical',
          message: `Overcurrent trip on ${sid}/${cid}`
        });
        ctx.toast('Fault simulated! Ticket auto-created in Maintenance.', 'info');
        loadAndRender();
      }));
    });
    root.querySelectorAll('[data-recover]').forEach((el) => {
      el.addEventListener('click', () => runWithBusy(el, async () => {
        const [sid, cid] = el.dataset.recover.split('|');
        await opsClient.recoverConnector(sid, cid);
        ctx.toast(`Connector ${sid}/${cid} cleared & available`);
        loadAndRender();
      }));
    });
    root.querySelector('#ops-add-btn')?.addEventListener('click', () => {
      openAddStationModal(ctx, (station) => {
        state.selectedId = station.id;
        loadAndRender();
      });
    });
  }

  let sseTimer = null;
  ctx.onEvent((evt) => {
    const name = evt.event || '';
    if (name.startsWith('operations:') || name === 'energy:load.limit_reached' || name === 'maintenance:ticket.resolved') {
      clearTimeout(sseTimer);
      sseTimer = setTimeout(() => loadAndRender(), 120);
    }
  });

  await loadAndRender();
  return loadAndRender;
}
