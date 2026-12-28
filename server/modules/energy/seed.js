'use strict';

const { validateSiteEnergy, validateTouRule } = require('./schema');

function seedEnergy() {
  const sites = [
    { id: 'SITE-HYD', stationId: 'STN-HYD-01', name: 'HITEC City Cyber Hub', capacityKw: 260, currentLoadKw: 184, peakTodayKw: 224, reservePct: 10, dlbEnabled: true, solarKw: 42 },
    { id: 'SITE-BLR', stationId: 'STN-BLR-02', name: 'Indiranagar Metro Plaza', capacityKw: 220, currentLoadKw: 162, peakTodayKw: 198, reservePct: 12, dlbEnabled: true, solarKw: 28 },
    { id: 'SITE-VJA', stationId: 'STN-VJA-03', name: 'Benz Circle Highway Hub', capacityKw: 140, currentLoadKw: 68, peakTodayKw: 104, reservePct: 15, dlbEnabled: false, solarKw: 18 },
    { id: 'SITE-CHN', stationId: 'STN-CHN-04', name: 'OMR Tech Park Deck', capacityKw: 360, currentLoadKw: 145, peakTodayKw: 272, reservePct: 10, dlbEnabled: true, solarKw: 65 },
    { id: 'SITE-DEL', stationId: 'STN-DEL-06', name: 'Aerocity Express Hub', capacityKw: 320, currentLoadKw: 132, peakTodayKw: 256, reservePct: 10, dlbEnabled: true, solarKw: 54 }
  ].map((site) => ({
    id: site.id,
    stationId: site.stationId,
    name: site.name,
    dlbEnabled: site.dlbEnabled,
    ...validateSiteEnergy(site)
  }));

  const touRules = [
    { id: 'TOU-1', name: 'Overnight Solar+Grid Off-Peak', window: '00:00 - 06:00', tier: 'Off-Peak', maxCapPct: 100, rateNote: '₹9.5/kWh', active: true },
    { id: 'TOU-2', name: 'Morning Commute Mid-Peak', window: '06:00 - 17:00', tier: 'Mid-Peak', maxCapPct: 85, rateNote: '₹14.0/kWh', active: true },
    { id: 'TOU-3', name: 'Evening Demand Shaving', window: '17:00 - 22:00', tier: 'Peak', maxCapPct: 65, rateNote: '₹23.0/kWh', active: true },
    { id: 'TOU-4', name: 'Late Night Recovery', window: '22:00 - 00:00', tier: 'Off-Peak', maxCapPct: 90, rateNote: '₹10.5/kWh', active: false }
  ].map((rule) => ({
    id: rule.id,
    name: rule.name,
    active: rule.active,
    ...validateTouRule(rule)
  }));

  const loadCurve24h = [
    { label: '00h', load: 180, cap: 1300 },
    { label: '03h', load: 145, cap: 1300 },
    { label: '06h', load: 310, cap: 1300 },
    { label: '09h', load: 685, cap: 1300 },
    { label: '12h', load: 820, cap: 1300 },
    { label: '15h', load: 740, cap: 1300 },
    { label: '18h', load: 1054, cap: 1300 },
    { label: '21h', load: 691, cap: 1300 }
  ];

  const energyMix = {
    solarPct: 31,
    bessPct: 14,
    gridGreenPct: 22,
    gridStandardPct: 33
  };

  const siteEnergyMix = {
    'SITE-HYD': { solarPct: 34, bessPct: 15, gridGreenPct: 21, gridStandardPct: 30 },
    'SITE-BLR': { solarPct: 28, bessPct: 16, gridGreenPct: 24, gridStandardPct: 32 },
    'SITE-VJA': { solarPct: 25, bessPct: 10, gridGreenPct: 20, gridStandardPct: 45 },
    'SITE-CHN': { solarPct: 36, bessPct: 14, gridGreenPct: 22, gridStandardPct: 28 },
    'SITE-DEL': { solarPct: 32, bessPct: 15, gridGreenPct: 23, gridStandardPct: 30 }
  };

  return {
    sites,
    touRules,
    loadCurve24h,
    energyMix,
    siteEnergyMix,
    cumulativeKwh: 14820
  };
}

module.exports = { seedEnergy };
