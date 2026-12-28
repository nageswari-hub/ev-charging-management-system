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

module.exports = { validateTariffPlan };
