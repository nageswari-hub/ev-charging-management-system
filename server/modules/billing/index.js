'use strict';

const { createBillingService } = require('./service');
const { validateTariffPlan, CDR_STATUSES } = require('./schema');
const { HttpError, makeId } = require('../../core/router');

const invoiceTransitions = {
  Unpaid: ['Paid', 'Failed'],
  Failed: ['Paid'],
  Paid: ['Refunded'],
  Refunded: []
};

function csvField(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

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
  router.patch('/invoices/:id/status', async ({ params, body }) => {
    const status = body?.status;
    if (!['Paid', 'Refunded', 'Failed'].includes(status)) {
      throw new HttpError(400, 'Status must be Paid, Refunded or Failed');
    }
    const invoice = svc.listInvoices().find((item) => item.id === params.id);
    if (!invoice) throw new HttpError(404, 'Invoice not found');
    if (!invoiceTransitions[invoice.status].includes(status)) {
      throw new HttpError(409, `Cannot change invoice from ${invoice.status} to ${status}`);
    }
    return { invoice: svc.updateInvoiceStatus(params.id, status) };
  });

  async function exportInvoices({ res }) {
    const rows = ['Invoice ID,CDR ID,Driver,Station,Amount (INR),Method,Status,Issued At'];
    for (const invoice of svc.listInvoices()) {
      rows.push([
        invoice.id, invoice.cdrId, invoice.userId, invoice.stationName,
        invoice.amount, invoice.method, invoice.status, invoice.issuedAt
      ].map(csvField).join(','));
    }
    res.writeHead(200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="ev-invoices.csv"'
    });
    res.end(rows.join('\r\n'));
  }
  router.get('/invoices/export', exportInvoices);
  router.get('/invoices/export.csv', exportInvoices);

  return {
    title: 'Billing, Finance & Tariffs',
    owner: 'Finance & Billing',
    accent: '#3b82f6'
  };
}

module.exports = { register };
