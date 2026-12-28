import { apiRequest } from '/js/api.js';

const BASE = '/api/operations';

export const opsClient = {
  getSummary: () => apiRequest(`${BASE}/summary`),

  getStations: (filters = {}) => {
    const qs = new URLSearchParams();
    if (filters.status && filters.status !== 'All') qs.set('status', filters.status);
    if (filters.region && filters.region !== 'All') qs.set('region', filters.region);
    if (filters.search && filters.search.trim()) qs.set('search', filters.search.trim());
    const q = qs.toString();
    return apiRequest(`${BASE}/stations${q ? `?${q}` : ''}`);
  },

  getStation: (id) => apiRequest(`${BASE}/stations/${encodeURIComponent(id)}`),
  createStation: (payload) => apiRequest(`${BASE}/stations`, { method: 'POST', body: payload }),
  deleteStation: (id) => apiRequest(`${BASE}/stations/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  rebootStation: (id) => apiRequest(`${BASE}/stations/${encodeURIComponent(id)}/reboot`, { method: 'POST' }),

  startSession: (stationId, connectorId, body = {}) =>
    apiRequest(`${BASE}/stations/${encodeURIComponent(stationId)}/connectors/${encodeURIComponent(connectorId)}/start`, {
      method: 'POST',
      body
    }),

  stopSession: (stationId, connectorId) =>
    apiRequest(`${BASE}/stations/${encodeURIComponent(stationId)}/connectors/${encodeURIComponent(connectorId)}/stop`, {
      method: 'POST'
    }),

  triggerFault: (stationId, connectorId, body) =>
    apiRequest(`${BASE}/stations/${encodeURIComponent(stationId)}/connectors/${encodeURIComponent(connectorId)}/fault`, {
      method: 'POST',
      body
    }),

  recoverConnector: (stationId, connectorId) =>
    apiRequest(`${BASE}/stations/${encodeURIComponent(stationId)}/connectors/${encodeURIComponent(connectorId)}/recover`, {
      method: 'POST'
    }),

  getSessions: () => apiRequest(`${BASE}/sessions`),
  getLogs: () => apiRequest(`${BASE}/logs`)
};
