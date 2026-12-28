'use strict';

class HttpError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 2 * 1024 * 1024) {
        reject(new HttpError(413, 'Request body too large'));
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (_err) {
        reject(new HttpError(400, 'Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(body);
}

function compilePattern(pattern) {
  const keys = [];
  const escaped = pattern
    .replace(/\/+$/, '')
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/:([A-Za-z0-9_]+)/g, (_m, key) => {
      keys.push(key);
      return '([^/]+)';
    });
  return { regex: new RegExp(`^${escaped || '/'}$`), keys };
}

function createRouter(prefix = '') {
  const routes = [];
  const normalizedPrefix = prefix.replace(/\/+$/, '');

  function add(method, pathPattern, handler) {
    const full = `${normalizedPrefix}${pathPattern.startsWith('/') ? pathPattern : `/${pathPattern}`}`.replace(/\/+$/, '') || '/';
    const compiled = compilePattern(full);
    routes.push({ method: method.toUpperCase(), full, ...compiled, handler });
  }

  return {
    get: (p, h) => add('GET', p, h),
    post: (p, h) => add('POST', p, h),
    put: (p, h) => add('PUT', p, h),
    patch: (p, h) => add('PATCH', p, h),
    delete: (p, h) => add('DELETE', p, h),
    routes
  };
}

function requireString(value, field, minLen = 1) {
  if (typeof value !== 'string' || value.trim().length < minLen) {
    throw new HttpError(400, `${field} must be a non-empty string`);
  }
  return value.trim();
}

function requireNumber(value, field, min = 0) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < min) {
    throw new HttpError(400, `${field} must be a valid number >= ${min}`);
  }
  return n;
}

function makeId(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 6).toUpperCase()}${Date.now().toString(36).slice(-3).toUpperCase()}`;
}

function toCsv(rows, columns) {
  const escapeCell = (val) => {
    const s = val == null ? '' : String(val);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = columns.map((c) => escapeCell(c.label)).join(',');
  const lines = rows.map((row) => columns.map((c) => escapeCell(typeof c.value === 'function' ? c.value(row) : row[c.key])).join(','));
  return [header, ...lines].join('\r\n');
}

module.exports = {
  HttpError,
  parseJsonBody,
  sendJson,
  createRouter,
  requireString,
  requireNumber,
  makeId,
  toCsv
};
