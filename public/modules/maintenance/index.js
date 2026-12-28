import { apiRequest, esc, fmtDateTime, statusBadge } from '/js/api.js';

function renderFirmwarePanel(rollouts) {
  if (!rollouts.length) return '<div class="empty-state">No firmware campaigns active</div>';
  return rollouts.map((fw) => {
    const pct = fw.totalUnits ? Math.min(100, Math.round((fw.updatedUnits / fw.totalUnits) * 100)) : 0;
    const done = fw.currentVersion === fw.targetVersion || fw.status === 'Completed' || pct >= 100;
    const displayVersion = done ? fw.targetVersion : fw.currentVersion;
    return `
      <div class="fw-card">
        <div class="space-between" style="margin-bottom:6px">
          <div><strong>${esc(fw.model)}</strong> <span class="mono muted">(${esc(displayVersion)}${done ? '' : ` → ${esc(fw.targetVersion)}`})</span></div>
          ${done ? '<span class="badge badge-green">Up to date</span>' : statusBadge(fw.status)}
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${done ? 100 : pct}%;background:${done ? '#10b981' : '#f59e0b'}"></div></div>
        <div class="space-between" style="margin-top:6px;font-size:12px">
          <span class="muted">${fw.updatedUnits} / ${fw.totalUnits} chargers (${done ? 100 : pct}%)</span>
          ${!done ? `<button class="btn btn-amber btn-sm" data-fw="${esc(fw.id)}">Roll Out +25%</button>` : '<button class="btn btn-secondary btn-sm" disabled>Completed</button>'}
        </div>
      </div>`;
  }).join('');
}

function renderErrorCatalog(catalog) {
  if (!catalog.length) return '<div class="empty-state">No diagnostic codes available</div>';
  const grouped = catalog.reduce((acc, item) => {
    const key = item.subsystem || 'General';
    (acc[key] = acc[key] || []).push(item);
    return acc;
  }, {});
  return Object.entries(grouped).map(([subsystem, items]) => `
    <div style="margin-bottom:10px">
      <div class="muted" style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.6px;margin-bottom:5px">${esc(subsystem)}</div>
      ${items.map((e) => `
        <div class="err-item">
          <div class="space-between">
            <strong class="mono">${esc(e.code)}</strong>
            ${statusBadge(e.severity)}
          </div>
          <div class="muted" style="font-size:12px;margin-top:4px">${esc(e.recommendation)}</div>
        </div>`).join('')}
    </div>`).join('');
}

function openNewTicketModal(ctx, onCreated) {
  ctx.openModal('Create Maintenance Ticket', `
    <form id="mnt-form" class="form-grid">
      <div class="form-row">
        <div class="field"><label>Station ID</label><input class="input" name="stationId" required minlength="2" value="STN-HYD-01" /></div>
        <div class="field"><label>Connector</label><input class="input" name="connectorId" value="C1" /></div>
      </div>
      <div class="field"><label>Title / Fault Summary</label><input class="input" name="title" required minlength="3" placeholder="e.g. Cable holster sensor stuck" /></div>
      <div class="form-row">
        <div class="field"><label>Error Code</label><select class="select" name="errorCode"><option>OverCurrentFailure</option><option>GroundFailure</option><option>HighTemperature</option><option>ConnectorLockFailure</option><option>PowerSwitchFailure</option><option>ReaderFailure</option></select></div>
        <div class="field"><label>Severity</label><select class="select" name="severity"><option>Critical</option><option selected>High</option><option>Medium</option><option>Low</option></select></div>
      </div>
      <div class="field"><label>Initial Note (optional)</label><input class="input" name="note" placeholder="Observed symptoms or dispatch note..." /></div>
      <div class="form-actions">
        <button type="button" class="btn btn-secondary" id="cancel-tkt">Cancel</button>
        <button type="submit" class="btn btn-amber">Create Ticket</button>
      </div>
    </form>`, (body, close) => {
    body.querySelector('#cancel-tkt').addEventListener('click', close);
    body.querySelector('#mnt-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await apiRequest('/api/maintenance/tickets', { method: 'POST', body: Object.fromEntries(new FormData(e.target).entries()) });
        close();
        ctx.toast('Maintenance ticket created');
        onCreated();
      } catch (err) { ctx.toast(err.message, 'error'); }
    });
  });
}

function openAssignTechModal(ctx, id, onUpdated) {
  ctx.openModal(`Assign Technician (${id})`, `
    <form id="assign-form" class="form-grid">
      <div class="field"><label>Technician</label><select class="select" name="assignee"><option>Ravi K.</option><option>Ananya T.</option><option>Suresh B.</option><option>Priya V.</option></select></div>
      <div class="field"><label>Diagnostic Note</label><input class="input" name="note" placeholder="Dispatch instructions..." /></div>
      <div class="form-actions">
        <button type="button" class="btn btn-secondary" id="cancel-asg">Cancel</button>
        <button type="submit" class="btn btn-amber">Assign & Start</button>
      </div>
    </form>`, (body, close) => {
    body.querySelector('#cancel-asg').addEventListener('click', close);
    body.querySelector('#assign-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(e.target).entries());
      const note = (data.note || '').trim() || `Assigned to ${data.assignee} and moved to In Progress.`;
      try {
        await apiRequest(`/api/maintenance/tickets/${id}`, { method: 'PATCH', body: { assignee: data.assignee, note, status: 'In Progress' } });
        close();
        ctx.toast(`Ticket ${id} assigned to ${data.assignee}`);
        onUpdated();
      } catch (err) { ctx.toast(err.message, 'error'); }
    });
  });
}

export async function mount(root, ctx) {
  let state = { status: 'All', severity: 'All', search: '' };

  async function loadAndRender() {
    const qs = new URLSearchParams();
    if (state.status !== 'All') qs.set('status', state.status);
    if (state.severity !== 'All') qs.set('severity', state.severity);
    if (state.search.trim()) qs.set('search', state.search.trim());

    const [summary, tktRes, catRes, fwRes] = await Promise.all([
      apiRequest('/api/maintenance/summary'),
      apiRequest(`/api/maintenance/tickets?${qs.toString()}`),
      apiRequest('/api/maintenance/error-catalog'),
      apiRequest('/api/maintenance/firmware')
    ]);
    const tickets = tktRes.tickets || [];
    const catalog = catRes.catalog || [];
    const rollouts = fwRes.rollouts || [];

    root.innerHTML = `
      <div class="mod-maintenance">
        <div class="kpi-grid">
          <div class="kpi-card" style="--kpi-color:#ef4444"><div class="kpi-label">Open Tickets</div><div class="kpi-value">${summary.openTickets}</div><div class="kpi-sub">Needs triage</div></div>
          <div class="kpi-card" style="--kpi-color:#dc2626"><div class="kpi-label">Critical Faults</div><div class="kpi-value">${summary.criticalFaults}</div><div class="kpi-sub">Active SLA priority</div></div>
          <div class="kpi-card" style="--kpi-color:#f59e0b"><div class="kpi-label">In Progress</div><div class="kpi-value">${summary.inProgress}</div><div class="kpi-sub">Assigned / active repair</div></div>
          <div class="kpi-card" style="--kpi-color:#10b981"><div class="kpi-label">Resolved Tickets</div><div class="kpi-value">${summary.resolvedTickets}</div><div class="kpi-sub">Avg MTTR: ${summary.mttrHours} hrs</div></div>
          <div class="kpi-card" style="--kpi-color:#8b5cf6"><div class="kpi-label">Firmware Compliance</div><div class="kpi-value">${summary.firmwareCompliancePct}%</div><div class="kpi-sub">Units on latest target</div></div>
        </div>

        <div class="card">
          <div class="card-header">
            <div><h2 class="card-title">Fault & Maintenance Tickets</h2><div class="card-sub">Auto-created when Operations reports a faulted connector</div></div>
            <div class="toolbar">
              <input id="mnt-search" class="input" placeholder="Search ticket, station, code..." value="${esc(state.search)}" />
              <select id="mnt-sev" class="select">
                ${['All', 'Critical', 'High', 'Medium', 'Low'].map((s) => `<option ${state.severity === s ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
              <select id="mnt-status" class="select">
                ${['All', 'Open', 'Assigned', 'In Progress', 'Resolved'].map((s) => `<option ${state.status === s ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
              ${(state.search || state.severity !== 'All' || state.status !== 'All') ? '<button id="mnt-reset-filters" class="btn btn-secondary btn-sm">Clear</button>' : ''}
              <button id="mnt-add-btn" class="btn btn-amber">+ New Ticket</button>
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Ticket</th><th>Station / Gun</th><th>Error Code</th><th>Severity</th><th>Status</th><th>Assignee</th><th>Created</th><th>Actions</th></tr></thead>
              <tbody>
                ${tickets.length ? tickets.map((t) => `<tr>
                  <td><strong class="mono">${esc(t.id)}</strong><div style="font-size:12px">${esc(t.title)}</div></td>
                  <td>${esc(t.stationName)}<div class="mono muted" style="font-size:11px">${esc(t.stationId)} · ${esc(t.connectorId)}</div></td>
                  <td class="mono">${esc(t.errorCode)}</td>
                  <td>${statusBadge(t.severity)}</td>
                  <td>${statusBadge(t.status)}</td>
                  <td>${esc(t.assignee)}</td>
                  <td class="muted">${fmtDateTime(t.createdAt)}</td>
                  <td class="flex-row">
                    ${t.status === 'Open' ? `<button class="btn btn-secondary btn-sm" data-assign="${esc(t.id)}">Assign</button>` : ''}
                    ${t.status !== 'Resolved' ? `<button class="btn btn-emerald btn-sm" data-resolve="${esc(t.id)}">Resolve</button>` : '<span class="muted">Done</span>'}
                  </td>
                </tr>`).join('') : '<tr><td colspan="8" class="empty-state">No tickets match filters</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>

        <div class="grid-even">
          <div class="card" style="margin-bottom:0">
            <div class="card-header">
              <div><h2 class="card-title">Firmware Rollout Tracker</h2><div class="card-sub">OTA campaign deployment progress</div></div>
            </div>
            ${renderFirmwarePanel(rollouts)}
          </div>

          <div class="card" style="margin-bottom:0">
            <div class="card-header">
              <div><h2 class="card-title">OCPP Error Code Diagnostics</h2><div class="card-sub">Quick technician remediation guide</div></div>
            </div>
            ${renderErrorCatalog(catalog)}
          </div>
        </div>
      </div>`;

    let searchTimer = null;
    root.querySelector('#mnt-search')?.addEventListener('input', (e) => {
      state.search = e.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => loadAndRender(), 250);
    });
    root.querySelector('#mnt-sev')?.addEventListener('change', (e) => { state.severity = e.target.value; loadAndRender(); });
    root.querySelector('#mnt-status')?.addEventListener('change', (e) => { state.status = e.target.value; loadAndRender(); });
    root.querySelector('#mnt-reset-filters')?.addEventListener('click', () => {
      state.search = '';
      state.severity = 'All';
      state.status = 'All';
      loadAndRender();
    });

    root.querySelectorAll('[data-assign]').forEach((btn) => {
      btn.addEventListener('click', () => openAssignTechModal(ctx, btn.dataset.assign, loadAndRender));
    });

    root.querySelectorAll('[data-resolve]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (btn.disabled) return;
        btn.disabled = true;
        try {
          await apiRequest(`/api/maintenance/tickets/${btn.dataset.resolve}`, {
            method: 'PATCH',
            body: { status: 'Resolved', note: 'Verified safe & returned to service.' }
          });
          ctx.toast(`Ticket ${btn.dataset.resolve} resolved — MTTR updated`);
          loadAndRender();
        } catch (err) {
          ctx.toast(err.message, 'error');
          btn.disabled = false;
        }
      });
    });

    root.querySelectorAll('[data-fw]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (btn.disabled) return;
        btn.disabled = true;
        try {
          await apiRequest(`/api/maintenance/firmware/${btn.dataset.fw}/advance`, { method: 'POST' });
          ctx.toast('Firmware rollout batch (+25%) dispatched');
          loadAndRender();
        } catch (err) {
          ctx.toast(err.message, 'error');
          btn.disabled = false;
        }
      });
    });

    root.querySelector('#mnt-add-btn')?.addEventListener('click', () => openNewTicketModal(ctx, loadAndRender));
  }

  let sseTimer = null;
  ctx.onEvent((evt) => {
    const name = evt.event || '';
    if (name.startsWith('maintenance:') || name === 'operations:connector.faulted' || name === 'operations:connector.recovered') {
      if (name === 'operations:connector.faulted' && evt.payload?.stationId) {
        ctx.toast(`Fault alert received from ${evt.payload.stationId} — ticket queue updated`, 'info');
      }
      clearTimeout(sseTimer);
      sseTimer = setTimeout(() => loadAndRender(), 120);
    }
  });

  await loadAndRender();
  return loadAndRender;
}
