'use strict';

const { createModuleStore } = require('../../core/store');
const { HttpError, requireString, makeId } = require('../../core/router');
const { seedMaintenance } = require('./seed');
const { TICKET_SEVERITIES, TICKET_STATUSES, calculateRolloutProgress, validateTicket, validateNote } = require('./schema');

function createMaintenanceStore(moduleDir) {
  const store = createModuleStore(moduleDir, seedMaintenance);

  // Ensure data.json is initialized immediately when missing or empty/invalid.
  const current = store.read();
  if (!current || !Array.isArray(current.tickets) || !Array.isArray(current.firmwareRollouts)) {
    store.reset();
  }

  return store;
}

function createMaintenanceService({ moduleDir, eventBus }) {
  const store = createMaintenanceStore(moduleDir);

  function publishTicketCreated(ticket) {
    eventBus.publish('maintenance:ticket.created', {
      ticketId: ticket.id,
      stationId: ticket.stationId,
      severity: ticket.severity,
      createdAt: ticket.createdAt
    });
  }

  function publishTicketResolved(ticket) {
    eventBus.publish('maintenance:ticket.resolved', {
      ticketId: ticket.id,
      stationId: ticket.stationId,
      resolvedAt: ticket.resolvedAt
    });
  }

  function createTicketFromFaultEvent(payload = {}) {
    if (!payload.stationId || !payload.connectorId) return null;
    const occurredAt = payload.occurredAt || new Date().toISOString();
    const errorCode = payload.errorCode || 'UnknownFault';
    const severity = TICKET_SEVERITIES.includes(payload.severity) ? payload.severity : 'High';
    const ticket = {
      id: makeId('TKT'),
      stationId: String(payload.stationId),
      stationName: payload.stationName || String(payload.stationId),
      connectorId: String(payload.connectorId),
      errorCode,
      severity,
      status: 'Open',
      assignee: 'Unassigned',
      title: payload.message || `Auto-alert: ${errorCode} on ${payload.connectorId}`,
      notes: [`Auto-created from event operations:connector.faulted at ${occurredAt}`],
      createdAt: occurredAt,
      resolvedAt: null
    };
    store.update((d) => { d.tickets.unshift(ticket); });
    publishTicketCreated(ticket);
    return ticket;
  }

  // Listen to frozen contract event from operations
  eventBus.subscribe('operations:connector.faulted', (payload) => {
    createTicketFromFaultEvent(payload);
  });

  function recordConnectorRecovery(payload = {}) {
    if (!payload.stationId || !payload.connectorId) return 0;
    const recoveredAt = payload.recoveredAt || new Date().toISOString();
    let updatedCount = 0;
    store.update((d) => {
      for (const t of d.tickets) {
        if (t.status !== 'Resolved' && t.stationId === payload.stationId && (t.connectorId === payload.connectorId || t.connectorId === 'ALL')) {
          t.notes.unshift(`Connector ${payload.connectorId} recovered at ${recoveredAt} (via operations:connector.recovered)`);
          updatedCount += 1;
        }
      }
    });
    return updatedCount;
  }

  eventBus.subscribe('operations:connector.recovered', (payload) => {
    recordConnectorRecovery(payload);
  });

  const SLA_LIMIT_HOURS = { Critical: 4, High: 12, Medium: 24, Low: 48 };

  function annotateSla(ticket) {
    const endMs = ticket.status === 'Resolved' && ticket.resolvedAt
      ? new Date(ticket.resolvedAt).getTime()
      : Date.now();
    const ageHours = Math.max(0, Number(((endMs - new Date(ticket.createdAt).getTime()) / 3600000).toFixed(1)));
    const limitHours = SLA_LIMIT_HOURS[ticket.severity] ?? 24;
    const slaBreached = ticket.status !== 'Resolved' && ageHours > limitHours;
    return { ...ticket, ageHours, slaLimitHours: limitHours, slaBreached };
  }

  function getSummary() {
    const d = store.read();
    const annotated = d.tickets.map(annotateSla);
    const resolved = d.tickets.filter((t) => t.status === 'Resolved' && t.resolvedAt);
    const mttrHours = resolved.length
      ? resolved.reduce((s, t) => s + Math.max(0.5, (new Date(t.resolvedAt) - new Date(t.createdAt)) / 3600000), 0) / resolved.length
      : 3.4;
    const totalFwUnits = d.firmwareRollouts.reduce((s, f) => s + f.totalUnits, 0);
    const updatedFwUnits = d.firmwareRollouts.reduce((s, f) => s + f.updatedUnits, 0);
    return {
      openTickets: d.tickets.filter((t) => t.status === 'Open').length,
      criticalFaults: d.tickets.filter((t) => t.severity === 'Critical' && t.status !== 'Resolved').length,
      slaBreaches: annotated.filter((t) => t.slaBreached).length,
      inProgress: d.tickets.filter((t) => t.status === 'In Progress' || t.status === 'Assigned').length,
      resolvedTickets: resolved.length,
      mttrHours: Number(mttrHours.toFixed(1)),
      firmwareCompliancePct: totalFwUnits ? Math.round((updatedFwUnits / totalFwUnits) * 100) : 100
    };
  }

  function listTickets(query = {}) {
    let rows = store.read().tickets.map(annotateSla);
    if (query.status && query.status !== 'All') {
      if (!TICKET_STATUSES.includes(query.status)) {
        throw new HttpError(400, `status must be one of All, ${TICKET_STATUSES.join(', ')}`);
      }
      rows = rows.filter((t) => t.status === query.status);
    }
    if (query.severity && query.severity !== 'All') {
      if (!TICKET_SEVERITIES.includes(query.severity)) {
        throw new HttpError(400, `severity must be one of All, ${TICKET_SEVERITIES.join(', ')}`);
      }
      rows = rows.filter((t) => t.severity === query.severity);
    }
    if (typeof query.search === 'string' && query.search.trim()) {
      const q = query.search.trim().toLowerCase();
      rows = rows.filter((t) =>
        t.id.toLowerCase().includes(q) ||
        t.stationId.toLowerCase().includes(q) ||
        t.stationName.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.errorCode.toLowerCase().includes(q)
      );
    }
    return rows;
  }

  function createTicket(payload = {}) {
    const initialNote = payload.note
      ? validateNote(payload.note)
      : validateNote('Created manually by maintenance team.');
    const ticket = validateTicket({
      id: makeId('TKT'),
      stationId: payload.stationId,
      stationName: payload.stationName || payload.stationId,
      connectorId: payload.connectorId || 'C1',
      errorCode: payload.errorCode || 'OverCurrent',
      severity: payload.severity || 'Medium',
      status: 'Open',
      assignee: payload.assignee || 'Unassigned',
      title: payload.title,
      notes: [initialNote],
      createdAt: new Date().toISOString(),
      resolvedAt: null
    });
    store.update((d) => { d.tickets.unshift(ticket); });
    publishTicketCreated(ticket);
    return ticket;
  }

  function updateTicket(id, payload = {}) {
    let updated;
    store.update((d) => {
      const t = d.tickets.find((x) => x.id === id);
      if (!t) throw new HttpError(404, `Ticket ${id} not found`);
      if (payload.status !== undefined) {
        if (!TICKET_STATUSES.includes(payload.status)) {
          throw new HttpError(400, `status must be one of ${TICKET_STATUSES.join(', ')}`);
        }
        if (t.status === 'Resolved' && payload.status !== 'Resolved') {
          throw new HttpError(409, `Ticket ${id} is already Resolved and cannot transition to ${payload.status}`);
        }
        t.status = payload.status;
        if (payload.status === 'Resolved' && !t.resolvedAt) t.resolvedAt = new Date().toISOString();
      }
      if (payload.assignee !== undefined) {
        t.assignee = requireString(payload.assignee, 'assignee');
      }
      if (payload.note !== undefined) {
        const note = validateNote(payload.note);
        if (!Array.isArray(t.notes)) t.notes = [];
        t.notes.push(note);
      }
      updated = { ...t };
    });
    if (payload.status === 'Resolved') {
      publishTicketResolved(updated);
    }
    return updated;
  }

  function listFirmware() {
    return store.read().firmwareRollouts.map((fw) => ({
      ...fw,
      progressPct: calculateRolloutProgress(fw.updatedUnits, fw.totalUnits)
    }));
  }

  function advanceFirmware(id) {
    let updated;
    store.update((d) => {
      const fw = d.firmwareRollouts.find((x) => x.id === id);
      if (!fw) throw new HttpError(404, `Firmware campaign ${id} not found`);
      const totalUnits = Math.max(1, Number(fw.totalUnits) || 1);
      const currentUnits = Math.max(0, Math.min(totalUnits, Number(fw.updatedUnits) || 0));
      if (fw.status === 'Completed' || currentUnits >= totalUnits) {
        throw new HttpError(409, `Firmware campaign ${id} is already Completed`);
      }
      const batchSize = Math.max(1, Math.ceil(totalUnits * 0.25));
      fw.totalUnits = totalUnits;
      fw.updatedUnits = Math.min(totalUnits, currentUnits + batchSize);
      fw.progressPct = calculateRolloutProgress(fw.updatedUnits, totalUnits);
      fw.status = fw.updatedUnits >= totalUnits ? 'Completed' : 'In Progress';
      if (fw.status === 'Completed') fw.currentVersion = fw.targetVersion;
      updated = { ...fw };
    });
    return updated;
  }

  return {
    store,
    getSummary,
    listTickets,
    createTicket,
    updateTicket,
    listErrorCatalog: () => store.read().errorCatalog,
    listFirmware,
    advanceFirmware
  };
}

module.exports = { createMaintenanceService };
