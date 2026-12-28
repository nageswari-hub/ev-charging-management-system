const basePath = '/api/billing';

async function request(method, path, body) {
  const endpoint = path.startsWith(basePath + '/') ? path : `${basePath}/${path.replace(/^\/+/, '')}`;
  const options = { method };
  if (body !== undefined) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(body);
  }

  let response, text;
  try {
    response = await fetch(endpoint, options);
    text = await response.text();
  } catch (cause) {
    throw new Error(`Network error during ${method} ${endpoint}. Check your connection and try again.`, { cause });
  }

  if (response.ok && response.headers.get('content-type')?.includes('text/csv')) return text;

  let data = null;
  if (text.trim()) {
    try {
      data = JSON.parse(text);
    } catch (cause) {
      if (response.ok) throw new Error(`Invalid JSON response from ${method} ${endpoint}`, { cause });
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
