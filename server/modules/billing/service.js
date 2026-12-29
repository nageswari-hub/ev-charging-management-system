'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { HttpError, requireString, requireNumber, makeId, toCsv } = require('../../core/router');
const { seedBilling } = require('./seed');
const { validateTariffPlan, validateCdr, validateInvoice } = require('./schema');

// Validate both schema records and older billing records without migrating them.
function validateStore(data) {
  const collections = ['tariffs', 'cdrs', 'invoices', 'revenueSeries'];
  if (!collections.every((key) => Array.isArray(data?.[key]))) {
    throw new Error('Invalid billing data collections');
  }
  data.tariffs.forEach(validateTariffPlan);
  data.cdrs.forEach((c) => validateCdr({
    energyKwh: c.kwh, taxAmount: c.tax, totalAmount: c.total, ...c
  }));
  data.invoices.forEach((i) => validateInvoice({ createdAt: i.issuedAt, ...i }));
  for (const point of data.revenueSeries) {
    requireString(point?.label, 'label');
    if (!Number.isFinite(point.amount)) throw new Error('Invalid revenue amount');
  }
  return data;
}

function createBillingStore() {
  const dataPath = path.join(__dirname, 'data.json');

  function read() {
    let contents;
    try {
      contents = fs.readFileSync(dataPath, 'utf8');
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
      const data = validateStore(seedBilling());
      fs.writeFileSync(dataPath, JSON.stringify(data, null, 2), { flag: 'wx' });
      return data;
    }
    return validateStore(JSON.parse(contents));
  }

  function write(data) {
    // Check the current file even for direct writes. Never replace unreadable data.
    read();
    const contents = JSON.stringify(validateStore(data), null, 2);
    const temp = `${dataPath}.${randomUUID()}.tmp`;
    try {
      fs.writeFileSync(temp, contents, { flag: 'wx' });
      fs.renameSync(temp, dataPath);
    } finally {
      fs.rmSync(temp, { force: true });
    }
  }

  function update(mutator) {
    const data = read();
    const result = mutator(data);
    write(data);
    return result;
  }

  read();
  return { dataPath, read, write, update };
}

function createBillingService({ eventBus }) {
  const store = createBillingStore();

  // Keep the existing API field names for records from the new seed.
  function readBilling() {
    const data = store.read();
    for (const c of data.cdrs) {
      c.kwh ??= c.energyKwh;
      c.tax ??= c.taxAmount;
      c.total ??= c.totalAmount;
    }
    for (const i of data.invoices) i.issuedAt ??= i.createdAt;
    return data;
  }

  function roundMoney(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

  function calculateAmount(tariff, kwh) {
    const safeKwh = Math.max(0, Number(kwh) || 0);
    const subtotal = roundMoney(safeKwh * (Number(tariff.ratePerKwh) || 0) + (Number(tariff.connectionFee) || 0));
    const tax = roundMoney(subtotal * ((Number(tariff.taxPct) || 0) / 100));
    const total = roundMoney(subtotal + tax);
    return { subtotal, tax, total };
  }

  function selectActiveTariff(tariffs, connectorType) {
    return tariffs.find((t) => t.active && t.connectorType === connectorType) ||
      tariffs.find((t) => t.active && t.connectorType === 'All') ||
      tariffs.find((t) => t.active) ||
      { id: 'TRF-DEFAULT', ratePerKwh: 15, connectionFee: 15, taxPct: 18 };
  }

  function createCdrFromSession(payload = {}) {
    if (!payload.sessionId) {
      throw new HttpError(400, 'sessionId is required to create a CDR from session.stopped');
    }
    const data = store.read();
    const existing = data.cdrs.find((c) => c.sessionId === payload.sessionId);
    if (existing) return existing;
    const matchedTariff = selectActiveTariff(data.tariffs, payload.connectorType);
    const rawKwh = Number(payload.kwhDelivered);
    const kwh = Number.isFinite(rawKwh) && rawKwh > 0 ? Number(rawKwh.toFixed(2)) : 12.5;
    const amounts = calculateAmount(matchedTariff, kwh);
    const cdr = {
      id: makeId('CDR'),
      sessionId: payload.sessionId || makeId('SES'),
      stationName: payload.stationName || payload.stationId || 'EV Hub',
      connectorType: payload.connectorType || 'CCS2',
      userId: payload.userId || 'DRV-GUEST',
      kwh,
      durationMin: Number(payload.durationMinutes) || 18,
      tariffId: matchedTariff.id,
      subtotal: amounts.subtotal,
      tax: amounts.tax,
      total: amounts.total,
      status: 'Pending',
      createdAt: payload.endedAt || new Date().toISOString()
    };
    store.update((d) => {
      d.cdrs.unshift(cdr);
    });
    return cdr;
  }

  function publishCdrCreated(cdr) {
    eventBus.publish('billing:cdr.created', {
      cdrId: cdr.id,
      sessionId: cdr.sessionId,
      total: Number(cdr.total) || 0,
      createdAt: cdr.createdAt
    });
  }

  function publishInvoicePaid(invoice) {
    eventBus.publish('billing:invoice.paid', {
      invoiceId: invoice.id,
      amount: Number(invoice.amount) || 0,
      paidAt: invoice.paidAt
    });
  }

  // Subscribe to frozen contract event (NO direct imports from operations!)
  eventBus.subscribe('operations:session.stopped', (payload) => {
    try {
      const existed = Boolean(payload?.sessionId && store.read().cdrs.some((c) => c.sessionId === payload.sessionId));
      const cdr = createCdrFromSession(payload);
      if (cdr && !existed) publishCdrCreated(cdr);
    } catch (err) {
      console.error('[Billing] Failed to process session.stopped', err.message);
    }
  });

  function getSummary() {
    const d = readBilling();
    const paidInvoices = d.invoices.filter((i) => i.status === 'Paid');
    const totalRevenue = paidInvoices.reduce((s, i) => s + i.amount, 0);
    const totalKwh = d.cdrs.reduce((s, c) => s + c.kwh, 0);
    const avgSession = d.cdrs.length ? d.cdrs.reduce((s, c) => s + c.total, 0) / d.cdrs.length : 0;
    return {
      totalRevenue: Number(totalRevenue.toFixed(2)),
      todayRevenue: Number((d.revenueSeries[d.revenueSeries.length - 1]?.amount || 0).toFixed(2)),
      totalKwhBilled: Number(totalKwh.toFixed(1)),
      paidInvoices: paidInvoices.length,
      pendingCdrs: d.cdrs.filter((c) => c.status === 'Pending').length,
      failedInvoices: d.invoices.filter((i) => i.status === 'Failed').length,
      avgSessionValue: Number(avgSession.toFixed(2))
    };
  }

  function createTariff(payload) {
    const name = requireString(payload.name, 'name', 2);
    const ratePerKwh = requireNumber(payload.ratePerKwh, 'ratePerKwh', 1);
    const tariff = {
      id: makeId('TRF'),
      name,
      connectorType: payload.connectorType || 'CCS2',
      ratePerKwh,
      connectionFee: requireNumber(payload.connectionFee ?? 0, 'connectionFee', 0),
      idleFeePerMin: requireNumber(payload.idleFeePerMin ?? 0, 'idleFeePerMin', 0),
      taxPct: requireNumber(payload.taxPct ?? 18, 'taxPct', 0),
      active: true
    };
    store.update((d) => { d.tariffs.unshift(tariff); });
    return tariff;
  }

  function toggleTariff(id) {
    let updated;
    store.update((d) => {
      const t = d.tariffs.find((x) => x.id === id);
      if (!t) throw new HttpError(404, `Tariff ${id} not found`);
      t.active = !t.active;
      updated = { ...t };
    });
    return updated;
  }

  function generateInvoice(cdrId) {
    let invoice;
    store.update((d) => {
      const cdr = d.cdrs.find((c) => c.id === cdrId);
      if (!cdr) throw new HttpError(404, `CDR ${cdrId} not found`);
      const existing = d.invoices.find((i) => i.cdrId === cdrId);
      if (existing) throw new HttpError(409, `Invoice already exists (${existing.id})`);
      invoice = {
        id: makeId('INV'),
        cdrId: cdr.id,
        userId: cdr.userId ?? null,
        stationName: cdr.stationName ?? null,
        amount: cdr.total ?? cdr.totalAmount,
        method: 'UPI',
        status: 'Unpaid',
        issuedAt: new Date().toISOString(),
        paidAt: null
      };
      cdr.status = 'Invoiced';
      d.invoices.unshift(invoice);
    });
    return invoice;
  }

  function updateInvoiceStatus(id, nextStatus) {
    const allowed = ['Paid', 'Refunded', 'Failed'];
    if (!allowed.includes(nextStatus)) throw new HttpError(400, `Status must be one of ${allowed.join(', ')}`);
    let updated;
    store.update((d) => {
      const inv = d.invoices.find((x) => x.id === id);
      if (!inv) throw new HttpError(404, `Invoice ${id} not found`);
      inv.status = nextStatus;
      if (nextStatus === 'Paid') inv.paidAt = new Date().toISOString();
      updated = { ...inv };
    });
    if (nextStatus === 'Paid') {
      publishInvoicePaid(updated);
    }
    return updated;
  }

  function exportInvoicesCsv() {
    return toCsv(readBilling().invoices, [
      { key: 'id', label: 'Invoice ID' },
      { key: 'cdrId', label: 'CDR ID' },
      { key: 'userId', label: 'Driver' },
      { key: 'stationName', label: 'Station' },
      { key: 'amount', label: 'Amount (INR)' },
      { key: 'method', label: 'Method' },
      { key: 'status', label: 'Status' },
      { key: 'issuedAt', label: 'Issued At' }
    ]);
  }

  return {
    store,
    getSummary,
    getRevenueSeries: () => store.read().revenueSeries,
    listTariffs: () => store.read().tariffs,
    createTariff,
    toggleTariff,
    listCdrs: (query = {}) => {
      let rows = readBilling().cdrs;
      if (query.status && query.status !== 'All') rows = rows.filter((r) => r.status === query.status);
      if (query.search) {
        const q = query.search.toLowerCase();
        rows = rows.filter((r) => r.id.toLowerCase().includes(q) || r.stationName?.toLowerCase().includes(q) || r.userId?.toLowerCase().includes(q));
      }
      return rows;
    },
    listInvoices: () => readBilling().invoices,
    generateInvoice,
    updateInvoiceStatus,
    exportInvoicesCsv
  };
}

module.exports = { createBillingService };
