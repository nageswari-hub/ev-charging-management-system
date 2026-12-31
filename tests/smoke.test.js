'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createServerApp } = require('../server/index');

async function req(baseUrl, method, urlPath, body) {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch (_err) {}
  return { status: res.status, json, text, headers: res.headers };
}

async function run() {
  const { server, loadedModules } = createServerApp();
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    console.log(`Testing EV CSMS on ${baseUrl}...`);
    assert.equal(loadedModules.length, 6, 'Expected 6 auto-discovered modules');

    // 1. Health & Meta
    const health = await req(baseUrl, 'GET', '/api/health');
    assert.equal(health.status, 200);
    assert.deepEqual(health.json.modules.sort(), ['billing', 'drivers', 'energy', 'fleet', 'maintenance', 'operations']);

    // 2. Frontend shell serves cleanly
    const html = await req(baseUrl, 'GET', '/');
    assert.equal(html.status, 200);
    assert.ok(html.text.includes('VoltGrid CSMS'), 'Expected HTML shell title');

    // 3. All 6 Dashboard summaries return 200
    for (const mod of ['operations', 'billing', 'maintenance', 'energy', 'fleet', 'drivers']) {
      const r = await req(baseUrl, 'GET', `/api/${mod}/summary`);
      assert.equal(r.status, 200, `${mod} summary failed`);
      assert.equal(typeof r.json, 'object');
    }

    // 4. Cross-module test: Start -> Stop session in Operations => Auto-creates CDR in Billing
    const beforeCdrs = await req(baseUrl, 'GET', '/api/billing/cdrs');
    const cdrsBeforeCount = beforeCdrs.json.cdrs.length;

    const startRes = await req(baseUrl, 'POST', '/api/operations/stations/STN-HYD-01/connectors/C2/start', { userId: 'DRV-TEST' });
    assert.equal(startRes.status, 201);
    assert.equal(startRes.json.session.status, 'Active');

    const stopRes = await req(baseUrl, 'POST', '/api/operations/stations/STN-HYD-01/connectors/C2/stop');
    assert.equal(stopRes.status, 200);
    assert.equal(stopRes.json.session.status, 'Completed');

    const afterCdrs = await req(baseUrl, 'GET', '/api/billing/cdrs');
    assert.equal(afterCdrs.json.cdrs.length, cdrsBeforeCount + 1, 'Billing should auto-create CDR on session.stopped');

    // 5. Cross-module test: Fault connector in Operations => Auto-creates Ticket in Maintenance
    const beforeTkt = await req(baseUrl, 'GET', '/api/maintenance/tickets');
    const faultRes = await req(baseUrl, 'POST', '/api/operations/stations/STN-CHN-04/connectors/C1/fault', {
      errorCode: 'OverCurrentFailure',
      severity: 'Critical',
      message: 'Smoke test fault'
    });
    assert.equal(faultRes.status, 200);
    const afterTkt = await req(baseUrl, 'GET', '/api/maintenance/tickets');
    assert.equal(afterTkt.json.tickets.length, beforeTkt.json.tickets.length + 1, 'Maintenance should auto-create ticket on connector.faulted');

    // Recover connector back to clean state
    const recRes = await req(baseUrl, 'POST', '/api/operations/stations/STN-CHN-04/connectors/C1/recover');
    assert.equal(recRes.status, 200);

    // 6. CSV export works
    const csvRes = await req(baseUrl, 'GET', '/api/billing/invoices/export.csv');
    assert.equal(csvRes.status, 200);
    assert.ok(csvRes.text.includes('Invoice ID,CDR ID'), 'CSV header missing');

    // 7. Energy site & TOU endpoints work
    const sitesRes = await req(baseUrl, 'GET', '/api/energy/sites');
    assert.ok(sitesRes.json.sites.length >= 5);
    const touRes = await req(baseUrl, 'GET', '/api/energy/tou-rules');
    assert.ok(touRes.json.rules.length >= 4);

    // 8. Static module assets load properly
    for (const mod of ['operations', 'billing', 'maintenance', 'energy', 'fleet', 'drivers']) {
      const js = await req(baseUrl, 'GET', `/modules/${mod}/index.js`);
      assert.equal(js.status, 200, `${mod} frontend JS missing`);
      const css = await req(baseUrl, 'GET', `/modules/${mod}/styles.css`);
      assert.equal(css.status, 200, `${mod} frontend CSS missing`);
    }

    console.log('ALL SMOKE & CROSS-MODULE INTEGRATION TESTS PASSED!');
  } finally {
    server.close();
    // Reset seeded data files so repo starts clean after smoke test
    for (const mod of ['operations', 'billing', 'maintenance', 'energy', 'fleet', 'drivers']) {
      const p = path.join(__dirname, '..', 'server', 'modules', mod, 'data.json');
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
  }
}

run().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
