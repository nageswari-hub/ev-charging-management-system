import { apiRequest } from '/js/api.js';

export function getEnergySummary() {
  return apiRequest('/api/energy/summary');
}

export function getEnergySites() {
  return apiRequest('/api/energy/sites');
}

export function getTouRules() {
  return apiRequest('/api/energy/tou-rules');
}

export function getLoadCurve() {
  return apiRequest('/api/energy/load-curve');
}

export function getEsgMix() {
  return apiRequest('/api/energy/esg');
}
