'use strict';

const { HttpError } = require('../../core/router');
const { createFleetService } = require('./service');

function register({ router, eventBus, moduleDir }) {
  const svc = createFleetService({ moduleDir, eventBus });

  const assertVehicleId = (id) => {
    if (!id || !/^FLT-[A-Z0-9-]+$/i.test(id)) {
      throw new HttpError(400, 'Invalid vehicle ID format (expected FLT-*)');
    }
  };

  router.get('/summary', async () => svc.getSummary());
  router.get('/vehicles', async ({ query }) => {
    const vehicles = svc.listVehicles(query);
    return { vehicles, count: vehicles.length };
  });
  router.post('/vehicles', async ({ body }) => ({ __status: 201, __body: { vehicle: svc.createVehicle(body) } }));
  router.patch('/vehicles/:id', async ({ params, body }) => {
    assertVehicleId(params.id);
    return { vehicle: svc.updateVehicle(params.id, body) };
  });
  router.delete('/vehicles/:id', async ({ params }) => {
    assertVehicleId(params.id);
    return svc.deleteVehicle(params.id);
  });
  router.get('/schedules', async () => ({ schedules: svc.listSchedules() }));
  router.post('/schedules/generate', async ({ body }) => ({ plan: svc.generateSchedule(body.maxDepotKw) }));
  router.get('/export.csv', async ({ res }) => {
    const csv = svc.exportCsv();
    res.writeHead(200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="ev-fleet-readiness.csv"'
    });
    res.end(csv);
  });

  return {
    title: 'Fleet & Depot Scheduling',
    owner: 'Fleet Dispatch',
    accent: '#0e7490'
  };
}

module.exports = { register };
