'use strict';

const { createModuleStore } = require('../../core/store');
const { HttpError, makeId, toCsv } = require('../../core/router');
const { buildSeedFleet } = require('./seed');
const { validateVehicleInput, VEHICLE_STATUSES, PRIORITY_LEVELS } = require('./schema');
const { evaluateVehicleReadiness, buildDepotSchedulePlan } = require('./scheduler');

function createFleetService({ moduleDir, eventBus }) {
  const store = createModuleStore(moduleDir, buildSeedFleet);

  // React to frozen session.stopped event to attribute depot energy cost
  eventBus.subscribe('operations:session.stopped', (payload = {}) => {
    const kwh = Math.max(0, Number(payload.kwhDelivered) || 0);
    if (!kwh || !payload.stationId) return;
    store.update((d) => {
      const target = d.vehicles.find((v) => v.depotId === payload.stationId && v.status === 'Charging');
      if (!target) return;
      target.totalKwhUsed = Number((target.totalKwhUsed + kwh).toFixed(1));
      target.totalCostInr = Number((target.totalCostInr + kwh * 14).toFixed(2));
      const gainPct = Math.round((kwh / Math.max(1, target.batteryKwh)) * 100);
      target.currentSocPct = Math.min(100, target.currentSocPct + gainPct);
      if (target.currentSocPct >= target.targetSocPct) target.status = 'Ready';
    });
  });

  function listVehicles(query = {}) {
    let rows = store.read().vehicles.map((v) => evaluateVehicleReadiness(v));
    if (query.status && query.status !== 'All') {
      rows = rows.filter((v) => v.status === query.status);
    }
    if (query.priority && query.priority !== 'All') {
      rows = rows.filter((v) => v.priority === query.priority);
    }
    if (query.search) {
      const q = String(query.search).trim().toLowerCase();
      rows = rows.filter((v) =>
        v.id.toLowerCase().includes(q) ||
        v.name.toLowerCase().includes(q) ||
        v.plate.toLowerCase().includes(q) ||
        v.driverName.toLowerCase().includes(q) ||
        v.depotName.toLowerCase().includes(q)
      );
    }
    return rows;
  }

  function getSummary() {
    const vehicles = listVehicles();
    const avgSocPct = vehicles.length
      ? Math.round(vehicles.reduce((s, v) => s + v.currentSocPct, 0) / vehicles.length)
      : 0;
    const readyCount = vehicles.filter((v) => v.currentSocPct >= v.targetSocPct || v.status === 'Ready').length;
    const atRiskCount = vehicles.filter((v) => v.risk === 'At Risk').length;
    const chargingCount = vehicles.filter((v) => v.status === 'Charging').length;
    const totalKwhUsed = Number(vehicles.reduce((s, v) => s + (Number(v.totalKwhUsed) || 0), 0).toFixed(1));
    const totalCostInr = Number(vehicles.reduce((s, v) => s + (Number(v.totalCostInr) || 0), 0).toFixed(2));
    return {
      totalVehicles: vehicles.length,
      readyCount,
      chargingCount,
      atRiskCount,
      avgSocPct,
      readinessPct: vehicles.length ? Math.round((readyCount / vehicles.length) * 100) : 0,
      totalKwhUsed,
      totalCostInr
    };
  }

  function createVehicle(payload = {}) {
    const check = validateVehicleInput(payload);
    if (!check.valid) throw new HttpError(400, check.errors.join('; '), check.errors);
    const vehicle = {
      id: makeId('FLT'),
      name: payload.name.trim(),
      plate: payload.plate.trim().toUpperCase(),
      type: payload.type || 'Van',
      depotId: payload.depotId || 'STN-HYD-01',
      depotName: payload.depotName || payload.depotId || 'HITEC City Cyber Hub',
      driverName: (payload.driverName && String(payload.driverName).trim()) || 'Unassigned',
      batteryKwh: Number(payload.batteryKwh) || 75,
      currentSocPct: Number(payload.currentSocPct ?? 45),
      targetSocPct: Number(payload.targetSocPct ?? 90),
      status: payload.status || 'Parked',
      priority: payload.priority || 'Standard',
      departureAt: payload.departureAt || new Date(Date.now() + 4 * 3600000).toISOString(),
      maxChargeKw: Math.max(7, Number(payload.maxChargeKw) || 50),
      totalKwhUsed: 0,
      totalCostInr: 0
    };
    store.update((d) => { d.vehicles.unshift(vehicle); });
    eventBus.publish('fleet:vehicle.added', { vehicleId: vehicle.id, name: vehicle.name, depotId: vehicle.depotId });
    return evaluateVehicleReadiness(vehicle);
  }

  function updateVehicle(id, payload = {}) {
    let updated;
    store.update((d) => {
      const v = d.vehicles.find((x) => x.id === id);
      if (!v) throw new HttpError(404, `Vehicle ${id} not found`);
      if (payload.currentSocPct !== undefined) {
        const soc = Number(payload.currentSocPct);
        if (!Number.isFinite(soc) || soc < 0 || soc > 100) throw new HttpError(400, 'currentSocPct must be 0–100');
        v.currentSocPct = soc;
      }
      if (payload.targetSocPct !== undefined) {
        const t = Number(payload.targetSocPct);
        if (!Number.isFinite(t) || t < 20 || t > 100) throw new HttpError(400, 'targetSocPct must be 20–100');
        v.targetSocPct = t;
      }
      if (payload.status !== undefined) {
        if (!VEHICLE_STATUSES.includes(payload.status)) throw new HttpError(400, `status must be one of ${VEHICLE_STATUSES.join(', ')}`);
        v.status = payload.status;
      }
      if (payload.priority !== undefined) {
        if (!PRIORITY_LEVELS.includes(payload.priority)) throw new HttpError(400, `priority must be one of ${PRIORITY_LEVELS.join(', ')}`);
        v.priority = payload.priority;
      }
      if (payload.driverName !== undefined) v.driverName = String(payload.driverName).trim() || 'Unassigned';
      if (v.currentSocPct >= v.targetSocPct && v.status === 'Charging') v.status = 'Ready';
      updated = evaluateVehicleReadiness(v);
    });
    return updated;
  }

  function deleteVehicle(id) {
    store.update((d) => {
      const idx = d.vehicles.findIndex((x) => x.id === id);
      if (idx === -1) throw new HttpError(404, `Vehicle ${id} not found`);
      d.vehicles.splice(idx, 1);
    });
    return { deleted: true, vehicleId: id };
  }

  function generateSchedule(maxDepotKw = 250) {
    const cap = Math.max(20, Math.min(2000, Number(maxDepotKw) || 250));
    const plan = buildDepotSchedulePlan(store.read().vehicles, cap);
    store.update((d) => {
      d.schedules.unshift({ id: makeId('SCH'), ...plan });
      if (d.schedules.length > 20) d.schedules.length = 20;
    });
    return plan;
  }

  function exportCsv() {
    return toCsv(listVehicles(), [
      { key: 'id', label: 'Vehicle ID' },
      { key: 'name', label: 'Vehicle' },
      { key: 'plate', label: 'Plate' },
      { key: 'type', label: 'Type' },
      { key: 'depotName', label: 'Depot' },
      { key: 'driverName', label: 'Driver' },
      { key: 'currentSocPct', label: 'Current SoC %' },
      { key: 'targetSocPct', label: 'Target SoC %' },
      { key: 'energyNeededKwh', label: 'Needed kWh' },
      { key: 'risk', label: 'Readiness Risk' },
      { key: 'status', label: 'Status' },
      { key: 'totalCostInr', label: 'Lifetime Cost (INR)' }
    ]);
  }

  return {
    store,
    getSummary,
    listVehicles,
    createVehicle,
    updateVehicle,
    deleteVehicle,
    generateSchedule,
    listSchedules: () => store.read().schedules,
    exportCsv
  };
}

module.exports = { createFleetService };
