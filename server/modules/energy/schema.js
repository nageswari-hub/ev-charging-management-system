'use strict';

const { requireNumber } = require('../../core/router');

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

module.exports = {
  SITE_ENERGY_SCHEMA,
  validateSiteEnergy
};
