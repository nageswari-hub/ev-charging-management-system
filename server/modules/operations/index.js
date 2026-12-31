'use strict';

const { HttpError } = require('../../core/router');
const { createOperationsService } = require('./service');

function register({ router, eventBus, moduleDir }) {
  const svc = createOperationsService({ moduleDir, eventBus });

  const assertStationId = (id) => {
    if (!id || typeof id !== 'string' || !/^STN-[A-Z0-9-]+$/i.test(id)) {
      throw new HttpError(400, 'Invalid station ID format (expected STN-*)');
    }
  };

  router.get('/summary', async () => {
    const summary = svc.getSummary();
    const utilizationPct = summary.totalConnectors
      ? Math.round((summary.chargingConnectors / summary.totalConnectors) * 100)
      : 0;
    return { ...summary, utilizationPct, generatedAt: new Date().toISOString() };
  });
  router.get('/stations', async ({ query }) => {
    const filters = {
      search: query.search ? String(query.search).trim() : '',
      status: query.status || 'All',
      region: query.region || 'All'
    };
    const stations = svc.listStations(filters);
    return { stations, count: stations.length, filters };
  });
  router.get('/stations/:id', async ({ params }) => {
    assertStationId(params.id);
    return { station: svc.getStation(params.id) };
  });
  router.post('/stations', async ({ body }) => ({ __status: 201, __body: { station: svc.createStation(body) } }));
  router.delete('/stations/:id', async ({ params }) => {
    assertStationId(params.id);
    return svc.deleteStation(params.id);
  });

  const assertConnectorId = (cid) => {
    if (!cid || typeof cid !== 'string' || !/^C\d+$/i.test(cid)) {
      throw new HttpError(400, 'Invalid connector ID format (expected C<number>)');
    }
  };

  router.post('/stations/:id/reboot', async ({ params }) => {
    assertStationId(params.id);
    return { station: svc.rebootStation(params.id) };
  });
  router.post('/stations/:id/connectors/:cid/start', async ({ params, body }) => {
    assertStationId(params.id);
    assertConnectorId(params.cid);
    return { __status: 201, __body: { session: svc.startSession(params.id, params.cid, body) } };
  });
  router.post('/stations/:id/connectors/:cid/stop', async ({ params }) => {
    assertStationId(params.id);
    assertConnectorId(params.cid);
    return { session: svc.stopSession(params.id, params.cid) };
  });
  const VALID_SEVERITIES = ['Critical', 'High', 'Medium', 'Low'];

  router.post('/stations/:id/connectors/:cid/fault', async ({ params, body }) => {
    assertStationId(params.id);
    assertConnectorId(params.cid);
    if (body.severity && !VALID_SEVERITIES.includes(body.severity)) {
      throw new HttpError(400, `severity must be one of: ${VALID_SEVERITIES.join(', ')}`);
    }
    return svc.triggerFault(params.id, params.cid, body);
  });
  router.post('/stations/:id/connectors/:cid/recover', async ({ params }) => {
    assertStationId(params.id);
    assertConnectorId(params.cid);
    return svc.clearFault(params.id, params.cid);
  });

  router.get('/sessions', async () => ({ sessions: svc.listSessions() }));
  router.get('/logs', async () => ({ logs: svc.listLogs() }));

  return {
    title: 'Live Operations & NOC',
    owner: 'NOC Operations',
    accent: '#10b981'
  };
}

module.exports = { register };
