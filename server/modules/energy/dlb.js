'use strict';

/**
 * Proportional Dynamic Load Balancing (DLB) power-sharing helper.
 * Distributes available site capacity (after honoring reservePct buffer)
 * fairly across active connectors while respecting each connector's maxKw.
 */
function calculateDlbCaps({ capacityKw, reservePct = 10, baseLoadKw = 0, connectors = [] }) {
  const safeCapacity = Math.max(0, Number(capacityKw) || 0);
  const clampedReserve = Math.min(40, Math.max(0, Number(reservePct) || 0));
  const usableCapacityKw = Number((safeCapacity * (1 - clampedReserve / 100)).toFixed(2));
  const availableForEvKw = Math.max(0, Number((usableCapacityKw - (Number(baseLoadKw) || 0)).toFixed(2)));

  if (!Array.isArray(connectors) || !connectors.length) {
    return {
      usableCapacityKw,
      availableForEvKw,
      allocatedKw: 0,
      headroomKw: availableForEvKw,
      allocations: []
    };
  }

  const normalized = connectors.map((c, idx) => ({
    id: c.id || `C${idx + 1}`,
    maxKw: Math.max(0, Number(c.maxKw) || 0),
    requestedKw: Math.min(Math.max(0, Number(c.maxKw) || 0), Math.max(0, Number(c.requestedKw ?? c.maxKw) || 0)),
    allocatedKw: 0
  }));

  const totalRequested = normalized.reduce((s, c) => s + c.requestedKw, 0);
  if (totalRequested <= availableForEvKw) {
    normalized.forEach((c) => { c.allocatedKw = Number(c.requestedKw.toFixed(2)); });
  } else {
    const scale = totalRequested > 0 ? availableForEvKw / totalRequested : 0;
    normalized.forEach((c) => {
      c.allocatedKw = Number(Math.min(c.maxKw, c.requestedKw * scale).toFixed(2));
    });
  }

  const allocatedKw = Number(normalized.reduce((s, c) => s + c.allocatedKw, 0).toFixed(2));
  const headroomKw = Math.max(0, Number((availableForEvKw - allocatedKw).toFixed(2)));

  return {
    usableCapacityKw,
    availableForEvKw,
    allocatedKw,
    headroomKw,
    allocations: normalized.map(({ id, maxKw, allocatedKw: capKw }) => ({ id, maxKw, capKw }))
  };
}

function calculateHeadroomPct(capacityKw, currentLoadKw) {
  const cap = Number(capacityKw) || 0;
  if (cap <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round(((cap - (Number(currentLoadKw) || 0)) / cap) * 100)));
}

module.exports = {
  calculateDlbCaps,
  calculateHeadroomPct
};
