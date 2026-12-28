'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { CsmsEventBus } = require('../server/core/eventBus');
const { createOperationsService } = require('../server/modules/operations/service');
const { canTransition, assertTransition } = require('../server/modules/operations/stateMachine');
const { validateStationInput } = require('../server/modules/operations/schema');

function run() {
  // 1. State machine transitions
  assert.equal(canTransition('Available', 'Charging'), true);
  assert.equal(canTransition('Charging', 'Available'), true);
  assert.equal(canTransition('Faulted', 'Charging'), false);
  assert.throws(() => assertTransition('Faulted', 'Charging'), /Invalid/);

  // 2. Schema validation
  assert.equal(validateStationInput({ name: 'Test Hub', region: 'Hyderabad', maxKw: 120, connectorCount: 2 }).valid, true);
  assert.equal(validateStationInput({ name: 'A', region: 'H', maxKw: 999 }).valid, false);

  // 3. Isolated service CRUD + session + fault lifecycle
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ops-test-'));
  const eventBus = new CsmsEventBus();
  try {
    const svc = createOperationsService({ moduleDir: tmpDir, eventBus });
    const summary = svc.getSummary();
    assert.equal(summary.totalStations, 6);

    const created = svc.createStation({ name: 'Airport Hub', region: 'Hyderabad', connectorCount: 2, maxKw: 120 });
    assert.ok(created.id.startsWith('STN-'));
    assert.equal(svc.getStation(created.id).connectors.length, 2);

    const ses = svc.startSession(created.id, 'C1', { userId: 'DRV-900' });
    assert.equal(ses.status, 'Active');
    assert.throws(() => svc.startSession(created.id, 'C1'), /currently Charging/);

    const stopped = svc.stopSession(created.id, 'C1');
    assert.equal(stopped.status, 'Completed');
    assert.throws(() => svc.stopSession(created.id, 'C1'), /No active charging session/);

    const fault = svc.triggerFault(created.id, 'C2', { errorCode: 'HighTemperature', severity: 'High' });
    assert.equal(fault.status, 'Faulted');
    assert.throws(() => svc.triggerFault(created.id, 'C2', {}), /already Faulted/);

    const rec = svc.clearFault(created.id, 'C2');
    assert.equal(rec.status, 'Available');
    assert.throws(() => svc.clearFault(created.id, 'C2'), /not Faulted or Offline/);

    assert.equal(svc.deleteStation(created.id).deleted, true);
    console.log('OPS UNIT TESTS PASSED');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

run();
