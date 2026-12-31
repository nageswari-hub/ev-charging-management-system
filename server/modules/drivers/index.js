'use strict';

const { createDriversService } = require('./service');

function register({ router, eventBus, moduleDir }) {
  const svc = createDriversService({ moduleDir, eventBus });

  router.get('/summary', async () => svc.getSummary());
  router.get('/accounts', async ({ query }) => ({ drivers: svc.listDrivers(query) }));
  router.post('/accounts', async ({ body }) => ({ __status: 201, __body: { driver: svc.createDriver(body) } }));
  router.post('/accounts/:id/topup', async ({ params, body }) => ({
    driver: svc.topUpWallet(params.id, body.amountInr, body.note)
  }));
  router.patch('/accounts/:id/rfid-toggle', async ({ params }) => ({ driver: svc.toggleRfid(params.id) }));
  router.get('/transactions', async () => ({ transactions: svc.listTransactions() }));
  router.get('/support', async () => ({ tickets: svc.listSupportTickets() }));
  router.post('/support', async ({ body }) => ({ __status: 201, __body: { ticket: svc.createSupportTicket(body) } }));
  router.patch('/support/:id/status', async ({ params, body }) => ({
    ticket: svc.updateSupportStatus(params.id, body.status)
  }));

  return {
    title: 'Drivers, RFID & Support',
    owner: 'Driver Support',
    accent: '#be123c'
  };
}

module.exports = { register };
