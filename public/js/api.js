export async function apiRequest(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
    body: options.body && typeof options.body !== 'string' ? JSON.stringify(options.body) : options.body
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data;
}

export function fmtInr(num) {
  return '₹' + Number(num || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

export function fmtTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function fmtDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
}

export function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (m) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
}

export function statusBadge(status) {
  const map = {
    Online: 'badge-green',
    Available: 'badge-green',
    Paid: 'badge-green',
    Completed: 'badge-green',
    Resolved: 'badge-green',
    Active: 'badge-blue',
    Charging: 'badge-blue',
    Invoiced: 'badge-blue',
    Assigned: 'badge-violet',
    'Rolling Out': 'badge-violet',
    Pending: 'badge-amber',
    Unpaid: 'badge-amber',
    'In Progress': 'badge-amber',
    Medium: 'badge-amber',
    High: 'badge-red',
    Critical: 'badge-red',
    Faulted: 'badge-red',
    Offline: 'badge-gray',
    Failed: 'badge-red',
    Refunded: 'badge-gray',
    Open: 'badge-red',
    Low: 'badge-gray',
    Inactive: 'badge-gray'
  };
  return `<span class="badge ${map[status] || 'badge-gray'}">${esc(status)}</span>`;
}
