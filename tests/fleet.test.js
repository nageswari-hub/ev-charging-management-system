'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { CsmsEventBus } = require('../server/core/eventBus');
const { createFleetService } = require('../server/modules/fleet/service');
const { evaluateVehicleReadiness, buildDepotSchedulePlan } = require('../server/modules/fleet/scheduler');

function run() {
  const urgent = evaluateVehicleReadiness({
    id: 'FLT-X',
    batteryKwh: 100,
    currentSocPct: 10,
    targetSocPct: 90,
    maxChargeKw: 50,
    departureAt: new Date(Date.now() + 3600000).toISOString()
  });
  assert.equal(urgent.energyNeededKwh, 80);
  assert.equal(urgent.risk, 'At Risk');

  const plan = buildDepotSchedulePlan([
    { id: 'FLT-1', name: 'Bus 1', batteryKwh: 200, currentSocPct: 50, targetSocPct: 90, maxChargeKw: 100, priority: 'Urgent', status: 'Charging', departureAt: new Date(Date.now() + 2 * 3600000).toISOString() },
    { id: 'FLT-2', name: 'Van 2', batteryKwh: 60, currentSocPct: 40, targetSocPct: 90, maxChargeKw: 50, priority: 'Eco', status: 'Parked', departureAt: new Date(Date.now() + 4 * 3600000).toISOString() }
  ], 100);
  assert.equal(plan.vehicleCount, 2);
  assert.ok(plan.totalAllocatedKw <= 100.1);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'flt-test-'));
  const eventBus = new CsmsEventBus();
  try {
    const svc = createFleetService({ moduleDir: tmpDir, eventBus });
    const summary = svc.getSummary();
    assert.equal(summary.totalVehicles, 6);

    const v = svc.createVehicle({ name: 'Test EV Van', plate: 'TS-01-EV-9999', batteryKwh: 70, currentSocPct: 50, targetSocPct: 90 });
    assert.ok(v.id.startsWith('FLT-'));
    const updated = svc.updateVehicle(v.id, { currentSocPct: 92, status: 'Charging' });
    assert.equal(updated.status, 'Ready');
    assert.ok(svc.exportCsv().includes('Vehicle ID,Vehicle'));
    assert.equal(svc.deleteVehicle(v.id).deleted, true);

    console.log('FLEET UNIT + SCHEDULER TESTS PASSED');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

run();
