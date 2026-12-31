'use strict';

const VEHICLE_TYPES = ['Van', 'Bus', 'SUV', 'Sedan', 'Truck'];
const VEHICLE_STATUSES = ['Ready', 'Charging', 'Parked', 'In Transit', 'Maintenance'];
const PRIORITY_LEVELS = ['Urgent', 'Standard', 'Eco'];

function validateVehicleInput(input = {}) {
  const errors = [];
  if (typeof input.name !== 'string' || input.name.trim().length < 2) {
    errors.push('name must be at least 2 characters');
  }
  if (typeof input.plate !== 'string' || input.plate.trim().length < 4) {
    errors.push('plate must be at least 4 characters');
  }
  if (input.type && !VEHICLE_TYPES.includes(input.type)) {
    errors.push(`type must be one of: ${VEHICLE_TYPES.join(', ')}`);
  }
  if (input.status && !VEHICLE_STATUSES.includes(input.status)) {
    errors.push(`status must be one of: ${VEHICLE_STATUSES.join(', ')}`);
  }
  if (input.priority && !PRIORITY_LEVELS.includes(input.priority)) {
    errors.push(`priority must be one of: ${PRIORITY_LEVELS.join(', ')}`);
  }
  const batteryKwh = Number(input.batteryKwh ?? 60);
  if (!Number.isFinite(batteryKwh) || batteryKwh < 15 || batteryKwh > 600) {
    errors.push('batteryKwh must be between 15 and 600');
  }
  const currentSocPct = Number(input.currentSocPct ?? 50);
  if (!Number.isFinite(currentSocPct) || currentSocPct < 0 || currentSocPct > 100) {
    errors.push('currentSocPct must be between 0 and 100');
  }
  const targetSocPct = Number(input.targetSocPct ?? 90);
  if (!Number.isFinite(targetSocPct) || targetSocPct < 20 || targetSocPct > 100) {
    errors.push('targetSocPct must be between 20 and 100');
  }
  return { valid: errors.length === 0, errors };
}

module.exports = {
  VEHICLE_TYPES,
  VEHICLE_STATUSES,
  PRIORITY_LEVELS,
  validateVehicleInput
};
