'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { CsmsEventBus } = require('../server/core/eventBus');
const { createDriversService } = require('../server/modules/drivers/service');

function run() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'drv-test-'));
  const eventBus = new CsmsEventBus();

  try {
    const svc = createDriversService({ moduleDir: tmpDir, eventBus });
    const summary = svc.getSummary();
    assert.equal(summary.totalDrivers, 5);

    const drv = svc.createDriver({
      name: 'Pooja Iyer',
      email: 'pooja@example.com',
      tier: 'Plus',
      walletBalanceInr: 400
    });
    assert.ok(drv.id.startsWith('DRV-'));
    assert.equal(drv.rfidStatus, 'Active');

    const topped = svc.topUpWallet(drv.id, 600, 'Test reload');
    assert.equal(topped.walletBalanceInr, 1000);

    const blocked = svc.toggleRfid(drv.id);
    assert.equal(blocked.rfidStatus, 'Blocked');

    const tkt = svc.createSupportTicket({
      driverId: drv.id,
      subject: 'Failed start refund',
      category: 'Billing',
      refundAmountInr: 150
    });
    const refunded = svc.updateSupportStatus(tkt.id, 'Refunded');
    assert.equal(refunded.status, 'Refunded');

    const afterDrv = svc.listDrivers().find((x) => x.id === drv.id);
    assert.equal(afterDrv.walletBalanceInr, 1150, 'Refund should credit driver wallet');
    assert.throws(() => svc.updateSupportStatus(tkt.id, 'Open'), /already Refunded/);

    console.log('DRIVERS + RFID + SUPPORT TESTS PASSED');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

run();
