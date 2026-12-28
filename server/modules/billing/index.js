'use strict';

const { createBillingService } = require('./service');
const { validateTariffPlan, CDR_STATUSES } = require('./schema');
const { makeId } = require('../../core/router');

function register({ router, eventBus, moduleDir }) {
  const svc = createBillingService({ moduleDir, eventBus });

  router.get('/summary', async () => ({
    __status: 200,
    __body: svc.getSummary()
  }));
  router.get('/revenue-series', async () => {
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const totals = new Map();
    for (const { label, amount } of svc.getRevenueSeries()) {
      const key = label.trim().slice(0, 3).toLowerCase();
      totals.set(key, (totals.get(key) ?? 0) + Math.round(amount * 100));
    }
    return days.map((day) => ({
      day,
      revenue: (totals.get(day.slice(0, 3).toLowerCase()) ?? 0) / 100
    }));
  });
  router.get('/tariffs', async () => ({ tariffs: svc.listTariffs() }));
  router.post('/tariffs', async ({ body }) => {
    const tariff = validateTariffPlan({
      connectorType: 'CCS2',
      connectionFee: 0,
      idleFeePerMin: 0,
      taxPct: 18,
      active: true,
      ...body,
      id: makeId('TRF')
    });
    svc.store.update((data) => { data.tariffs.unshift(tariff); });
    return { __status: 201, __body: { tariff } };
  });
  router.patch('/tariffs/:id/toggle', async ({ params }) => ({ tariff: svc.toggleTariff(params.id) }));

  router.get('/cdrs', async ({ query = {} }) => {
    const filter = query.status?.trim().toLowerCase();
    const status = ['All', ...CDR_STATUSES].find((value) => value.toLowerCase() === filter) ?? filter;
    return { cdrs: svc.listCdrs({ status, search: query.search?.trim() }) };
  });
  router.post('/cdrs/:id/invoice', async ({ params }) => {
    const invoice = svc.generateInvoice(params.id);
    return { __status: 201, __body: { invoice } };
  });

  router.get('/invoices', async () => ({ invoices: svc.listInvoices() }));
  router.patch('/invoices/:id/status', async ({ params, body }) => ({ invoice: svc.updateInvoiceStatus(params.id, body.status) }));
  router.get('/invoices/export.csv', async ({ res }) => {
    const csv = svc.exportInvoicesCsv();
    res.writeHead(200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="ev-invoices.csv"'
    });
    res.end(csv);
  });

  return {
    title: 'Billing, Finance & Tariffs',
    owner: 'Member 2',
    accent: '#3b82f6'
  };
}

module.exports = { register };
