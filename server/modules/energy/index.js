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
  const VALID_TIERS = ['Off-Peak', 'Mid-Peak', 'Peak'];

  router.get('/tou-rules', async () => {
    const rules = svc.listTouRules();
    return { rules, count: rules.length };
  });
  router.post('/tou-rules', async ({ body }) => {
    if (body.tier && !VALID_TIERS.includes(body.tier)) {
      throw new HttpError(400, `tier must be one of: ${VALID_TIERS.join(', ')}`);
    }
    if (body.maxCapPct !== undefined) {
      const cap = Number(body.maxCapPct);
      if (!Number.isFinite(cap) || cap < 10 || cap > 100) {
        throw new HttpError(400, 'maxCapPct must be between 10 and 100');
      }
    }
    return { __status: 201, __body: { rule: svc.createTouRule(body) } };
  });
  router.patch('/tou-rules/:id/toggle', async ({ params }) => {
    if (!params.id || !/^TOU-[A-Z0-9-]+$/i.test(params.id)) {
      throw new HttpError(400, 'Invalid TOU rule ID format (expected TOU-*)');
    }
    return { rule: svc.toggleTouRule(params.id) };
  });
  router.get('/load-curve', async () => {
    const curve = svc.getLoadCurve();
    const loads = curve.map((p) => Number(p.load) || 0);
    const peakKw = loads.length ? Math.max(...loads) : 0;
    const minKw = loads.length ? Math.min(...loads) : 0;
    const avgKw = loads.length ? Math.round(loads.reduce((a, b) => a + b, 0) / loads.length) : 0;
    const capKw = curve.length ? Number(curve[0].cap) || 0 : 0;
    return { curve, peakKw, minKw, avgKw, capKw };
  });
  router.get('/esg', async () => {
    const mix = svc.getEnergyMix();
    const totalPct = (Number(mix.solarPct) || 0) + (Number(mix.bessPct) || 0) + (Number(mix.gridGreenPct) || 0) + (Number(mix.gridStandardPct) || 0);
    const renewablePct = (Number(mix.solarPct) || 0) + (Number(mix.bessPct) || 0) + (Number(mix.gridGreenPct) || 0);
    return {
      mix,
      renewablePct,
      totalPct,
      carbonFactorKgPerKwh: 0.62,
      summary: svc.getSummary()
    };
  });

  return {
    title: 'Energy, Load & Analytics',
    owner: 'Grid & Energy',
    accent: '#8b5cf6'
  };
}

module.exports = { register };
