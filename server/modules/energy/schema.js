'use strict';

const { HttpError, requireNumber, requireString } = require('../../core/router');

const SITE_ENERGY_SCHEMA = Object.freeze({
  capacityKw: { type: 'number', min: 20 },
  currentLoadKw: { type: 'number', min: 0 },
  peakTodayKw: { type: 'number', min: 0 },
  reservePct: { type: 'number', min: 0, max: 40 },
  solarKw: { type: 'number', min: 0 }
});

function validateSiteEnergy(site = {}) {
  return {
    capacityKw: requireNumber(site.capacityKw, 'capacityKw', SITE_ENERGY_SCHEMA.capacityKw.min),
    currentLoadKw: requireNumber(site.currentLoadKw, 'currentLoadKw', SITE_ENERGY_SCHEMA.currentLoadKw.min),
    peakTodayKw: requireNumber(site.peakTodayKw, 'peakTodayKw', SITE_ENERGY_SCHEMA.peakTodayKw.min),
    reservePct: Math.min(
      SITE_ENERGY_SCHEMA.reservePct.max,
      requireNumber(site.reservePct, 'reservePct', SITE_ENERGY_SCHEMA.reservePct.min)
    ),
    solarKw: requireNumber(site.solarKw, 'solarKw', SITE_ENERGY_SCHEMA.solarKw.min)
  };
}

const TOU_TIERS = Object.freeze(['Off-Peak', 'Mid-Peak', 'Peak']);

const TOU_RULE_SCHEMA = Object.freeze({
  window: { type: 'string', minLength: 3 },
  tier: { type: 'string', enum: TOU_TIERS },
  maxCapPct: { type: 'number', min: 10, max: 100 },
  rateNote: { type: 'string', minLength: 1 }
});

function validateTouRule(rule = {}) {
  const tier = rule.tier ?? 'Mid-Peak';
  if (!TOU_TIERS.includes(tier)) {
    throw new HttpError(400, `tier must be one of ${TOU_TIERS.join(', ')}`);
  }
  return {
    window: requireString(rule.window, 'window', TOU_RULE_SCHEMA.window.minLength),
    tier,
    maxCapPct: Math.min(
      TOU_RULE_SCHEMA.maxCapPct.max,
      requireNumber(rule.maxCapPct ?? 80, 'maxCapPct', TOU_RULE_SCHEMA.maxCapPct.min)
    ),
    rateNote: requireString(rule.rateNote ?? '₹14.0/kWh', 'rateNote', TOU_RULE_SCHEMA.rateNote.minLength)
  };
}

module.exports = {
  SITE_ENERGY_SCHEMA,
  validateSiteEnergy,
  TOU_TIERS,
  TOU_RULE_SCHEMA,
  validateTouRule
};
