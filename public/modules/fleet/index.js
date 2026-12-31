import { apiRequest, esc, fmtInr, statusBadge } from '/js/api.js';
import { renderBarChart } from '/js/charts.js';

function riskBadge(risk) {
  const cls = {
    Ready: 'risk-ready',
    'On Track': 'risk-track',
    Tight: 'risk-tight',
    'At Risk': 'risk-high'
  }[risk] || 'risk-track';
  return `<span class="risk-chip ${cls}">${esc(risk)}</span>`;
}

function renderKpiStrip(summary) {
  return `
    <div class="kpi-grid">
      <div class="kpi-card" style="--kpi-color:#0e7490"><div class="kpi-label">Fleet Size</div><div class="kpi-value">${summary.totalVehicles}</div><div class="kpi-sub">${summary.chargingCount} currently charging</div></div>
      <div class="kpi-card" style="--kpi-color:#059669"><div class="kpi-label">Depot Readiness</div><div class="kpi-value">${summary.readinessPct}%</div><div class="kpi-sub">${summary.readyCount} / ${summary.totalVehicles} ready</div></div>
      <div class="kpi-card" style="--kpi-color:#1d4ed8"><div class="kpi-label">Average SoC</div><div class="kpi-value">${summary.avgSocPct}%</div><div class="kpi-sub">Across active vehicles</div></div>
      <div class="kpi-card" style="--kpi-color:#dc2626"><div class="kpi-label">At-Risk Departures</div><div class="kpi-value">${summary.atRiskCount}</div><div class="kpi-sub">Need boost priority</div></div>
      <div class="kpi-card" style="--kpi-color:#4338ca"><div class="kpi-label">Energy Spend</div><div class="kpi-value">${fmtInr(summary.totalCostInr)}</div><div class="kpi-sub">${summary.totalKwhUsed.toLocaleString()} kWh consumed</div></div>
    </div>`;
}

function openAddVehicleModal(ctx, onCreated) {
  ctx.openModal('Add Fleet Vehicle', `
    <form id="flt-add-form" class="form-grid">
      <div class="field"><label>Vehicle Name</label><input class="input" name="name" required minlength="2" placeholder="e.g. Depot Van #09" /></div>
      <div class="form-row">
        <div class="field"><label>Plate Number</label><input class="input" name="plate" required minlength="4" placeholder="TS-09-EV-9001" /></div>
        <div class="field"><label>Type</label><select class="select" name="type"><option>Van</option><option>Bus</option><option>SUV</option><option>Sedan</option><option>Truck</option></select></div>
      </div>
      <div class="form-row">
        <div class="field"><label>Driver Name</label><input class="input" name="driverName" placeholder="e.g. Kiran V." /></div>
        <div class="field"><label>Priority</label><select class="select" name="priority"><option>Urgent</option><option selected>Standard</option><option>Eco</option></select></div>
      </div>
      <div class="form-row">
        <div class="field"><label>Battery (kWh)</label><input class="input" type="number" name="batteryKwh" value="75" min="15" max="600" /></div>
        <div class="field"><label>Current SoC (%)</label><input class="input" type="number" name="currentSocPct" value="40" min="0" max="100" /></div>
      </div>
      <div class="form-row">
        <div class="field"><label>Target SoC (%)</label><input class="input" type="number" name="targetSocPct" value="90" min="20" max="100" /></div>
        <div class="field"><label>Max Charge (kW)</label><input class="input" type="number" name="maxChargeKw" value="50" min="7" max="350" /></div>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-secondary" id="flt-cancel">Cancel</button>
        <button type="submit" class="btn btn-primary">Save Vehicle</button>
      </div>
    </form>`, (body, close) => {
    body.querySelector('#flt-cancel').addEventListener('click', close);
    body.querySelector('#flt-add-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const raw = Object.fromEntries(new FormData(e.target).entries());
      try {
        await apiRequest('/api/fleet/vehicles', {
          method: 'POST',
          body: {
            ...raw,
            batteryKwh: Number(raw.batteryKwh),
            currentSocPct: Number(raw.currentSocPct),
            targetSocPct: Number(raw.targetSocPct),
            maxChargeKw: Number(raw.maxChargeKw)
          }
        });
        close();
        ctx.toast('Fleet vehicle added');
        onCreated();
      } catch (err) { ctx.toast(err.message, 'error'); }
    });
  });
}

function openUpdateSocModal(ctx, vehicle, onSaved) {
  ctx.openModal(`Update SoC — ${vehicle.name}`, `
    <form id="flt-soc-form" class="form-grid">
      <div class="form-row">
        <div class="field"><label>Current SoC (%)</label><input class="input" type="number" name="currentSocPct" value="${vehicle.currentSocPct}" min="0" max="100" required /></div>
        <div class="field"><label>Target SoC (%)</label><input class="input" type="number" name="targetSocPct" value="${vehicle.targetSocPct}" min="20" max="100" required /></div>
      </div>
      <div class="form-row">
        <div class="field"><label>Status</label><select class="select" name="status">${['Ready', 'Charging', 'Parked', 'In Transit', 'Maintenance'].map((s) => `<option ${vehicle.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
        <div class="field"><label>Priority</label><select class="select" name="priority">${['Urgent', 'Standard', 'Eco'].map((p) => `<option ${vehicle.priority === p ? 'selected' : ''}>${p}</option>`).join('')}</select></div>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-secondary" id="flt-soc-cancel">Cancel</button>
        <button type="submit" class="btn btn-emerald">Update Vehicle</button>
      </div>
    </form>`, (body, close) => {
    body.querySelector('#flt-soc-cancel').addEventListener('click', close);
    body.querySelector('#flt-soc-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const raw = Object.fromEntries(new FormData(e.target).entries());
      try {
        await apiRequest(`/api/fleet/vehicles/${encodeURIComponent(vehicle.id)}`, {
          method: 'PATCH',
          body: { ...raw, currentSocPct: Number(raw.currentSocPct), targetSocPct: Number(raw.targetSocPct) }
        });
        close();
        ctx.toast(`Updated ${vehicle.id}`);
        onSaved();
      } catch (err) { ctx.toast(err.message, 'error'); }
    });
  });
}

export async function mount(root, ctx) {
  let state = { status: 'All', priority: 'All', search: '', lastPlan: null };

  async function loadAndRender() {
    const qs = new URLSearchParams();
    if (state.status !== 'All') qs.set('status', state.status);
    if (state.priority !== 'All') qs.set('priority', state.priority);
    if (state.search.trim()) qs.set('search', state.search.trim());

    const [summary, vehRes] = await Promise.all([
      apiRequest('/api/fleet/summary'),
      apiRequest(`/api/fleet/vehicles?${qs.toString()}`)
    ]);
    const vehicles = vehRes.vehicles || [];
    const chartData = vehicles.slice(0, 8).map((v) => ({
      label: v.id.replace('FLT-', '#'),
      amount: v.currentSocPct
    }));

    root.innerHTML = `
      <div class="mod-fleet">
        ${renderKpiStrip(summary)}

        <div class="grid-2">
          <div class="card" style="margin-bottom:0">
            <div class="card-header">
              <div><h2 class="card-title">Vehicle State of Charge (SoC %)</h2><div class="card-sub">Live battery readiness across depot fleet</div></div>
              <a href="/api/fleet/export.csv" class="btn btn-secondary btn-sm">Export CSV</a>
            </div>
            ${renderBarChart(chartData, { valueKey: 'amount', labelKey: 'label', color: '#0e7490', unit: '%' })}
          </div>

          <div class="card" style="margin-bottom:0">
            <div class="card-header">
              <div><h2 class="card-title">Smart Depot Charge Scheduler</h2><div class="card-sub">Prioritizes Urgent & earliest departures</div></div>
              <button id="flt-gen-plan" class="btn btn-primary btn-sm" type="button">Generate Plan</button>
            </div>
            ${state.lastPlan ? `
              <div class="muted" style="font-size:12px;margin-bottom:8px">Allocated <strong>${state.lastPlan.totalAllocatedKw} kW</strong> across ${state.lastPlan.vehicleCount} vehicles (limit ${state.lastPlan.maxDepotKw} kW)</div>
              ${state.lastPlan.assignments.map((a) => `
                <div class="plan-card">
                  <div>
                    <strong>${esc(a.vehicleName)}</strong> <span class="mono muted">(${esc(a.vehicleId)})</span>
                    <div class="muted" style="font-size:11.5px">Priority: ${esc(a.priority)} · Needs ${a.energyNeededKwh} kWh · ~${a.estimatedMinutes} min</div>
                  </div>
                  <div style="text-align:right">
                    <div class="mono"><strong>${a.allocatedKw} kW</strong></div>
                    ${riskBadge(a.risk)}
                  </div>
                </div>`).join('')}
            ` : '<div class="empty-state">Click <strong>Generate Plan</strong> to compute optimal charging kW caps for all active vehicles.</div>'}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div><h2 class="card-title">Fleet Vehicle Directory</h2><div class="card-sub">Track SoC %, departure risk & assigned drivers</div></div>
            <div class="toolbar">
              <input id="flt-search" class="input" placeholder="Search vehicle, plate, driver..." value="${esc(state.search)}" />
              <select id="flt-status" class="select">${['All', 'Ready', 'Charging', 'Parked', 'In Transit', 'Maintenance'].map((s) => `<option ${state.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
              <select id="flt-priority" class="select">${['All', 'Urgent', 'Standard', 'Eco'].map((p) => `<option ${state.priority === p ? 'selected' : ''}>${p}</option>`).join('')}</select>
              <button id="flt-add-btn" class="btn btn-primary btn-sm" type="button">+ Add Vehicle</button>
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Vehicle</th><th>Depot / Driver</th><th>SoC Progress</th><th>Needed</th><th>Departure</th><th>Risk</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                ${vehicles.length ? vehicles.map((v) => {
                  const barCol = v.risk === 'At Risk' ? '#dc2626' : v.currentSocPct >= v.targetSocPct ? '#059669' : '#0e7490';
                  return `<tr>
                    <td><strong>${esc(v.name)}</strong><div class="mono muted" style="font-size:11px">${esc(v.id)} · ${esc(v.plate)} · ${esc(v.type)}</div></td>
                    <td>${esc(v.depotName)}<div class="muted" style="font-size:11.5px">${esc(v.driverName)}</div></td>
                    <td style="min-width:140px">
                      <div class="soc-meta"><span>${v.currentSocPct}%</span><span>Target ${v.targetSocPct}%</span></div>
                      <div class="progress-track"><div class="progress-fill" style="width:${v.currentSocPct}%;background:${barCol}"></div></div>
                    </td>
                    <td class="mono">${v.energyNeededKwh} kWh</td>
                    <td class="mono">${v.hoursUntilDeparture}h</td>
                    <td>${riskBadge(v.risk)}</td>
                    <td>${statusBadge(v.status)}</td>
                    <td><button class="btn btn-secondary btn-sm" data-flt-edit="${esc(v.id)}">Update</button></td>
                  </tr>`;
                }).join('') : '<tr><td colspan="8" class="empty-state">No vehicles match filter</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      </div>`;

    let searchTimer = null;
    root.querySelector('#flt-search')?.addEventListener('input', (e) => {
      state.search = e.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => loadAndRender(), 250);
    });
    root.querySelector('#flt-status')?.addEventListener('change', (e) => { state.status = e.target.value; loadAndRender(); });
    root.querySelector('#flt-priority')?.addEventListener('change', (e) => { state.priority = e.target.value; loadAndRender(); });
    root.querySelector('#flt-add-btn')?.addEventListener('click', () => openAddVehicleModal(ctx, loadAndRender));
    root.querySelector('#flt-gen-plan')?.addEventListener('click', async () => {
      try {
        const res = await apiRequest('/api/fleet/schedules/generate', { method: 'POST', body: { maxDepotKw: 260 } });
        state.lastPlan = res.plan;
        ctx.toast(`Depot schedule computed for ${res.plan.vehicleCount} vehicles`);
        loadAndRender();
      } catch (err) { ctx.toast(err.message, 'error'); }
    });
    root.querySelectorAll('[data-flt-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const v = vehicles.find((x) => x.id === btn.dataset.fltEdit);
        if (v) openUpdateSocModal(ctx, v, loadAndRender);
      });
    });
  }

  await loadAndRender();
  return loadAndRender;
}
