'use strict';

const { createModuleStore } = require('../../core/store');
const { HttpError, requireString, requireNumber, makeId } = require('../../core/router');

function seedEnergy() {
  return {
    sites: [
      { id: 'SITE-HYD', stationId: 'STN-HYD-01', name: 'HITEC City Cyber Hub', capacityKw: 260, currentLoadKw: 184, peakTodayKw: 224, reservePct: 10, dlbEnabled: true, solarKw: 42 },
      { id: 'SITE-BLR', stationId: 'STN-BLR-02', name: 'Indiranagar Metro Plaza', capacityKw: 220, currentLoadKw: 162, peakTodayKw: 198, reservePct: 12, dlbEnabled: true, solarKw: 28 },
      { id: 'SITE-VJA', stationId: 'STN-VJA-03', name: 'Benz Circle Highway Hub', capacityKw: 140, currentLoadKw: 68, peakTodayKw: 104, reservePct: 15, dlbEnabled: false, solarKw: 18 },
      { id: 'SITE-CHN', stationId: 'STN-CHN-04', name: 'OMR Tech Park Deck', capacityKw: 360, currentLoadKw: 145, peakTodayKw: 272, reservePct: 10, dlbEnabled: true, solarKw: 65 },
      { id: 'SITE-DEL', stationId: 'STN-DEL-06', name: 'Aerocity Express Hub', capacityKw: 320, currentLoadKw: 132, peakTodayKw: 256, reservePct: 10, dlbEnabled: true, solarKw: 54 }
    ],
    touRules: [
      { id: 'TOU-1', name: 'Overnight Solar+Grid Off-Peak', window: '00:00 - 06:00', tier: 'Off-Peak', maxCapPct: 100, rateNote: '₹9.5/kWh', active: true },
      { id: 'TOU-2', name: 'Morning Commute Mid-Peak', window: '06:00 - 17:00', tier: 'Mid-Peak', maxCapPct: 85, rateNote: '₹14.0/kWh', active: true },
      { id: 'TOU-3', name: 'Evening Demand Shaving', window: '17:00 - 22:00', tier: 'Peak', maxCapPct: 65, rateNote: '₹23.0/kWh', active: true },
      { id: 'TOU-4', name: 'Late Night Recovery', window: '22:00 - 00:00', tier: 'Off-Peak', maxCapPct: 90, rateNote: '₹10.5/kWh', active: false }
    ],
    loadCurve24h: [
      { label: '00h', load: 180, cap: 1300 },
      { label: '03h', load: 145, cap: 1300 },
      { label: '06h', load: 310, cap: 1300 },
      { label: '09h', load: 685, cap: 1300 },
      { label: '12h', load: 820, cap: 1300 },
      { label: '15h', load: 740, cap: 1300 },
      { label: '18h', load: 1054, cap: 1300 },
      { label: '21h', load: 691, cap: 1300 }
    ],
    energyMix: {
      solarPct: 31,
      bessPct: 14,
      gridGreenPct: 22,
      gridStandardPct: 33
    },
    cumulativeKwh: 14820
  };
}

function createEnergyService({ moduleDir, eventBus }) {
  const store = createModuleStore(moduleDir, seedEnergy);

  // Subscribe to frozen contract events
  eventBus.subscribe('operations:session.started', (payload) => {
    let alertSite = null;
    store.update((d) => {
      const site = d.sites.find((s) => s.stationId === payload.stationId);
      if (!site) return;
      site.currentLoadKw = Math.min(site.capacityKw, Math.round(site.currentLoadKw + (Number(payload.powerKw) || 22)));
      site.peakTodayKw = Math.max(site.peakTodayKw, site.currentLoadKw);
      if (site.currentLoadKw >= site.capacityKw * 0.9) alertSite = { ...site };
    });
    if (alertSite) {
      eventBus.publish('energy:load.limit_reached', {
        siteId: alertSite.id,
        siteName: alertSite.name,
        loadKw: alertSite.currentLoadKw,
        capacityKw: alertSite.capacityKw,
        occurredAt: new Date().toISOString()
      });
    }
  });

  eventBus.subscribe('operations:session.stopped', (payload) => {
    store.update((d) => {
      const site = d.sites.find((s) => s.stationId === payload.stationId);
      if (site) site.currentLoadKw = Math.max(12, Math.round(site.currentLoadKw - 40));
      d.cumulativeKwh = Number((d.cumulativeKwh + (Number(payload.kwhDelivered) || 10)).toFixed(1));
    });
  });

  function getSummary() {
    const d = store.read();
    const totalCapacityKw = d.sites.reduce((s, x) => s + x.capacityKw, 0);
    const currentLoadKw = d.sites.reduce((s, x) => s + x.currentLoadKw, 0);
    const peakDemandKw = d.sites.reduce((s, x) => Math.max(s, x.peakTodayKw), 0);
    const headroomPct = totalCapacityKw ? Math.round(((totalCapacityKw - currentLoadKw) / totalCapacityKw) * 100) : 0;
    const renewableSharePct = d.energyMix.solarPct + d.energyMix.bessPct + d.energyMix.gridGreenPct;
    // Avg ~0.62 kg CO2 saved per kWh vs ICE vehicle
    const co2SavedKg = Math.round(d.cumulativeKwh * 0.62);
    return {
      totalCapacityKw,
      currentLoadKw,
      headroomPct,
      peakDemandKw,
      renewableSharePct,
      co2SavedKg,
      treesEquivalent: Math.round(co2SavedKg / 21),
      dlbSitesCount: d.sites.filter((s) => s.dlbEnabled).length,
      totalSites: d.sites.length
    };
  }

  function updateSite(id, payload) {
    let updated;
    store.update((d) => {
      const site = d.sites.find((s) => s.id === id);
      if (!site) throw new HttpError(404, `Site ${id} not found`);
      if (payload.capacityKw !== undefined) site.capacityKw = requireNumber(payload.capacityKw, 'capacityKw', 20);
      if (payload.reservePct !== undefined) site.reservePct = Math.min(40, requireNumber(payload.reservePct, 'reservePct', 0));
      if (payload.dlbEnabled !== undefined) site.dlbEnabled = Boolean(payload.dlbEnabled);
      updated = { ...site };
    });
    return updated;
  }

  function createTouRule(payload) {
    const name = requireString(payload.name, 'name', 2);
    const windowStr = requireString(payload.window, 'window', 3);
    const rule = {
      id: makeId('TOU'),
      name,
      window: windowStr,
      tier: payload.tier || 'Mid-Peak',
      maxCapPct: Math.min(100, requireNumber(payload.maxCapPct ?? 80, 'maxCapPct', 10)),
      rateNote: payload.rateNote || '₹14.0/kWh',
      active: true
    };
    store.update((d) => { d.touRules.unshift(rule); });
    return rule;
  }

  function toggleTouRule(id) {
    let updated;
    store.update((d) => {
      const r = d.touRules.find((x) => x.id === id);
      if (!r) throw new HttpError(404, `TOU rule ${id} not found`);
      r.active = !r.active;
      updated = { ...r };
    });
    return updated;
  }

  return {
    store,
    getSummary,
    listSites: () => store.read().sites,
    updateSite,
    listTouRules: () => store.read().touRules,
    createTouRule,
    toggleTouRule,
    getLoadCurve: () => store.read().loadCurve24h,
    getEnergyMix: () => store.read().energyMix
  };
}

module.exports = { createEnergyService };
