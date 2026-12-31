'use strict';

const { createMaintenanceService } = require('./service');

function register({ router, eventBus, moduleDir }) {
  const svc = createMaintenanceService({ moduleDir, eventBus });

  router.get('/summary', async () => svc.getSummary());
  router.get('/tickets', async ({ query }) => ({ tickets: svc.listTickets(query) }));
  router.post('/tickets', async ({ body }) => ({ __status: 201, __body: { ticket: svc.createTicket(body) } }));
  router.patch('/tickets/:id', async ({ params, body }) => ({ ticket: svc.updateTicket(params.id, body) }));
  router.get('/error-catalog', async () => ({ catalog: svc.listErrorCatalog() }));
  router.get('/firmware', async () => ({ rollouts: svc.listFirmware() }));
  router.post('/firmware/:id/advance', async ({ params }) => ({ rollout: svc.advanceFirmware(params.id) }));

  return {
    title: 'Maintenance & Diagnostics',
    owner: 'Field Reliability',
    accent: '#f59e0b'
  };
}

module.exports = { register };
