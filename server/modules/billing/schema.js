'use strict';

const { HttpError, requireString } = require('../../core/router');

function requireRate(value, field) {
  if (!Number.isFinite(value) || value < 0) {
    throw new HttpError(400, `${field} must be a non-negative number`);
  }
  return value;
}

function validateTariffPlan(plan) {
  if (typeof plan?.active !== 'boolean') {
    throw new HttpError(400, 'active must be a boolean');
  }
  return {
    id: requireString(plan.id, 'id'),
    name: requireString(plan.name, 'name'),
    connectorType: requireString(plan.connectorType, 'connectorType'),
    ratePerKwh: requireRate(plan.ratePerKwh, 'ratePerKwh'),
    connectionFee: requireRate(plan.connectionFee, 'connectionFee'),
    idleFeePerMin: requireRate(plan.idleFeePerMin, 'idleFeePerMin'),
    taxPct: requireRate(plan.taxPct, 'taxPct'),
    active: plan.active
  };
}

const CDR_STATUSES = Object.freeze(['Pending', 'Invoiced']);
const INVOICE_STATUSES = Object.freeze(['Unpaid', 'Paid', 'Refunded', 'Failed']);

function requireStatus(value, allowed) {
  if (!allowed.includes(value)) {
    throw new HttpError(400, `status must be one of ${allowed.join(', ')}`);
  }
  return value;
}

function validateCdr(cdr) {
  return {
    id: requireString(cdr?.id, 'id'),
    sessionId: requireString(cdr.sessionId, 'sessionId'),
    tariffId: requireString(cdr.tariffId, 'tariffId'),
    energyKwh: requireRate(cdr.energyKwh, 'energyKwh'),
    subtotal: requireRate(cdr.subtotal, 'subtotal'),
    taxAmount: requireRate(cdr.taxAmount, 'taxAmount'),
    totalAmount: requireRate(cdr.totalAmount, 'totalAmount'),
    status: requireStatus(cdr.status, CDR_STATUSES)
  };
}

function validateInvoice(invoice) {
  const createdAt = requireString(invoice?.createdAt, 'createdAt');
  if (Number.isNaN(Date.parse(createdAt))) {
    throw new HttpError(400, 'createdAt must be a valid date');
  }
  return {
    id: requireString(invoice.id, 'id'),
    cdrId: requireString(invoice.cdrId, 'cdrId'),
    amount: requireRate(invoice.amount, 'amount'),
    status: requireStatus(invoice.status, INVOICE_STATUSES),
    createdAt
  };
}

module.exports = { validateTariffPlan, validateCdr, validateInvoice, CDR_STATUSES, INVOICE_STATUSES };
