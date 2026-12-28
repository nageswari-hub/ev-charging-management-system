'use strict';

const CONNECTOR_TYPES = ['CCS2', 'CHAdeMO', 'Type 2'];
const STATION_STATUSES = ['Online', 'Offline'];
const CONNECTOR_STATUSES = ['Available', 'Charging', 'Faulted', 'Offline'];
const POWER_LIMITS = { minKw: 3.3, maxKw: 350 };

function validateStationInput(input = {}) {
  const errors = [];
  if (input.id && !/^STN-[A-Z0-9-]+$/i.test(String(input.id))) {
    errors.push('id must match pattern STN-<CODE>');
  }
  if (typeof input.name !== 'string' || input.name.trim().length < 2) {
    errors.push('name must be at least 2 characters');
  }
  if (typeof input.region !== 'string' || input.region.trim().length < 2) {
    errors.push('region must be at least 2 characters');
  }
  if (input.lat !== undefined) {
    const lat = Number(input.lat);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) errors.push('lat must be between -90 and 90');
  }
  if (input.lng !== undefined) {
    const lng = Number(input.lng);
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) errors.push('lng must be between -180 and 180');
  }
  if (input.status && !STATION_STATUSES.includes(input.status)) {
    errors.push(`status must be one of: ${STATION_STATUSES.join(', ')}`);
  }
  if (input.connectorType && !CONNECTOR_TYPES.includes(input.connectorType)) {
    errors.push(`connectorType must be one of: ${CONNECTOR_TYPES.join(', ')}`);
  }
  if (input.maxKw !== undefined) {
    const kw = Number(input.maxKw);
    if (!Number.isFinite(kw) || kw < POWER_LIMITS.minKw || kw > POWER_LIMITS.maxKw) {
      errors.push(`maxKw must be between ${POWER_LIMITS.minKw} and ${POWER_LIMITS.maxKw}`);
    }
  }
  if (input.connectorCount !== undefined) {
    const count = Number(input.connectorCount);
    if (!Number.isInteger(count) || count < 1 || count > 6) {
      errors.push('connectorCount must be an integer between 1 and 6');
    }
  }
  return { valid: errors.length === 0, errors };
}

function validateConnector(connector = {}) {
  const errors = [];
  if (!connector.id || !/^C\d+$/.test(String(connector.id))) {
    errors.push('connector id must match pattern C<number>');
  }
  if (!CONNECTOR_TYPES.includes(connector.type)) {
    errors.push(`type must be one of: ${CONNECTOR_TYPES.join(', ')}`);
  }
  if (!CONNECTOR_STATUSES.includes(connector.status)) {
    errors.push(`status must be one of: ${CONNECTOR_STATUSES.join(', ')}`);
  }
  const maxKw = Number(connector.maxKw);
  if (!Number.isFinite(maxKw) || maxKw < POWER_LIMITS.minKw || maxKw > POWER_LIMITS.maxKw) {
    errors.push(`maxKw must be between ${POWER_LIMITS.minKw} and ${POWER_LIMITS.maxKw}`);
  }
  const currentKw = Number(connector.currentKw ?? 0);
  if (!Number.isFinite(currentKw) || currentKw < 0 || currentKw > maxKw) {
    errors.push('currentKw must be between 0 and maxKw');
  }
  return { valid: errors.length === 0, errors };
}

module.exports = {
  CONNECTOR_TYPES,
  STATION_STATUSES,
  CONNECTOR_STATUSES,
  POWER_LIMITS,
  validateStationInput,
  validateConnector
};
