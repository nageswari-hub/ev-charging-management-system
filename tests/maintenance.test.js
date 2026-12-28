'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { CsmsEventBus } = require('../server/core/eventBus');
const { createMaintenanceService } = require('../server/modules/maintenance/service');

function run() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mnt-test-'));
  const eventBus = new CsmsEventBus();

  try {
    const svc = createMaintenanceService({ moduleDir: tmpDir, eventBus });

    // 1. Seed & summary KPIs
    const initial = svc.getSummary();
    assert.ok(initial.openTickets >= 1);
    assert.equal(typeof initial.mttrHours, 'number');
    assert.ok(initial.firmwareCompliancePct >= 0 && initial.firmwareCompliancePct <= 100);

    // 2. Create ticket + invalid status guard
    const created = svc.createTicket({
      stationId: 'STN-TEST-01',
      connectorId: 'C1',
      title: 'Overcurrent breaker trip',
      errorCode: 'OverCurrent',
      severity: 'Critical',
      note: 'Initial triage note'
    });
    assert.ok(created.id.startsWith('TKT-'));
    assert.equal(created.status, 'Open');

    // 3. Assign technician & transition to In Progress
    const assigned = svc.updateTicket(created.id, {
      assignee: 'Ravi K.',
      status: 'In Progress',
      note: 'Dispatched with multimeter'
    });
    assert.equal(assigned.assignee, 'Ravi K.');
    assert.equal(assigned.status, 'In Progress');
    assert.ok(assigned.notes.length >= 2);

    // 4. Resolve ticket & verify 409 guard against reopening
    const resolved = svc.updateTicket(created.id, {
      status: 'Resolved',
      note: 'Replaced contactor'
    });
    assert.equal(resolved.status, 'Resolved');
    assert.ok(resolved.resolvedAt);
    assert.throws(() => svc.updateTicket(created.id, { status: 'Open' }), /already Resolved/);
    assert.throws(() => svc.updateTicket(created.id, { status: 'InvalidState' }), /status must be one of/);

    // 5. SLA annotations & MTTR calculation
    const listed = svc.listTickets({ status: 'All', severity: 'All' });
    assert.ok(listed.every((t) => typeof t.ageHours === 'number' && typeof t.slaBreached === 'boolean'));
    const afterSummary = svc.getSummary();
    assert.ok(afterSummary.resolvedTickets >= initial.resolvedTickets + 1);

    // 6. Firmware rollout clamping & completion guard
    const rollouts = svc.listFirmware();
    const incomplete = rollouts.find((fw) => fw.status !== 'Completed');
    if (incomplete) {
      let current = incomplete;
      let guard = 0;
      while (current.status !== 'Completed' && guard < 10) {
        current = svc.advanceFirmware(current.id);
        assert.ok(current.updatedUnits <= current.totalUnits);
        guard += 1;
      }
      assert.equal(current.status, 'Completed');
      assert.equal(current.currentVersion, current.targetVersion);
      assert.throws(() => svc.advanceFirmware(current.id), /already Completed/);
    }

    console.log('MNT UNIT TESTS PASSED');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

run();
