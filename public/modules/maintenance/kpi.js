import { esc } from '/js/api.js';

const KPI_DEFS = [
  { key: 'openTickets', label: 'Open Tickets', color: '#ef4444', sub: () => 'Needs triage', fmt: (v) => v ?? 0 },
  { key: 'criticalFaults', label: 'Critical Faults', color: '#dc2626', sub: () => 'Active SLA priority', fmt: (v) => v ?? 0 },
  { key: 'inProgress', label: 'In Progress', color: '#f59e0b', sub: () => 'Assigned / active repair', fmt: (v) => v ?? 0 },
  { key: 'resolvedTickets', label: 'Resolved / MTTR', color: '#10b981', sub: (s) => `Avg MTTR: ${s.mttrHours ?? 0} hrs`, fmt: (v) => v ?? 0 },
  { key: 'firmwareCompliancePct', label: 'Firmware Compliance', color: '#8b5cf6', sub: () => 'Units on latest target', fmt: (v) => `${v ?? 0}%` }
];

export function renderKpiLoading() {
  return `<div class="kpi-grid" aria-busy="true">${KPI_DEFS.map((k) => `
    <div class="kpi-card" style="--kpi-color:${k.color}">
      <div class="kpi-label">${esc(k.label)}</div>
      <div class="kpi-value muted">…</div>
      <div class="kpi-sub">Loading...</div>
    </div>`).join('')}</div>`;
}

export function renderKpiError(message) {
  return `<div class="state-banner state-error" role="alert">Failed to load maintenance KPIs: ${esc(message || 'Unknown error')}</div>`;
}

export function renderKpiCards(summary = {}) {
  return `<div class="kpi-grid">${KPI_DEFS.map((k) => `
    <div class="kpi-card" style="--kpi-color:${k.color}">
      <div class="kpi-label">${esc(k.label)}</div>
      <div class="kpi-value">${esc(String(k.fmt(summary[k.key])))}</div>
      <div class="kpi-sub">${esc(k.sub(summary))}</div>
    </div>`).join('')}</div>`;
}

export async function loadAndRenderKpis(container, fetchSummary) {
  container.innerHTML = renderKpiLoading();
  try {
    const loader = fetchSummary || (async () => {
      const res = await fetch('/api/maintenance/summary');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    });
    const summary = await loader();
    container.innerHTML = renderKpiCards(summary);
    return summary;
  } catch (err) {
    container.innerHTML = renderKpiError(err.message);
    return null;
  }
}
