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

    // 7. Cross-module EventBus integration tests (zero direct imports)
    const emitted = [];
    eventBus.subscribe('maintenance:ticket.created', (p) => emitted.push({ event: 'maintenance:ticket.created', payload: p }));
    eventBus.subscribe('maintenance:ticket.resolved', (p) => emitted.push({ event: 'maintenance:ticket.resolved', payload: p }));

    const beforeCount = svc.listTickets().length;
    eventBus.publish('operations:connector.faulted', {
      stationId: 'STN-EVT-99',
      stationName: 'EventBus Test Hub',
      connectorId: 'C2',
      errorCode: 'GroundFailure',
      severity: 'Critical',
      message: 'Simulated EventBus ground fault',
      occurredAt: new Date().toISOString()
    });
    const afterTickets = svc.listTickets();
    assert.equal(afterTickets.length, beforeCount + 1, 'Expected auto-created ticket from fault event');
    const autoTicket = afterTickets.find((t) => t.stationId === 'STN-EVT-99');
    assert.ok(autoTicket);
    assert.equal(autoTicket.status, 'Open');

    // Invalid fault payload missing connectorId should be ignored cleanly
    eventBus.publish('operations:connector.faulted', { stationId: 'STN-BAD' });
    assert.equal(svc.listTickets().length, beforeCount + 1);

    // Recovery event appends recovery note to open ticket
    eventBus.publish('operations:connector.recovered', {
      stationId: 'STN-EVT-99',
      connectorId: 'C2',
      recoveredAt: new Date().toISOString()
    });
    const updatedAuto = svc.listTickets().find((t) => t.id === autoTicket.id);
    assert.ok(updatedAuto.notes.some((n) => n.includes('recovered')));

    // Resolving emits frozen maintenance:ticket.resolved contract payload
    svc.updateTicket(autoTicket.id, { status: 'Resolved', note: 'Verified via test' });
    const resolvedEvt = emitted.find((e) => e.event === 'maintenance:ticket.resolved' && e.payload.ticketId === autoTicket.id);
    assert.ok(resolvedEvt);
    assert.equal(resolvedEvt.payload.stationId, 'STN-EVT-99');
    assert.ok(resolvedEvt.payload.resolvedAt);

    console.log('MNT EVENT INTEGRATION TESTS PASSED');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

run();
