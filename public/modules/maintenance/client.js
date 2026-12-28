const BASE_PATH = '/api/maintenance';

async function request(method, path, body) {
  const endpoint = path.startsWith(`${BASE_PATH}/`)
    ? path
    : `${BASE_PATH}/${path.replace(/^\/+/, '')}`;
  const options = { method };
  if (body !== undefined) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(body);
  }

  let response;
  let text;
  try {
    response = await fetch(endpoint, options);
    text = await response.text();
  } catch (cause) {
    throw new Error(`Network error during ${method} ${endpoint}. Check your connection and try again.`, { cause });
  }

  let data = null;
  if (text.trim()) {
    try {
      data = JSON.parse(text);
    } catch (cause) {
      if (response.ok) {
        throw new Error(`Invalid JSON response from ${method} ${endpoint}`, { cause });
      }
    }
  }

  if (!response.ok) {
    const message = data?.error || data?.message || response.statusText || 'Request failed';
    const error = new Error(`${method} ${endpoint} (HTTP ${response.status}): ${message}`);
    error.status = response.status;
    throw error;
  }

  return data;
}

export function get(path) {
  return request('GET', path);
}

export function post(path, body) {
  return request('POST', path, body);
}

export function patch(path, body) {
  return request('PATCH', path, body);
}

export function getSummary() {
  return get('summary');
}

export function listTickets(filters = {}) {
  const qs = new URLSearchParams();
  if (filters.status && filters.status !== 'All') qs.set('status', filters.status);
  if (filters.severity && filters.severity !== 'All') qs.set('severity', filters.severity);
  if (typeof filters.search === 'string' && filters.search.trim()) qs.set('search', filters.search.trim());
  const suffix = qs.toString() ? `tickets?${qs.toString()}` : 'tickets';
  return get(suffix);
}

export function createTicket(payload) {
  return post('tickets', payload);
}

export function updateTicket(id, payload) {
  return patch(`tickets/${encodeURIComponent(id)}`, payload);
}

export function listErrorCatalog() {
  return get('error-catalog');
}

export function listFirmware() {
  return get('firmware');
}

export function advanceFirmware(id) {
  return post(`firmware/${encodeURIComponent(id)}/advance`);
}
