import { apiRequest, esc, statusBadge } from '/js/api.js';
import { renderLineAreaChart, renderDonutChart } from '/js/charts.js';

function formatKpiNumber(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '0';
  return num.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function renderKpiStrip(summary) {
  const utilPct = summary.utilizationPct ?? (summary.totalCapacityKw ? Math.round((summary.currentLoadKw / summary.totalCapacityKw) * 100) : 0);
  return `
    <div class="kpi-grid">
      <div class="kpi-card" style="--kpi-color:#4338ca"><div class="kpi-label">Grid Capacity</div><div class="kpi-value">${formatKpiNumber(summary.totalCapacityKw)} <span style="font-size:14px">kW</span></div><div class="kpi-sub">${formatKpiNumber(summary.totalSites)} monitored sites</div></div>
      <div class="kpi-card" style="--kpi-color:#1d4ed8"><div class="kpi-label">Current Load</div><div class="kpi-value">${formatKpiNumber(summary.currentLoadKw)} <span style="font-size:14px">kW</span></div><div class="kpi-sub">${utilPct}% used · Headroom: ${formatKpiNumber(summary.headroomPct)}%</div></div>
      <div class="kpi-card" style="--kpi-color:#d97706"><div class="kpi-label">Peak Demand Today</div><div class="kpi-value">${formatKpiNumber(summary.peakDemandKw)} <span style="font-size:14px">kW</span></div><div class="kpi-sub">${formatKpiNumber(summary.dlbSitesCount)}/${formatKpiNumber(summary.totalSites)} sites with DLB active</div></div>
      <div class="kpi-card" style="--kpi-color:#059669"><div class="kpi-label">Renewable Mix</div><div class="kpi-value">${formatKpiNumber(summary.renewableSharePct)}%</div><div class="kpi-sub">Solar + BESS + Green Grid</div></div>
      <div class="kpi-card" style="--kpi-color:#0e7490"><div class="kpi-label">CO₂ Saved</div><div class="kpi-value">${formatKpiNumber(summary.co2SavedKg)} <span style="font-size:14px">kg</span></div><div class="kpi-sub">≈ ${formatKpiNumber(summary.treesEquivalent)} trees planted</div></div>
    </div>`;
}

function renderLoadCurveChart(curveRes) {
  const curve = curveRes?.curve || [];
  if (!curve.length) return '<div class="empty-state">No 24h load telemetry available</div>';
  return renderLineAreaChart(curve, { valueKey: 'load', capKey: 'cap', labelKey: 'label', color: '#4338ca' });
}

function renderEsgPanel(mix, summary) {
  return `
    ${renderDonutChart([
      { label: 'Rooftop Solar', value: mix.solarPct, color: '#059669', centerValue: `${summary.renewableSharePct}%`, centerLabel: 'Clean Power' },
      { label: 'BESS Storage', value: mix.bessPct, color: '#0e7490' },
      { label: 'Green Grid PPA', value: mix.gridGreenPct, color: '#4338ca' },
      { label: 'Standard Grid', value: mix.gridStandardPct, color: '#64748b' }
    ])}
    <div class="esg-pill">
      <div><strong style="color:#065f46">Estimated Carbon Offset</strong><div class="muted" style="font-size:11.5px">Calculated vs. petrol/diesel baseline (0.62 kg CO₂/kWh · 21 kg/tree-yr)</div></div>
      <strong style="font-size:16px">${formatKpiNumber(summary.co2SavedKg)} kg CO₂</strong>
    </div>`;
}

function renderSitesTable(sites) {
  if (!sites.length) {
    return '<tr><td colspan="7" class="empty-state">No sites monitored yet</td></tr>';
  }
  return sites.map((s) => {
    const util = Math.round((s.currentLoadKw / Math.max(1, s.capacityKw)) * 100);
    const barColor = util >= 85 ? '#dc2626' : util >= 65 ? '#d97706' : '#4338ca';
    return `<tr>
      <td><strong>${esc(s.name)}</strong><div class="mono muted" style="font-size:11px">${esc(s.id)} · ${esc(s.stationId)}</div></td>
      <td class="mono">${s.currentLoadKw} / ${s.capacityKw} kW</td>
      <td style="min-width:140px">
        <div class="progress-track"><div class="progress-fill" style="width:${Math.min(100, util)}%;background:${barColor}"></div></div>
        <div class="muted" style="font-size:11px;margin-top:2px">${util}% utilized</div>
      </td>
      <td class="mono" style="color:#059669;font-weight:600">+${s.solarKw} kW</td>
      <td class="mono">${s.reservePct}%</td>
      <td>${statusBadge(s.dlbEnabled ? 'Active' : 'Inactive')}</td>
      <td class="flex-row">
        <button class="btn btn-secondary btn-sm" data-dlb="${esc(s.id)}|${!s.dlbEnabled}">${s.dlbEnabled ? 'Disable DLB' : 'Enable DLB'}</button>
        <button class="btn btn-violet btn-sm" data-cap="${esc(s.id)}|${s.capacityKw}">Edit Cap</button>
      </td>
    </tr>`;
  }).join('');
}

function renderTouList(rules) {
  if (!rules.length) return '<div class="empty-state">No TOU charging rules configured</div>';
  return rules.map((r) => `
    <div class="tou-item">
      <div>
        <div class="flex-row"><strong>${esc(r.name)}</strong> ${statusBadge(r.tier === 'Peak' ? 'High' : r.tier === 'Mid-Peak' ? 'Medium' : 'Active')}</div>
        <div class="muted" style="font-size:12px;margin-top:2px">Window: <span class="mono">${esc(r.window)}</span> · Power Cap: <strong>${r.maxCapPct}%</strong> · Rate: ${esc(r.rateNote)}</div>
      </div>
      <div class="flex-row">
        ${statusBadge(r.active ? 'Active' : 'Inactive')}
        <button class="btn btn-secondary btn-sm" data-tou="${esc(r.id)}">${r.active ? 'Pause' : 'Enable'}</button>
      </div>
    </div>`).join('');
}

function openEditCapacityModal(ctx, id, cap, onSaved) {
  ctx.openModal(`Edit Grid Capacity (${id})`, `
    <form id="cap-form" class="form-grid">
      <div class="field"><label>Max Site Capacity (kW)</label><input class="input" type="number" name="capacityKw" value="${cap}" min="20" max="2000" required /></div>
      <div class="muted" style="font-size:11.5px">Allowed range: 20 kW – 2000 kW transformer limit.</div>
      <div class="form-actions">
        <button type="button" class="btn btn-secondary" id="cancel-cap">Cancel</button>
        <button type="submit" class="btn btn-violet">Save Limit</button>
      </div>
    </form>`, (body, close) => {
    body.querySelector('#cancel-cap').addEventListener('click', close);
    body.querySelector('#cap-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const capacityKw = Number(new FormData(e.target).get('capacityKw'));
      if (!Number.isFinite(capacityKw) || capacityKw < 20 || capacityKw > 2000) {
        return ctx.toast('Capacity must be between 20 and 2000 kW', 'error');
      }
      try {
        await apiRequest(`/api/energy/sites/${encodeURIComponent(id)}`, { method: 'PATCH', body: { capacityKw } });
        close();
        ctx.toast(`Capacity updated to ${capacityKw} kW`);
        onSaved();
      } catch (err) { ctx.toast(err.message, 'error'); }
    });
  });
}

function openAddTouModal(ctx, onCreated) {
  ctx.openModal('Add TOU Charging Rule', `
    <form id="tou-form" class="form-grid">
      <div class="field"><label>Rule Name</label><input class="input" name="name" required minlength="2" placeholder="e.g. Solar Surplus Boost" /></div>
      <div class="form-row">
        <div class="field"><label>Time Window</label><input class="input" name="window" required value="11:00 - 15:00" /></div>
        <div class="field"><label>Tier</label><select class="select" name="tier"><option>Off-Peak</option><option>Mid-Peak</option><option>Peak</option></select></div>
      </div>
      <div class="form-row">
        <div class="field"><label>Power Cap (%)</label><input class="input" type="number" name="maxCapPct" value="95" min="10" max="100" required /></div>
        <div class="field"><label>Tariff Note</label><input class="input" name="rateNote" value="₹8.5/kWh" /></div>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-secondary" id="cancel-tou">Cancel</button>
        <button type="submit" class="btn btn-violet">Add Rule</button>
      </div>
    </form>`, (body, close) => {
    body.querySelector('#cancel-tou').addEventListener('click', close);
    body.querySelector('#tou-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const raw = Object.fromEntries(new FormData(e.target).entries());
      const maxCapPct = Number(raw.maxCapPct);
      if (!Number.isFinite(maxCapPct) || maxCapPct < 10 || maxCapPct > 100) {
        return ctx.toast('Power cap must be between 10% and 100%', 'error');
      }
      try {
        await apiRequest('/api/energy/tou-rules', { method: 'POST', body: { ...raw, maxCapPct } });
        close();
        ctx.toast('TOU rule added');
        onCreated();
      } catch (err) { ctx.toast(err.message, 'error'); }
    });
  });
}

export async function mount(root, ctx) {
  async function loadAndRender() {
    const [summary, sitesRes, curveRes, touRes, esgRes] = await Promise.all([
      apiRequest('/api/energy/summary'),
      apiRequest('/api/energy/sites'),
      apiRequest('/api/energy/load-curve'),
      apiRequest('/api/energy/tou-rules'),
      apiRequest('/api/energy/esg')
    ]);
    const sites = sitesRes.sites || [];
    const rules = touRes.rules || [];
    const mix = esgRes.mix || { solarPct: 30, bessPct: 15, gridGreenPct: 20, gridStandardPct: 35 };

    root.innerHTML = `
      <div class="mod-energy">
        ${renderKpiStrip(summary)}

        <div class="grid-2">
          <div class="card" style="margin-bottom:0">
            <div class="card-header">
              <div><h2 class="card-title">24-Hour Load vs. Grid Capacity (kW)</h2><div class="card-sub">Red dashed line represents transformer safety threshold</div></div>
            </div>
            ${renderLoadCurveChart(curveRes)}
          </div>

          <div class="card" style="margin-bottom:0">
            <div class="card-header">
              <div><h2 class="card-title">ESG & Energy Mix</h2><div class="card-sub">Source composition across all hubs</div></div>
            </div>
            ${renderEsgPanel(mix, summary)}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div><h2 class="card-title">Site Capacity & Dynamic Load Balancing (DLB)</h2><div class="card-sub">Adjust transformer caps and toggle automatic load sharing</div></div>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Site Hub</th><th>Load / Capacity</th><th>Utilization</th><th>Solar Assist</th><th>Reserve Buffer</th><th>DLB Mode</th><th>Actions</th></tr></thead>
              <tbody>
                ${renderSitesTable(sites)}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div><h2 class="card-title">Time-of-Use (TOU) Smart Charging Rules</h2><div class="card-sub">Throttle charging automatically during expensive peak windows</div></div>
            <button id="eng-add-tou" class="btn btn-violet btn-sm">+ Add TOU Rule</button>
          </div>
          ${renderTouList(rules)}
        </div>
      </div>`;

    root.querySelectorAll('[data-dlb]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (btn.disabled) return;
        btn.disabled = true;
        const [id, next] = btn.dataset.dlb.split('|');
        const dlbEnabled = next === 'true';
        try {
          await apiRequest(`/api/energy/sites/${encodeURIComponent(id)}`, { method: 'PATCH', body: { dlbEnabled } });
          ctx.toast(`DLB ${dlbEnabled ? 'enabled' : 'disabled'} for ${id}`);
          loadAndRender();
        } catch (err) {
          ctx.toast(err.message, 'error');
          btn.disabled = false;
        }
      });
    });

    root.querySelectorAll('[data-cap]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [id, cap] = btn.dataset.cap.split('|');
        openEditCapacityModal(ctx, id, cap, loadAndRender);
      });
    });

    root.querySelectorAll('[data-tou]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (btn.disabled) return;
        btn.disabled = true;
        try {
          const r = await apiRequest(`/api/energy/tou-rules/${encodeURIComponent(btn.dataset.tou)}/toggle`, { method: 'PATCH' });
          ctx.toast(`TOU rule ${r?.rule?.active ? 'enabled' : 'paused'}`);
          loadAndRender();
        } catch (err) {
          ctx.toast(err.message, 'error');
          btn.disabled = false;
        }
      });
    });

    root.querySelector('#eng-add-tou')?.addEventListener('click', () => openAddTouModal(ctx, loadAndRender));
  }

  let sseTimer = null;
  ctx.onEvent((evt) => {
    const name = evt.event || '';
    if (name.startsWith('operations:session.') || name.startsWith('energy:')) {
      if (name === 'energy:load.limit_reached' && evt.payload?.siteName) {
        ctx.toast(`Grid load limit alert (≥90%) at ${evt.payload.siteName}!`, 'error');
      }
      clearTimeout(sseTimer);
      sseTimer = setTimeout(() => loadAndRender(), 120);
    }
  });

  await loadAndRender();
  return loadAndRender;
}
