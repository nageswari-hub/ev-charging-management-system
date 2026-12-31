'use strict';

const { createModuleStore } = require('../../core/store');
const { HttpError, makeId } = require('../../core/router');
const { buildSeedDrivers } = require('./seed');
const { validateDriverInput, validateSupportTicket, SUPPORT_STATUSES } = require('./schema');

function createDriversService({ moduleDir, eventBus }) {
  const store = createModuleStore(moduleDir, buildSeedDrivers);

  // Listen to frozen session.stopped event to track driver energy & CO2
  eventBus.subscribe('operations:session.stopped', (payload = {}) => {
    const kwh = Math.max(0, Number(payload.kwhDelivered) || 0);
    if (!payload.userId || !kwh) return;
    store.update((d) => {
      const driver = d.drivers.find((x) => payload.userId.includes(x.id));
      if (!driver) return;
      driver.totalSessions += 1;
      driver.totalKwh = Number((driver.totalKwh + kwh).toFixed(1));
    });
  });

  function getSummary() {
    const d = store.read();
    const totalWalletFloat = Number(d.drivers.reduce((s, x) => s + (Number(x.walletBalanceInr) || 0), 0).toFixed(2));
    const totalKwh = d.drivers.reduce((s, x) => s + (Number(x.totalKwh) || 0), 0);
    const avgCo2SavedKg = d.drivers.length ? Math.round((totalKwh * 0.62) / d.drivers.length) : 0;
    return {
      totalDrivers: d.drivers.length,
      activeRfidCards: d.drivers.filter((x) => x.rfidStatus === 'Active').length,
      blockedRfidCards: d.drivers.filter((x) => x.rfidStatus === 'Blocked').length,
      totalWalletFloat,
      openSupportTickets: d.supportTickets.filter((t) => t.status === 'Open' || t.status === 'Investigating').length,
      avgCo2SavedKg
    };
  }

  function listDrivers(query = {}) {
    let rows = store.read().drivers.slice();
    if (query.tier && query.tier !== 'All') rows = rows.filter((x) => x.tier === query.tier);
    if (query.rfidStatus && query.rfidStatus !== 'All') rows = rows.filter((x) => x.rfidStatus === query.rfidStatus);
    if (query.search) {
      const q = String(query.search).trim().toLowerCase();
      rows = rows.filter((x) =>
        x.id.toLowerCase().includes(q) ||
        x.name.toLowerCase().includes(q) ||
        x.email.toLowerCase().includes(q) ||
        x.rfidTag.toLowerCase().includes(q)
      );
    }
    return rows;
  }

  function createDriver(payload = {}) {
    const check = validateDriverInput(payload);
    if (!check.valid) throw new HttpError(400, check.errors.join('; '), check.errors);
    const driver = {
      id: makeId('DRV'),
      name: payload.name.trim(),
      email: payload.email.trim().toLowerCase(),
      phone: (payload.phone && String(payload.phone).trim()) || '+91-90000-00000',
      tier: payload.tier || 'Standard',
      rfidTag: `RFID-${Math.floor(1000 + Math.random() * 8999)}-${Math.random().toString(36).slice(2, 4).toUpperCase()}`,
      rfidStatus: 'Active',
      walletBalanceInr: Number(payload.walletBalanceInr ?? 500),
      totalSessions: 0,
      totalKwh: 0,
      favoriteStation: payload.favoriteStation || 'HITEC City Cyber Hub',
      joinedAt: new Date().toISOString()
    };
    store.update((d) => { d.drivers.unshift(driver); });
    return driver;
  }

  function topUpWallet(id, amountInr, note = 'Wallet reload') {
    const amt = Number(amountInr);
    if (!Number.isFinite(amt) || amt <= 0 || amt > 50000) {
      throw new HttpError(400, 'amountInr must be between 1 and 50000');
    }
    let updated;
    store.update((d) => {
      const drv = d.drivers.find((x) => x.id === id);
      if (!drv) throw new HttpError(404, `Driver ${id} not found`);
      drv.walletBalanceInr = Number((drv.walletBalanceInr + amt).toFixed(2));
      d.transactions.unshift({
        id: makeId('TXN'),
        driverId: drv.id,
        type: 'Top-Up',
        amountInr: amt,
        note: String(note).trim() || 'Wallet reload',
        createdAt: new Date().toISOString()
      });
      updated = { ...drv };
    });
    return updated;
  }

  function toggleRfid(id) {
    let updated;
    store.update((d) => {
      const drv = d.drivers.find((x) => x.id === id);
      if (!drv) throw new HttpError(404, `Driver ${id} not found`);
      drv.rfidStatus = drv.rfidStatus === 'Active' ? 'Blocked' : 'Active';
      updated = { ...drv };
    });
    return updated;
  }

  function createSupportTicket(payload = {}) {
    const check = validateSupportTicket(payload);
    if (!check.valid) throw new HttpError(400, check.errors.join('; '), check.errors);
    let ticket;
    store.update((d) => {
      const drv = d.drivers.find((x) => x.id === payload.driverId);
      if (!drv) throw new HttpError(404, `Driver ${payload.driverId} not found`);
      ticket = {
        id: makeId('SUP'),
        driverId: drv.id,
        driverName: drv.name,
        subject: payload.subject.trim(),
        category: payload.category || 'Billing',
        refundAmountInr: Number(payload.refundAmountInr ?? 0),
        status: 'Open',
        createdAt: new Date().toISOString()
      };
      d.supportTickets.unshift(ticket);
    });
    return ticket;
  }

  function updateSupportStatus(id, nextStatus) {
    if (!SUPPORT_STATUSES.includes(nextStatus)) {
      throw new HttpError(400, `status must be one of ${SUPPORT_STATUSES.join(', ')}`);
    }
    let updated;
    store.update((d) => {
      const t = d.supportTickets.find((x) => x.id === id);
      if (!t) throw new HttpError(404, `Support ticket ${id} not found`);
      if (t.status === 'Refunded' && nextStatus !== 'Refunded') {
        throw new HttpError(409, `Ticket ${id} is already Refunded`);
      }
      t.status = nextStatus;
      if (nextStatus === 'Refunded' && t.refundAmountInr > 0) {
        const drv = d.drivers.find((x) => x.id === t.driverId);
        if (drv) {
          drv.walletBalanceInr = Number((drv.walletBalanceInr + t.refundAmountInr).toFixed(2));
          d.transactions.unshift({
            id: makeId('TXN'),
            driverId: drv.id,
            type: 'Refund',
            amountInr: t.refundAmountInr,
            note: `Refund for ticket ${t.id}`,
            createdAt: new Date().toISOString()
          });
        }
      }
      updated = { ...t };
    });
    return updated;
  }

  return {
    store,
    getSummary,
    listDrivers,
    createDriver,
    topUpWallet,
    toggleRfid,
    listTransactions: () => store.read().transactions.slice(0, 30),
    listSupportTickets: () => store.read().supportTickets,
    createSupportTicket,
    updateSupportStatus
  };
}

module.exports = { createDriversService };
