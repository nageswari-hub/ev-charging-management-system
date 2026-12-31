'use strict';

const { createModuleStore } = require('../../core/store');
const { HttpError, requireString, requireNumber, makeId } = require('../../core/router');
const { seedEnergy } = require('./seed');

function createEnergyService({ moduleDir, eventBus }) {
  const store = createModuleStore(moduleDir, seedEnergy);

  const LOAD_ALERT_THRESHOLD = 0.9;

  function publishLoadLimitReached(site) {
    eventBus.publish('energy:load.limit_reached', {
      siteId: site.id,
      siteName: site.name,
      loadKw: Number(site.currentLoadKw) || 0,
      capacityKw: Number(site.capacityKw) || 0,
      occurredAt: new Date().toISOString()
    });
  }

  function handleSessionStarted(payload = {}) {
    if (!payload.stationId) return null;
    let alertSite = null;
    let updatedSite = null;
    store.update((d) => {
      const site = d.sites.find((s) => s.stationId === payload.stationId);
      if (!site) return;
      site.currentLoadKw = Math.min(site.capacityKw, Math.round(site.currentLoadKw + (Number(payload.powerKw) || 22)));
      site.peakTodayKw = Math.max(site.peakTodayKw, site.currentLoadKw);
      updatedSite = { ...site };
      if (site.currentLoadKw >= site.capacityKw * LOAD_ALERT_THRESHOLD) alertSite = { ...site };
    });
    if (alertSite) publishLoadLimitReached(alertSite);
    return updatedSite;
  }

  function handleSessionStopped(payload = {}) {
    store.update((d) => {
      const site = d.sites.find((s) => s.stationId === payload.stationId);
      if (site) site.currentLoadKw = Math.max(12, Math.round(site.currentLoadKw - 40));
      const kwh = Number(payload.kwhDelivered);
      d.cumulativeKwh = Number((d.cumulativeKwh + (Number.isFinite(kwh) && kwh > 0 ? kwh : 10)).toFixed(1));
    });
  }

  // Subscribe to frozen contract events
  eventBus.subscribe('operations:session.started', (payload) => handleSessionStarted(payload));
  eventBus.subscribe('operations:session.stopped', (payload) => handleSessionStopped(payload));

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
