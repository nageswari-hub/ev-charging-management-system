'use strict';

const { createEnergyService } = require('./service');

function register({ router, eventBus, moduleDir }) {
  const svc = createEnergyService({ moduleDir, eventBus });

  router.get('/summary', async () => {
    const summary = svc.getSummary();
    const utilizationPct = summary.totalCapacityKw
      ? Math.round((summary.currentLoadKw / summary.totalCapacityKw) * 100)
      : 0;
    return { ...summary, utilizationPct, generatedAt: new Date().toISOString() };
  });
  router.get('/sites', async () => ({ sites: svc.listSites() }));
  router.patch('/sites/:id', async ({ params, body }) => ({ site: svc.updateSite(params.id, body) }));
  router.get('/tou-rules', async () => ({ rules: svc.listTouRules() }));
  router.post('/tou-rules', async ({ body }) => ({ __status: 201, __body: { rule: svc.createTouRule(body) } }));
  router.patch('/tou-rules/:id/toggle', async ({ params }) => ({ rule: svc.toggleTouRule(params.id) }));
  router.get('/load-curve', async () => ({ curve: svc.getLoadCurve() }));
  router.get('/esg', async () => ({ mix: svc.getEnergyMix(), summary: svc.getSummary() }));

  return {
    title: 'Energy, Load & Analytics',
    owner: 'Member 4',
    accent: '#8b5cf6'
  };
}

module.exports = { register };
