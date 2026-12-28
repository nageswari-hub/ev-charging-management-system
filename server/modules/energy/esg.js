'use strict';

// Average kg CO2 saved per kWh delivered compared to an ICE vehicle.
const CO2_KG_PER_KWH = 0.62;

// Average kg CO2 absorbed per mature tree per year.
const CO2_KG_PER_TREE_YEAR = 21;

function toNonNegativeNumber(value) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : 0;
}

function calculateCo2OffsetKg(kwh) {
  return Math.round(toNonNegativeNumber(kwh) * CO2_KG_PER_KWH);
}

function calculateTreesEquivalent(co2SavedKg) {
  return Math.round(toNonNegativeNumber(co2SavedKg) / CO2_KG_PER_TREE_YEAR);
}

module.exports = {
  CO2_KG_PER_KWH,
  CO2_KG_PER_TREE_YEAR,
  calculateCo2OffsetKg,
  calculateTreesEquivalent
};
