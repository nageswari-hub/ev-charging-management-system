'use strict';

/**
 * Departure-aware EV depot charge scheduler.
 * Calculates needed kWh, required kW to hit targetSoC before departure,
 * estimated charge duration, and departure readiness risk.
 */
function evaluateVehicleReadiness(vehicle, nowMs = Date.now()) {
  const batteryKwh = Math.max(1, Number(vehicle.batteryKwh) || 60);
  const currentSoc = Math.max(0, Math.min(100, Number(vehicle.currentSocPct) || 0));
  const targetSoc = Math.max(currentSoc, Math.min(100, Number(vehicle.targetSocPct) || 90));
  const maxChargeKw = Math.max(3.3, Number(vehicle.maxChargeKw) || 22);

  const missingPct = Math.max(0, Number((targetSoc - currentSoc).toFixed(1)));
  const energyNeededKwh = Number(((batteryKwh * missingPct) / 100).toFixed(2));
  const departureMs = vehicle.departureAt ? new Date(vehicle.departureAt).getTime() : nowMs + 8 * 3600000;
  const hoursUntilDeparture = Math.max(0.1, Number(((departureMs - nowMs) / 3600000).toFixed(2)));
  const estimatedMinutes = energyNeededKwh > 0 ? Math.ceil((energyNeededKwh / maxChargeKw) * 60) : 0;
  const requiredKw = energyNeededKwh > 0 ? Number((energyNeededKwh / hoursUntilDeparture).toFixed(1)) : 0;

  let risk = 'Ready';
  if (missingPct > 0) {
    if (requiredKw > maxChargeKw) risk = 'At Risk';
    else if (requiredKw > maxChargeKw * 0.72) risk = 'Tight';
    else risk = 'On Track';
  }

  return {
    ...vehicle,
    missingPct,
    energyNeededKwh,
    hoursUntilDeparture,
    estimatedMinutes,
    requiredKw,
    risk
  };
}

function buildDepotSchedulePlan(vehicles, maxDepotKw = 250) {
  const evaluated = vehicles
    .filter((v) => v.status !== 'Maintenance' && v.status !== 'In Transit')
    .map((v) => evaluateVehicleReadiness(v))
    .filter((v) => v.energyNeededKwh > 0);

  const weight = { Urgent: 3, Standard: 2, Eco: 1 };
  evaluated.sort((a, b) => (weight[b.priority] || 1) - (weight[a.priority] || 1) || a.hoursUntilDeparture - b.hoursUntilDeparture);

  const totalRequiredKw = evaluated.reduce((s, v) => s + Math.min(v.maxChargeKw, Math.max(7, v.requiredKw)), 0);
  const scale = totalRequiredKw > maxDepotKw && totalRequiredKw > 0 ? maxDepotKw / totalRequiredKw : 1;

  const assignments = evaluated.map((v) => {
    const baseKw = Math.min(v.maxChargeKw, Math.max(7, v.requiredKw));
    const allocatedKw = Number((baseKw * scale).toFixed(1));
    const estMin = allocatedKw > 0 ? Math.ceil((v.energyNeededKwh / allocatedKw) * 60) : 0;
    return {
      vehicleId: v.id,
      vehicleName: v.name,
      depotId: v.depotId,
      priority: v.priority,
      energyNeededKwh: v.energyNeededKwh,
      allocatedKw,
      estimatedMinutes: estMin,
      risk: estMin > v.hoursUntilDeparture * 60 ? 'At Risk' : v.risk
    };
  });

  return {
    maxDepotKw,
    totalAllocatedKw: Number(assignments.reduce((s, a) => s + a.allocatedKw, 0).toFixed(1)),
    vehicleCount: assignments.length,
    assignments,
    generatedAt: new Date().toISOString()
  };
}

module.exports = {
  evaluateVehicleReadiness,
  buildDepotSchedulePlan
};
