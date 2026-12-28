import { esc, fmtDateTime, statusBadge } from '/js/api.js';

export function renderTicketsLoading() {
  return `<div class="table-wrap" aria-busy="true">
    <table>
      <thead>
        <tr>
          <th>Ticket ID</th>
          <th>Station</th>
          <th>Connector</th>
          <th>Error Code</th>
          <th>Severity</th>
          <th>Status</th>
          <th>Technician</th>
          <th>Created</th>
        </tr>
      </thead>
      <tbody>
        <tr><td colspan="8" class="empty-state">Loading maintenance tickets...</td></tr>
      </tbody>
    </table>
  </div>`;
}

export function renderTicketsTable(tickets = []) {
  const rows = tickets.length
    ? tickets.map((t) => `<tr>
        <td><strong class="mono">${esc(t.id)}</strong><div style="font-size:12px">${esc(t.title)}</div></td>
        <td>${esc(t.stationName || t.stationId)}<div class="mono muted" style="font-size:11px">${esc(t.stationId)}</div></td>
        <td class="mono">${esc(t.connectorId || '-')}</td>
        <td class="mono">${esc(t.errorCode)}</td>
        <td>${statusBadge(t.severity)}</td>
        <td>${statusBadge(t.status)}</td>
        <td>${esc(t.assignee || 'Unassigned')}</td>
        <td class="muted">${fmtDateTime(t.createdAt)}</td>
      </tr>`).join('')
    : '<tr><td colspan="8" class="empty-state">No maintenance tickets found.</td></tr>';

  return `<div class="table-wrap">
    <table>
      <thead>
        <tr>
          <th>Ticket ID</th>
          <th>Station</th>
          <th>Connector</th>
          <th>Error Code</th>
          <th>Severity</th>
          <th>Status</th>
          <th>Technician</th>
          <th>Created</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  </div>`;
}

export async function loadAndRenderTicketsTable(container, filters = {}, fetchTickets) {
  container.innerHTML = renderTicketsLoading();
  try {
    const loader = fetchTickets || (async (f) => {
      const qs = new URLSearchParams();
      if (f.status && f.status !== 'All') qs.set('status', f.status);
      if (f.severity && f.severity !== 'All') qs.set('severity', f.severity);
      if (typeof f.search === 'string' && f.search.trim()) qs.set('search', f.search.trim());
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      const res = await fetch(`/api/maintenance/tickets${suffix}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    });
    const data = await loader(filters);
    const tickets = data?.tickets || [];
    container.innerHTML = renderTicketsTable(tickets);
    return tickets;
  } catch (err) {
    container.innerHTML = `<div class="state-banner state-error" role="alert">Failed to load tickets: ${esc(err.message || 'Unknown error')}</div>`;
    return [];
  }
}
