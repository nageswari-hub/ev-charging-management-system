'use strict';

const { HttpError } = require('../../core/router');
const { createEnergyService } = require('./service');

function register({ router, eventBus, moduleDir }) {
  const svc = createEnergyService({ moduleDir, eventBus });

  const assertSiteId = (id) => {
    if (!id || typeof id !== 'string' || !/^SITE-[A-Z0-9-]+$/i.test(id)) {
      throw new HttpError(400, 'Invalid site ID format (expected SITE-*)');
    }
  };

  router.get('/summary', async () => {
    const summary = svc.getSummary();
    const utilizationPct = summary.totalCapacityKw
      ? Math.round((summary.currentLoadKw / summary.totalCapacityKw) * 100)
      : 0;
    return { ...summary, utilizationPct, generatedAt: new Date().toISOString() };
  });
  router.get('/sites', async () => {
    const sites = svc.listSites();
    return { sites, count: sites.length };
  });
  router.patch('/sites/:id', async ({ params, body }) => {
    assertSiteId(params.id);
    if (body.capacityKw !== undefined) {
      const cap = Number(body.capacityKw);
      if (!Number.isFinite(cap) || cap < 20 || cap > 2000) {
        throw new HttpError(400, 'capacityKw must be between 20 and 2000');
      }
    }
    if (body.reservePct !== undefined) {
      const res = Number(body.reservePct);
      if (!Number.isFinite(res) || res < 0 || res > 40) {
        throw new HttpError(400, 'reservePct must be between 0 and 40');
      }
    }
    return { site: svc.updateSite(params.id, body) };
  });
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
