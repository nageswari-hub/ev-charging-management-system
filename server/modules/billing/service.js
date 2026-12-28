'use strict';

const { createModuleStore } = require('../../core/store');
const { HttpError, requireString, requireNumber, makeId, toCsv } = require('../../core/router');

function seedBilling() {
  const now = Date.now();
  const isoDay = (daysAgo) => new Date(now - daysAgo * 86400000).toISOString();
  return {
    tariffs: [
      { id: 'TRF-DC-FAST', name: 'DC Fast Standard', connectorType: 'CCS2', ratePerKwh: 18.5, connectionFee: 20, idleFeePerMin: 2.5, taxPct: 18, active: true },
      { id: 'TRF-AC-SLOW', name: 'AC Workplace', connectorType: 'Type 2', ratePerKwh: 11.0, connectionFee: 10, idleFeePerMin: 1.0, taxPct: 18, active: true },
      { id: 'TRF-PEAK', name: 'Peak Highway Express', connectorType: 'CCS2', ratePerKwh: 23.0, connectionFee: 30, idleFeePerMin: 4.0, taxPct: 18, active: true },
      { id: 'TRF-NIGHT', name: 'Off-Peak Overnight', connectorType: 'All', ratePerKwh: 9.5, connectionFee: 0, idleFeePerMin: 0.5, taxPct: 18, active: false }
    ],
    cdrs: [
      { id: 'CDR-801', sessionId: 'SES-0991', stationName: 'HITEC City Cyber Hub', connectorType: 'CCS2', userId: 'DRV-305 (Kiran P.)', kwh: 38.4, durationMin: 34, tariffId: 'TRF-DC-FAST', subtotal: 730.4, tax: 131.47, total: 861.87, status: 'Invoiced', createdAt: isoDay(0) },
      { id: 'CDR-802', sessionId: 'SES-0992', stationName: 'Indiranagar Metro Plaza', connectorType: 'CCS2', userId: 'DRV-122 (Meera S.)', kwh: 42.1, durationMin: 38, tariffId: 'TRF-PEAK', subtotal: 998.3, tax: 179.69, total: 1177.99, status: 'Invoiced', createdAt: isoDay(1) },
      { id: 'CDR-803', sessionId: 'SES-0993', stationName: 'Benz Circle Highway Hub', connectorType: 'Type 2', userId: 'DRV-884 (Rohan D.)', kwh: 16.8, durationMin: 56, tariffId: 'TRF-AC-SLOW', subtotal: 194.8, tax: 35.06, total: 229.86, status: 'Pending', createdAt: isoDay(1) },
      { id: 'CDR-804', sessionId: 'SES-0994', stationName: 'OMR Tech Park Deck', connectorType: 'CCS2', userId: 'DRV-619 (Divya N.)', kwh: 51.0, durationMin: 42, tariffId: 'TRF-DC-FAST', subtotal: 963.5, tax: 173.43, total: 1136.93, status: 'Invoiced', createdAt: isoDay(2) },
      { id: 'CDR-805', sessionId: 'SES-0995', stationName: 'Aerocity Express Hub', connectorType: 'CCS2', userId: 'DRV-512 (Arjun V.)', kwh: 29.5, durationMin: 26, tariffId: 'TRF-DC-FAST', subtotal: 565.75, tax: 101.84, total: 667.59, status: 'Pending', createdAt: isoDay(3) }
    ],
    invoices: [
      { id: 'INV-5001', cdrId: 'CDR-801', userId: 'DRV-305 (Kiran P.)', stationName: 'HITEC City Cyber Hub', amount: 861.87, method: 'UPI', status: 'Paid', issuedAt: isoDay(0), paidAt: isoDay(0) },
      { id: 'INV-5002', cdrId: 'CDR-802', userId: 'DRV-122 (Meera S.)', stationName: 'Indiranagar Metro Plaza', amount: 1177.99, method: 'Card', status: 'Paid', issuedAt: isoDay(1), paidAt: isoDay(1) },
      { id: 'INV-5003', cdrId: 'CDR-804', userId: 'DRV-619 (Divya N.)', stationName: 'OMR Tech Park Deck', amount: 1136.93, method: 'Wallet', status: 'Failed', issuedAt: isoDay(2), paidAt: null }
    ],
    revenueSeries: [
      { label: 'Mon', amount: 4820 },
      { label: 'Tue', amount: 5640 },
      { label: 'Wed', amount: 6180 },
      { label: 'Thu', amount: 5910 },
      { label: 'Fri', amount: 7450 },
      { label: 'Sat', amount: 8320 },
      { label: 'Sun', amount: 6890 }
    ]
  };
}

function createBillingService({ moduleDir, eventBus }) {
  const store = createModuleStore(moduleDir, seedBilling);

  function calculateAmount(tariff, kwh) {
    const subtotal = Number((kwh * tariff.ratePerKwh + (tariff.connectionFee || 0)).toFixed(2));
    const tax = Number((subtotal * ((tariff.taxPct || 0) / 100)).toFixed(2));
    const total = Number((subtotal + tax).toFixed(2));
    return { subtotal, tax, total };
  }

  function createCdrFromSession(payload) {
    const data = store.read();
    const matchedTariff = data.tariffs.find((t) => t.active && t.connectorType === payload.connectorType) ||
      data.tariffs.find((t) => t.active) ||
      { id: 'TRF-DEFAULT', ratePerKwh: 15, connectionFee: 15, taxPct: 18 };
    const kwh = Number(payload.kwhDelivered) || 12.5;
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

  // Subscribe to frozen contract event (NO direct imports from operations!)
  eventBus.subscribe('operations:session.stopped', (payload) => {
    try {
      const cdr = createCdrFromSession(payload);
      eventBus.publish('billing:cdr.created', { cdrId: cdr.id, sessionId: cdr.sessionId, total: cdr.total });
    } catch (err) {
      console.error('[Billing] Failed to process session.stopped', err.message);
    }
  });

  function getSummary() {
    const d = store.read();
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
        userId: cdr.userId,
        stationName: cdr.stationName,
        amount: cdr.total,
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
      eventBus.publish('billing:invoice.paid', { invoiceId: updated.id, amount: updated.amount, paidAt: updated.paidAt });
    }
    return updated;
  }

  function exportInvoicesCsv() {
    return toCsv(store.read().invoices, [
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
      let rows = store.read().cdrs.slice();
      if (query.status && query.status !== 'All') rows = rows.filter((r) => r.status === query.status);
      if (query.search) {
        const q = query.search.toLowerCase();
        rows = rows.filter((r) => r.id.toLowerCase().includes(q) || r.stationName.toLowerCase().includes(q) || r.userId.toLowerCase().includes(q));
      }
      return rows;
    },
    listInvoices: () => store.read().invoices,
    generateInvoice,
    updateInvoiceStatus,
    exportInvoicesCsv
  };
}

module.exports = { createBillingService };
