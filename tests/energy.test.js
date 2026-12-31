'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { CsmsEventBus } = require('../server/core/eventBus');
const { createEnergyService } = require('../server/modules/energy/service');
const { calculateDlbCaps, calculateHeadroomPct } = require('../server/modules/energy/dlb');

function run() {
  // 1. ENG-PR27: DLB proportional caps, reserve buffer & clamping
  const dlb = calculateDlbCaps({
    capacityKw: 200,
    reservePct: 10, // 180 kW usable
    baseLoadKw: 30, // 150 kW available for EVs
    connectors: [
      { id: 'C1', maxKw: 120, requestedKw: 120 },
      { id: 'C2', maxKw: 120, requestedKw: 120 }
    ]
  });
  assert.equal(dlb.usableCapacityKw, 180);
  assert.equal(dlb.availableForEvKw, 150);
  assert.equal(dlb.allocatedKw, 150);
  assert.equal(dlb.allocations[0].capKw, 75);
  assert.equal(dlb.allocations[1].capKw, 75);

  const underLoad = calculateDlbCaps({
    capacityKw: 200,
    reservePct: 10,
    baseLoadKw: 0,
    connectors: [{ id: 'C1', maxKw: 60 }, { id: 'C2', maxKw: 60 }]
  });
  assert.equal(underLoad.allocatedKw, 120);
  assert.equal(underLoad.headroomKw, 60);

  assert.equal(calculateHeadroomPct(200, 50), 75);
  assert.equal(calculateHeadroomPct(200, 250), 0);

  // 2. Isolated service tests: summary, ESG mix = 100%, TOU CRUD & DLB site updates
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'eng-test-'));
  const eventBus = new CsmsEventBus();
  const loadAlerts = [];
  eventBus.subscribe('energy:load.limit_reached', (p) => loadAlerts.push(p));

  try {
    const svc = createEnergyService({ moduleDir: tmpDir, eventBus });
    const summary = svc.getSummary();
    assert.ok(summary.totalCapacityKw > 0);
    assert.ok(summary.co2SavedKg > 0);
    assert.equal(summary.treesEquivalent, Math.round(summary.co2SavedKg / 21));

    const mix = svc.getEnergyMix();
    const mixSum = mix.solarPct + mix.bessPct + mix.gridGreenPct + mix.gridStandardPct;
    assert.equal(mixSum, 100, `Energy mix must sum to 100%, got ${mixSum}`);

    const rule = svc.createTouRule({ name: 'Solar Boost', window: '11:00 - 15:00', tier: 'Off-Peak', maxCapPct: 95 });
    assert.ok(rule.id.startsWith('TOU-'));
    assert.equal(svc.toggleTouRule(rule.id).active, false);

    // 3. ENG-PR28: Session start/stop load tracking & >=90% alert event integration
    const hydSite = svc.listSites().find((s) => s.stationId === 'STN-HYD-01');
    const initialLoad = hydSite.currentLoadKw;
    const initialCo2 = svc.getSummary().co2SavedKg;

    // Trigger load push >= 90% of capacityKw
    const boostKw = Math.max(20, hydSite.capacityKw - initialLoad);
    eventBus.publish('operations:session.started', {
      sessionId: 'SES-ENG-1',
      stationId: 'STN-HYD-01',
      stationName: hydSite.name,
      connectorId: 'C1',
      powerKw: boostKw,
      userId: 'DRV-ENG',
      startedAt: new Date().toISOString()
    });
    assert.ok(loadAlerts.length >= 1, 'Expected energy:load.limit_reached event when load >= 90%');
    assert.equal(loadAlerts[0].siteId, hydSite.id);
    assert.ok(loadAlerts[0].loadKw >= loadAlerts[0].capacityKw * 0.9);

    // Stopping session reduces load & increases CO2 saved
    eventBus.publish('operations:session.stopped', {
      sessionId: 'SES-ENG-1',
      stationId: 'STN-HYD-01',
      stationName: hydSite.name,
      connectorId: 'C1',
      connectorType: 'CCS2',
      userId: 'DRV-ENG',
      kwhDelivered: 100,
      durationMinutes: 45,
      startedAt: new Date().toISOString(),
      endedAt: new Date().toISOString()
    });
    const afterSite = svc.listSites().find((s) => s.stationId === 'STN-HYD-01');
    assert.ok(afterSite.currentLoadKw < hydSite.capacityKw);
    assert.ok(svc.getSummary().co2SavedKg > initialCo2, 'Expected CO2 offset to rise after session.stopped');

    console.log('ENG DLB + ESG UNIT TESTS PASSED');
    console.log('ENG EVENT INTEGRATION TESTS PASSED');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

run();
