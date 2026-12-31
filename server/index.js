'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { CsmsEventBus } = require('./core/eventBus');
const { createRouter, parseJsonBody, sendJson, HttpError } = require('./core/router');

const ROOT_DIR = path.resolve(__dirname, '..');
const MODULES_DIR = path.join(__dirname, 'modules');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf'
};

function createServerApp() {
  const eventBus = new CsmsEventBus();
  const routes = [];
  const loadedModules = [];

  // Core routes
  const coreRouter = createRouter('/api');
  coreRouter.get('/health', async () => ({
    status: 'ok',
    service: 'EV Charging Station Management System',
    uptimeSec: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    modules: loadedModules.map((m) => m.id)
  }));
  coreRouter.get('/meta', async () => ({
    name: 'VoltGrid CSMS',
    version: '1.0.0',
    modules: loadedModules
  }));
  coreRouter.get('/events/recent', async () => ({
    events: eventBus.recentEvents.slice(0, 30)
  }));
  routes.push(...coreRouter.routes);

  // Auto-discover isolated backend modules (ZERO edits needed here when adding/updating modules!)
  const entries = fs.existsSync(MODULES_DIR)
    ? fs.readdirSync(MODULES_DIR, { withFileTypes: true }).filter((d) => d.isDirectory()).sort((a, b) => a.name.localeCompare(b.name))
    : [];

  for (const entry of entries) {
    const modIndex = path.join(MODULES_DIR, entry.name, 'index.js');
    if (!fs.existsSync(modIndex)) continue;
    const modFactory = require(modIndex);
    const router = createRouter(`/api/${entry.name}`);
    const meta = modFactory.register({ router, eventBus, moduleDir: path.join(MODULES_DIR, entry.name) }) || {};
    routes.push(...router.routes);
    loadedModules.push({
      id: entry.name,
      title: meta.title || entry.name,
      owner: meta.owner || 'Unassigned',
      routePrefix: `/api/${entry.name}`,
      accent: meta.accent || '#3b82f6'
    });
  }

  const SECURITY_HEADERS = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
  };

  function serveStatic(reqPath, res) {
    const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
    let target = path.join(PUBLIC_DIR, safePath === '/' ? 'index.html' : safePath);
    if (!target.startsWith(PUBLIC_DIR)) {
      res.writeHead(403, SECURITY_HEADERS);
      return res.end('Forbidden');
    }
    if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
      target = path.join(PUBLIC_DIR, 'index.html');
    }
    const ext = path.extname(target).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      ...SECURITY_HEADERS
    });
    fs.createReadStream(target).pipe(res);
  }

  const server = http.createServer(async (req, res) => {
    Object.entries(SECURITY_HEADERS).forEach(([k, v]) => res.setHeader(k, v));
    try {
      const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      const pathname = urlObj.pathname.replace(/\/+$/, '') || '/';
      const method = (req.method || 'GET').toUpperCase();

      if (method === 'OPTIONS') {
        res.writeHead(204, {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type'
        });
        return res.end();
      }

      if (pathname === '/api/events' && method === 'GET') {
        return eventBus.attachSse(req, res);
      }

      if (pathname.startsWith('/api/')) {
        for (const r of routes) {
          if (r.method !== method) continue;
          const match = pathname.match(r.regex);
          if (!match) continue;
          const params = {};
          r.keys.forEach((k, idx) => { params[k] = decodeURIComponent(match[idx + 1]); });
          const query = Object.fromEntries(urlObj.searchParams.entries());
          const body = ['POST', 'PUT', 'PATCH'].includes(method) ? await parseJsonBody(req) : {};
          const result = await r.handler({ req, res, params, query, body, eventBus });
          if (res.writableEnded) return;
          return sendJson(res, result && result.__status ? result.__status : 200, result && result.__body !== undefined ? result.__body : result);
        }
        return sendJson(res, 404, { error: `API route not found: ${method} ${pathname}` });
      }

      return serveStatic(urlObj.pathname, res);
    } catch (err) {
      if (err instanceof HttpError) {
        return sendJson(res, err.status, { error: err.message, details: err.details });
      }
      console.error('[CSMS Error]', err);
      return sendJson(res, 500, { error: 'Internal server error' });
    }
  });

  return { server, eventBus, loadedModules };
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  const { server, loadedModules } = createServerApp();
  server.listen(port, () => {
    console.log(`==================================================`);
    console.log(` VoltGrid EV CSMS running at http://localhost:${port}`);
    console.log(` Loaded modules (${loadedModules.length}): ${loadedModules.map((m) => m.id).join(', ')}`);
    console.log(`==================================================`);
  });

  const shutdown = (signal) => {
    console.log(`\nReceived ${signal}. Shutting down gracefully...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 5000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

module.exports = { createServerApp };
