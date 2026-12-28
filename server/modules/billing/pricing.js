'use strict';

const { HttpError } = require('../../core/router');
const { validateTariffPlan } = require('./schema');

function roundMoney(amount) {
  const cents = amount * 100;
  const rounded = Math.round(cents + Number.EPSILON * cents);
  if (!Number.isSafeInteger(rounded)) {
    throw new HttpError(400, 'Amount exceeds supported precision');
  }
  return rounded / 100;
}

function calculatePricing(tariff, energyKwh, idleMinutes = 0) {
  const plan = validateTariffPlan(tariff);
  for (const [field, value] of Object.entries({ energyKwh, idleMinutes })) {
    if (!Number.isFinite(value) || value < 0) {
      throw new HttpError(400, `${field} must be a non-negative number`);
    }
  }

  // Round each line item before summing so the displayed charges reconcile.
  const energyCost = roundMoney(energyKwh * plan.ratePerKwh);
  const connectionFee = roundMoney(plan.connectionFee);
  const idleCost = roundMoney(idleMinutes * plan.idleFeePerMin);
  const subtotal = roundMoney(energyCost + connectionFee + idleCost);
  const gst = roundMoney(subtotal * plan.taxPct / 100);
  const grandTotal = roundMoney(subtotal + gst);

  return { energyCost, connectionFee, idleCost, subtotal, gst, grandTotal };
}

module.exports = { calculatePricing };
