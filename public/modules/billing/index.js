import { apiRequest, esc, fmtInr, fmtDateTime, statusBadge } from '/js/api.js';
import { renderBarChart } from '/js/charts.js';
import { get } from './client.js';

const INR_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

function formatInr(amount) {
  const num = Number(amount);
  return INR_FORMATTER.format(Number.isFinite(num) ? num : 0);
}

function escapeCsvCell(value) {
  const s = value == null ? '' : String(value);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function renderKpis(summary) {
  const metrics = [
    ['Collected Revenue', formatInr(summary?.totalRevenue), `${summary?.paidInvoices ?? 0} paid invoices`, 'blue'],
    ["Today's Gross", formatInr(summary?.todayRevenue), 'Gross revenue today', 'cyan'],
    ['Energy Billed', `${(summary?.totalKwhBilled ?? 0).toLocaleString('en-IN')} kWh`, 'Across all CDRs', 'emerald'],
    ['Pending CDRs', summary?.pendingCdrs ?? 0, 'Ready to invoice', 'amber'],
    ['Failed Payments', summary?.failedInvoices ?? 0, `Avg session: ${formatInr(summary?.avgSessionValue)}`, 'red']
  ];
  return `<div class="kpi-grid">${metrics.map(([label, value, detail, color]) => `
    <div class="kpi-card" style="--kpi-color:var(--${color})">
      <div class="kpi-label">${label}</div>
      <div class="kpi-value">${esc(String(value))}</div>
      <div class="kpi-sub">${esc(detail)}</div>
    </div>`).join('')}</div>`;
}

function openCreateTariffModal(ctx, onCreated) {
  ctx.openModal('Create Tariff Plan', `
    <form id="tariff-form" class="form-grid">
      <div class="field"><label>Plan Name</label><input class="input" name="name" required minlength="2" placeholder="e.g. Weekend Fleet Saver" /></div>
      <div class="form-row">
        <div class="field"><label>Connector Type</label><select class="select" name="connectorType"><option>CCS2</option><option>Type 2</option><option>CHAdeMO</option><option>All</option></select></div>
        <div class="field"><label>Rate / kWh (INR)</label><input class="input" type="number" step="0.5" min="1" name="ratePerKwh" value="15.0" required /></div>
      </div>
      <div class="form-row">
        <div class="field"><label>Connection Fee (INR)</label><input class="input" type="number" min="0" step="1" name="connectionFee" value="15" /></div>
        <div class="field"><label>Idle Fee / min (INR)</label><input class="input" type="number" min="0" step="0.5" name="idleFeePerMin" value="1.5" /></div>
      </div>
      <div class="field"><label>Tax / GST %</label><input class="input" type="number" min="0" max="28" step="0.5" name="taxPct" value="18" /></div>
      <div class="form-actions">
        <button type="button" class="btn btn-secondary" id="cancel-trf">Cancel</button>
        <button type="submit" class="btn btn-primary">Save Tariff</button>
      </div>
    </form>`, (body, close) => {
    body.querySelector('#cancel-trf').addEventListener('click', close);
    body.querySelector('#tariff-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const raw = Object.fromEntries(new FormData(e.target).entries());
      const payload = {
        name: raw.name.trim(),
        connectorType: raw.connectorType,
        ratePerKwh: Number(raw.ratePerKwh),
        connectionFee: Number(raw.connectionFee || 0),
        idleFeePerMin: Number(raw.idleFeePerMin || 0),
        taxPct: Number(raw.taxPct || 0)
      };
      if (!Number.isFinite(payload.ratePerKwh) || payload.ratePerKwh < 1) {
        return ctx.toast('Rate per kWh must be at least ₹1', 'error');
      }
      try {
        await apiRequest('/api/billing/tariffs', { method: 'POST', body: payload });
        close();
        ctx.toast('Tariff plan created');
        onCreated();
      } catch (err) { ctx.toast(err.message, 'error'); }
    });
  });
}

function renderInvoiceLedger(invoices) {
  if (!invoices.length) {
    return '<tr><td colspan="8" class="empty-state">No invoices generated yet</td></tr>';
  }
  return invoices.map((i) => `<tr>
    <td><strong class="mono">${esc(i.id)}</strong><div class="muted mono" style="font-size:11px">${esc(i.cdrId)}</div></td>
    <td>${esc(i.userId)}</td>
    <td>${esc(i.stationName)}</td>
    <td>${esc(i.method)}</td>
    <td class="mono"><strong>${formatInr(i.amount)}</strong></td>
    <td>${statusBadge(i.status)}</td>
    <td class="muted">${fmtDateTime(i.issuedAt)}</td>
    <td class="flex-row">
      ${i.status !== 'Paid' && i.status !== 'Refunded' ? `<button class="btn btn-emerald btn-sm" data-inv-status="${esc(i.id)}|Paid">Mark Paid</button>` : ''}
      ${i.status === 'Paid' ? `<button class="btn btn-danger btn-sm" data-inv-status="${esc(i.id)}|Refunded">Refund</button>` : ''}
      ${i.status === 'Refunded' ? '<span class="muted">Closed</span>' : ''}
    </td>
  </tr>`).join('');
}

function renderRevenueChart(series) {
  const list = Array.isArray(series) ? series : [];
  if (!list.length) return '<div class="empty-state">No revenue trend data yet</div>';
  return renderBarChart(list, { valueKey: 'amount', labelKey: 'label', color: '#3b82f6' });
}

export async function mount(root, ctx) {
  let state = { cdrStatus: 'All', search: '' };
  root.innerHTML = `<div class="mod-billing">
    <div class="card muted" role="status">Loading billing overview…</div>
    <div class="tariff-grid"><div class="tariff-card muted" role="status">Loading tariff plans…</div></div>
    <div class="card muted" role="status">Loading charge detail records…</div>
  </div>`;

  async function loadAndRender() {
    try {
      await renderDashboard();
    } catch {
      root.innerHTML = `<div class="mod-billing"><div class="card space-between" role="alert">
        Could not load billing data. <button class="btn btn-secondary btn-sm" id="bil-retry">Retry</button>
      </div></div>`;
    }
    root.querySelector('#bil-retry')?.addEventListener('click', loadAndRender);
  }

  async function renderDashboard() {
    const qs = new URLSearchParams();
    if (state.cdrStatus !== 'All') qs.set('status', state.cdrStatus);
    if (state.search.trim()) qs.set('search', state.search.trim());

    let summaryError = false;
    const [summary, seriesRes, tariffsRes, cdrsRes, invoicesRes] = await Promise.all([
      get('/summary').catch(() => { summaryError = true; }),
      apiRequest('/api/billing/revenue-series'),
      get('/tariffs').catch(() => ({ error: true })),
      get(qs.size ? `/cdrs?${qs}` : '/cdrs').catch(() => ({ error: true })),
      apiRequest('/api/billing/invoices')
    ]);
    const tariffs = tariffsRes?.tariffs ?? [];
    const cdrs = cdrsRes?.cdrs ?? [];
    const invoices = invoicesRes.invoices || [];

    root.innerHTML = `
      <div class="mod-billing">
        ${summaryError ? `
          <div class="card space-between" role="alert">
            Billing overview unavailable.
            <button class="btn btn-secondary btn-sm" id="bil-retry">Retry</button>
          </div>` : renderKpis(summary)}

        <div class="grid-2">
          <div class="card" style="margin-bottom:0">
            <div class="card-header">
              <div><h2 class="card-title">Weekly Revenue Trend (INR)</h2><div class="card-sub">Total: ${fmtInr((seriesRes.series || []).reduce((s, d) => s + (Number(d.amount) || 0), 0))}</div></div>
              <button id="bil-export-csv" class="btn btn-secondary btn-sm" type="button">⬇ Export CSV</button>
            </div>
            ${renderRevenueChart(seriesRes.series)}
          </div>

          <div class="card" style="margin-bottom:0">
            <div class="card-header">
              <div><h2 class="card-title">Tariff Plans</h2><div class="card-sub">Pricing rules applied to CDRs</div></div>
              <button id="bil-add-tariff" class="btn btn-primary btn-sm">+ New Tariff</button>
            </div>
            <div class="tariff-grid" aria-label="Tariff plans" role="group">
              ${tariffsRes?.error ? `
                <div class="tariff-card" role="alert">Could not load tariff plans.
                  <button class="btn btn-secondary btn-sm" id="bil-retry-tariffs">Retry</button>
                </div>` : !tariffs.length ? `
                <div class="tariff-card muted" role="status">No tariff plans yet. Select New Tariff to add one.</div>
              ` : tariffs.map((t) => `
                <div class="tariff-card">
                  <div class="space-between">
                    <strong>${esc(t.name)}</strong>
                    ${statusBadge(t.active ? 'Active' : 'Inactive')}
                  </div>
                  <div class="tariff-rate">${formatInr(t.ratePerKwh)}<span class="muted" style="font-size:12px"> / kWh</span></div>
                  <div class="muted">Connector: ${esc(t.connectorType)}</div>
                  <div class="muted">Connection fee: ${formatInr(t.connectionFee)}</div>
                  <div class="muted">Idle fee: ${formatInr(t.idleFeePerMin)}/min</div>
                  <div class="muted">GST: ${esc(String(t.taxPct))}%</div>
                  <button class="btn btn-secondary btn-sm" style="margin-top:4px;align-self:flex-start" data-toggle-tariff="${esc(t.id)}">${t.active ? 'Deactivate' : 'Activate'}</button>
                </div>`).join('')}
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div><h2 class="card-title">Charge Detail Records (CDRs)</h2><div class="card-sub">Auto-created whenever a charging session stops in Operations</div></div>
            <div class="toolbar">
              <input id="bil-search" class="input" placeholder="Search CDR, driver, station..." value="${esc(state.search)}" />
              <select id="bil-status" class="select">
                ${['All', 'Pending', 'Invoiced'].map((s) => `<option ${state.cdrStatus === s ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
              ${(state.search || state.cdrStatus !== 'All') ? '<button id="bil-reset-filters" class="btn btn-secondary btn-sm">Clear</button>' : ''}
            </div>
          </div>
          <div class="table-wrap">
            <table aria-label="Charge detail records">
              <thead><tr><th>CDR ID / Session ID</th><th>Station</th><th>Driver</th><th>Energy (kWh)</th><th>Tariff</th><th>Total (incl. GST)</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                ${cdrsRes?.error ? `<tr><td colspan="8" role="alert">
                  Could not load charge detail records.
                  <button class="btn btn-secondary btn-sm" id="bil-retry-cdrs">Retry</button>
                </td></tr>` : !cdrs.length ? `<tr><td colspan="8" class="muted" role="status">
                  ${qs.size ? 'No records match your filters.' : 'No charge detail records yet.'}
                </td></tr>` : ''}
                ${cdrs.map((c) => `<tr>
                  <td><strong class="mono">${esc(c.id)}</strong><div class="muted mono" style="font-size:11px">${esc(c.sessionId)}</div></td>
                  <td>${esc(c.stationName || '—')}<div class="muted">${esc([c.connectorType, c.durationMin != null ? `${c.durationMin}m` : ''].filter(Boolean).join(' · '))}</div></td>
                  <td>${esc(c.userId || '—')}</td>
                  <td class="mono">${esc(String(c.energyKwh ?? c.kwh ?? '—'))}</td>
                  <td class="mono muted">${esc(c.tariffId)}</td>
                  <td class="mono"><strong>${formatInr(c.totalAmount ?? c.total)}</strong></td>
                  <td>${statusBadge(c.status)}</td>
                  <td>${c.status === 'Pending' ? `<button class="btn btn-primary btn-sm" data-gen-inv="${esc(c.id)}">Generate Invoice</button>` : '<span class="muted">Issued</span>'}</td>
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div><h2 class="card-title">Invoices & Payment Ledger</h2><div class="card-sub">Reconcile payments or issue refunds</div></div>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Invoice</th><th>Driver</th><th>Station</th><th>Method</th><th>Amount</th><th>Status</th><th>Issued</th><th>Actions</th></tr></thead>
              <tbody>
                ${renderInvoiceLedger(invoices)}
              </tbody>
            </table>
          </div>
        </div>
      </div>`;

    let searchTimer = null;
    root.querySelector('#bil-search')?.addEventListener('input', (e) => {
      state.search = e.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => loadAndRender(), 250);
    });
    root.querySelector('#bil-status')?.addEventListener('change', (e) => { state.cdrStatus = e.target.value; loadAndRender(); });
    root.querySelector('#bil-reset-filters')?.addEventListener('click', () => {
      state.search = '';
      state.cdrStatus = 'All';
      loadAndRender();
    });
    root.querySelector('#bil-export-csv')?.addEventListener('click', async () => {
      try {
        const res = await fetch('/api/billing/invoices/export.csv');
        if (!res.ok) throw new Error(`CSV export failed (HTTP ${res.status})`);
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'ev-invoices.csv';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        ctx.toast('Exported ev-invoices.csv');
      } catch (err) { ctx.toast(err.message, 'error'); }
    });
    root.querySelector('#bil-retry-tariffs')?.addEventListener('click', loadAndRender);
    root.querySelector('#bil-retry-cdrs')?.addEventListener('click', loadAndRender);
    root.querySelectorAll('[data-toggle-tariff]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (btn.disabled) return;
        btn.disabled = true;
        try {
          const r = await apiRequest(`/api/billing/tariffs/${encodeURIComponent(btn.dataset.toggleTariff)}/toggle`, { method: 'PATCH' });
          const nextState = r?.tariff?.active ? 'activated' : 'deactivated';
          ctx.toast(`Tariff ${r?.tariff?.name || btn.dataset.toggleTariff} ${nextState}`);
          loadAndRender();
        } catch (err) {
          ctx.toast(err.message, 'error');
          btn.disabled = false;
        }
      });
    });
    root.querySelectorAll('[data-gen-inv]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (btn.disabled) return;
        btn.disabled = true;
        try {
          const r = await apiRequest(`/api/billing/cdrs/${encodeURIComponent(btn.dataset.genInv)}/invoice`, { method: 'POST' });
          ctx.toast(`Invoice ${r.invoice.id} generated (${fmtInr(r.invoice.amount)})`);
          loadAndRender();
        } catch (err) {
          ctx.toast(err.message, 'error');
          btn.disabled = false;
        }
      });
    });
    root.querySelectorAll('[data-inv-status]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (btn.disabled) return;
        btn.disabled = true;
        const [id, status] = btn.dataset.invStatus.split('|');
        try {
          await apiRequest(`/api/billing/invoices/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: { status } });
          ctx.toast(`Invoice ${id} marked ${status}`);
          loadAndRender();
        } catch (err) {
          ctx.toast(err.message, 'error');
          btn.disabled = false;
        }
      });
    });
    root.querySelector('#bil-add-tariff')?.addEventListener('click', () => openCreateTariffModal(ctx, loadAndRender));
  }

  let sseTimer = null;
  ctx.onEvent((evt) => {
    const name = evt.event || '';
    if (name.startsWith('billing:') || name === 'operations:session.stopped') {
      if (name === 'billing:cdr.created' && evt.payload?.cdrId) {
        ctx.toast(`New CDR ${evt.payload.cdrId} ready to invoice`, 'info');
      }
      clearTimeout(sseTimer);
      sseTimer = setTimeout(() => loadAndRender(), 120);
    }
  });

  await loadAndRender();
  return loadAndRender;
}
