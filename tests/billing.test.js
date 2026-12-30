'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { CsmsEventBus } = require('../server/core/eventBus');
const { calculatePricing } = require('../server/modules/billing/pricing');
const { createBillingService } = require('../server/modules/billing/service');

function run() {
  const ccs2Tariff = {
    id: 'TRF-CCS2',
    name: 'DC Fast CCS2',
    connectorType: 'CCS2',
    ratePerKwh: 18.5,
    connectionFee: 20,
    idleFeePerMin: 2.5,
    taxPct: 18,
    active: true
  };

  // 1. 18% GST with energy + connection + idle fee
  const fast = calculatePricing(ccs2Tariff, 20, 10);
  assert.equal(fast.energyCost, 370);
  assert.equal(fast.connectionFee, 20);
  assert.equal(fast.idleCost, 25);
  assert.equal(fast.subtotal, 415);
  assert.equal(fast.gst, 74.7);
  assert.equal(fast.grandTotal, 489.7);

  // 2. 0% GST Type 2 plan without idle minutes
  const acTariff = {
    id: 'TRF-AC',
    name: 'AC Zero Tax',
    connectorType: 'Type 2',
    ratePerKwh: 11,
    connectionFee: 10,
    idleFeePerMin: 1,
    taxPct: 0,
    active: true
  };
  const slow = calculatePricing(acTariff, 15);
  assert.equal(slow.energyCost, 165);
  assert.equal(slow.idleCost, 0);
  assert.equal(slow.gst, 0);
  assert.equal(slow.grandTotal, 175);

  // 3. Fallback / rounding accuracy
  const fallback = calculatePricing({
    id: 'TRF-FALLBACK',
    name: 'Fallback All',
    connectorType: 'All',
    ratePerKwh: 14.33,
    connectionFee: 0,
    idleFeePerMin: 0.75,
    taxPct: 18,
    active: true
  }, 7.33, 3);
  assert.equal(fallback.energyCost, 105.04);
  assert.equal(fallback.idleCost, 2.25);
  assert.equal(fallback.subtotal, 107.29);
  assert.equal(fallback.gst, 19.31);
  assert.equal(fallback.grandTotal, 126.6);

  // 4. Rejects negative energy/idle inputs
  assert.throws(() => calculatePricing(ccs2Tariff, -5, 0), /non-negative/);
  assert.throws(() => calculatePricing(ccs2Tariff, 5, -1), /non-negative/);

  console.log('BIL PRICING UNIT TESTS PASSED');

  // 5. Full EventBus integration: operations:session.stopped -> CDR -> Invoice -> Paid
  const dataPath = path.join(__dirname, '..', 'server', 'modules', 'billing', 'data.json');
  const hadFile = fs.existsSync(dataPath);
  const backup = hadFile ? fs.readFileSync(dataPath, 'utf8') : null;
  const eventBus = new CsmsEventBus();
  const emitted = [];
  eventBus.subscribe('billing:cdr.created', (p) => emitted.push({ event: 'billing:cdr.created', payload: p }));
  eventBus.subscribe('billing:invoice.paid', (p) => emitted.push({ event: 'billing:invoice.paid', payload: p }));

  try {
    const svc = createBillingService({ eventBus });
    const sessionId = `SES-TEST-${Date.now()}`;
    const beforeCount = svc.listCdrs().length;

    const stoppedPayload = {
      sessionId,
      stationId: 'STN-HYD-01',
      stationName: 'Integration Hub',
      connectorId: 'C1',
      connectorType: 'CCS2',
      userId: 'DRV-INT',
      kwhDelivered: 25,
      durationMinutes: 30,
      startedAt: new Date(Date.now() - 1800000).toISOString(),
      endedAt: new Date().toISOString()
    };

    eventBus.publish('operations:session.stopped', stoppedPayload);
    assert.equal(svc.listCdrs().length, beforeCount + 1, 'Expected auto-created CDR');
    const cdr = svc.listCdrs().find((c) => c.sessionId === sessionId);
    assert.ok(cdr);
    assert.equal(cdr.status, 'Pending');
    assert.ok(emitted.some((e) => e.event === 'billing:cdr.created' && e.payload.cdrId === cdr.id));

    // Idempotency: publishing duplicate session.stopped should NOT create a second CDR
    eventBus.publish('operations:session.stopped', stoppedPayload);
    assert.equal(svc.listCdrs().length, beforeCount + 1, 'Duplicate sessionId must not create duplicate CDR');
    assert.equal(emitted.filter((e) => e.event === 'billing:cdr.created').length, 1);

    // Generate invoice & block duplicate invoice (409)
    const inv = svc.generateInvoice(cdr.id);
    assert.equal(inv.cdrId, cdr.id);
    assert.equal(inv.amount, cdr.total);
    assert.throws(() => svc.generateInvoice(cdr.id), /already exists/);

    // Mark Paid emits billing:invoice.paid
    const paid = svc.updateInvoiceStatus(inv.id, 'Paid');
    assert.equal(paid.status, 'Paid');
    const paidEvt = emitted.find((e) => e.event === 'billing:invoice.paid' && e.payload.invoiceId === inv.id);
    assert.ok(paidEvt);
    assert.equal(paidEvt.payload.amount, inv.amount);

    console.log('BIL EVENT INTEGRATION TESTS PASSED');
  } finally {
    if (hadFile) fs.writeFileSync(dataPath, backup, 'utf8');
    else if (fs.existsSync(dataPath)) fs.unlinkSync(dataPath);
  }
}

run();
