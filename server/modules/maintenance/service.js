'use strict';

const { createModuleStore } = require('../../core/store');
const { HttpError, requireString, makeId } = require('../../core/router');

function seedMaintenance() {
  const now = Date.now();
  const iso = (hrsAgo) => new Date(now - hrsAgo * 3600000).toISOString();
  return {
    tickets: [
      {
        id: 'TKT-301',
        stationId: 'STN-BLR-02',
        stationName: 'Indiranagar Metro Plaza',
        connectorId: 'C2',
        errorCode: 'GroundFailure',
        severity: 'Critical',
        status: 'Open',
        assignee: 'Unassigned',
        title: 'Earth fault detected on CHAdeMO gun',
        notes: ['Automated OCPP StatusNotification received.'],
        createdAt: iso(2),
        resolvedAt: null
      },
      {
        id: 'TKT-302',
        stationId: 'STN-BOM-05',
        stationName: 'BKC Financial Centre',
        connectorId: 'ALL',
        errorCode: 'PowerSwitchFailure',
        severity: 'High',
        status: 'In Progress',
        assignee: 'Ravi K.',
        title: 'Station offline — LTE modem heartbeat timeout',
        notes: ['Dispatched field tech with SIM replacement kit.'],
        createdAt: iso(6),
        resolvedAt: null
      },
      {
        id: 'TKT-303',
        stationId: 'STN-VJA-03',
        stationName: 'Benz Circle Highway Hub',
        connectorId: 'C1',
        errorCode: 'ConnectorLockFailure',
        severity: 'Medium',
        status: 'Assigned',
        assignee: 'Ananya T.',
        title: 'Intermittent latch release on CCS2',
        notes: ['Scheduled actuator inspection during low load window.'],
        createdAt: iso(14),
        resolvedAt: null
      },
      {
        id: 'TKT-304',
        stationId: 'STN-HYD-01',
        stationName: 'HITEC City Cyber Hub',
        connectorId: 'C3',
        errorCode: 'HighTemperature',
        severity: 'Low',
        status: 'Resolved',
        assignee: 'Suresh B.',
        title: 'Cabinet intake dust filter warning',
        notes: ['Replaced dust filter; thermals back to 38C.'],
        createdAt: iso(36),
        resolvedAt: iso(32)
      }
    ],
    errorCatalog: [
      { code: 'GroundFailure', severity: 'Critical', subsystem: 'Electrical', recommendation: 'Isolate breaker, verify earth resistance < 5Ω, inspect RCD module.' },
      { code: 'OverCurrentFailure', severity: 'High', subsystem: 'Power Module', recommendation: 'Check DC contactor welding, inspect vehicle inlet pins, reset soft limit.' },
      { code: 'HighTemperature', severity: 'Medium', subsystem: 'Thermal', recommendation: 'Clean intake filters, verify fan RPM, derate output to 70% until cooled.' },
      { code: 'ConnectorLockFailure', severity: 'Medium', subsystem: 'Mechanical', recommendation: 'Run remote UnlockConnector, inspect solenoid actuator and debris.' },
      { code: 'PowerSwitchFailure', severity: 'High', subsystem: 'Communications', recommendation: 'Verify grid supply phase balance and LTE/Ethernet modem link.' },
      { code: 'ReaderFailure', severity: 'Low', subsystem: 'RFID / HMI', recommendation: 'Restart HMI service and test RFID antenna with master service card.' }
    ],
    firmwareRollouts: [
      { id: 'FW-241', model: 'HyperCharge DC-150', currentVersion: 'v2.4.0', targetVersion: 'v2.4.1', totalUnits: 24, updatedUnits: 21, status: 'Rolling Out' },
      { id: 'FW-238', model: 'VoltCube DC-60', currentVersion: 'v2.3.8', targetVersion: 'v2.4.1', totalUnits: 14, updatedUnits: 8, status: 'Pending' },
      { id: 'FW-240', model: 'EcoAC Wallbox-22', currentVersion: 'v2.4.1', targetVersion: 'v2.4.1', totalUnits: 32, updatedUnits: 32, status: 'Completed' }
    ]
  };
}

function createMaintenanceService({ moduleDir, eventBus }) {
  const store = createModuleStore(moduleDir, seedMaintenance);

  // Listen to frozen contract event from operations
  eventBus.subscribe('operations:connector.faulted', (payload) => {
    const ticket = {
      id: makeId('TKT'),
      stationId: payload.stationId,
      stationName: payload.stationName || payload.stationId,
      connectorId: payload.connectorId,
      errorCode: payload.errorCode || 'UnknownFault',
      severity: payload.severity || 'High',
      status: 'Open',
      assignee: 'Unassigned',
      title: payload.message || `Auto-alert: ${payload.errorCode} on ${payload.connectorId}`,
      notes: [`Auto-created from event operations:connector.faulted at ${payload.occurredAt}`],
      createdAt: payload.occurredAt || new Date().toISOString(),
      resolvedAt: null
    };
    store.update((d) => { d.tickets.unshift(ticket); });
    eventBus.publish('maintenance:ticket.created', { ticketId: ticket.id, stationId: ticket.stationId });
  });

  function getSummary() {
    const d = store.read();
    const resolved = d.tickets.filter((t) => t.status === 'Resolved' && t.resolvedAt);
    const mttrHours = resolved.length
      ? resolved.reduce((s, t) => s + Math.max(0.5, (new Date(t.resolvedAt) - new Date(t.createdAt)) / 3600000), 0) / resolved.length
      : 3.4;
    const totalFwUnits = d.firmwareRollouts.reduce((s, f) => s + f.totalUnits, 0);
    const updatedFwUnits = d.firmwareRollouts.reduce((s, f) => s + f.updatedUnits, 0);
    return {
      openTickets: d.tickets.filter((t) => t.status === 'Open').length,
      criticalFaults: d.tickets.filter((t) => t.severity === 'Critical' && t.status !== 'Resolved').length,
      inProgress: d.tickets.filter((t) => t.status === 'In Progress' || t.status === 'Assigned').length,
      resolvedTickets: resolved.length,
      mttrHours: Number(mttrHours.toFixed(1)),
      firmwareCompliancePct: totalFwUnits ? Math.round((updatedFwUnits / totalFwUnits) * 100) : 100
    };
  }

  function listTickets(query = {}) {
    let rows = store.read().tickets.slice();
    if (query.status && query.status !== 'All') rows = rows.filter((t) => t.status === query.status);
    if (query.severity && query.severity !== 'All') rows = rows.filter((t) => t.severity === query.severity);
    if (query.search) {
      const q = query.search.toLowerCase();
      rows = rows.filter((t) => t.id.toLowerCase().includes(q) || t.stationName.toLowerCase().includes(q) || t.title.toLowerCase().includes(q) || t.errorCode.toLowerCase().includes(q));
    }
    return rows;
  }

  function createTicket(payload) {
    const stationId = requireString(payload.stationId, 'stationId', 2);
    const title = requireString(payload.title, 'title', 3);
    const ticket = {
      id: makeId('TKT'),
      stationId,
      stationName: payload.stationName || stationId,
      connectorId: payload.connectorId || 'C1',
      errorCode: payload.errorCode || 'OverCurrentFailure',
      severity: payload.severity || 'Medium',
      status: 'Open',
      assignee: payload.assignee || 'Unassigned',
      title,
      notes: payload.note ? [String(payload.note)] : ['Created manually by maintenance team.'],
      createdAt: new Date().toISOString(),
      resolvedAt: null
    };
    store.update((d) => { d.tickets.unshift(ticket); });
    return ticket;
  }

  function updateTicket(id, payload) {
    let updated;
    store.update((d) => {
      const t = d.tickets.find((x) => x.id === id);
      if (!t) throw new HttpError(404, `Ticket ${id} not found`);
      if (payload.status) {
        t.status = payload.status;
        if (payload.status === 'Resolved') t.resolvedAt = new Date().toISOString();
      }
      if (payload.assignee) t.assignee = payload.assignee;
      if (payload.note) t.notes.unshift(`[${new Date().toLocaleTimeString()}] ${payload.note}`);
      updated = { ...t };
    });
    if (payload.status === 'Resolved') {
      eventBus.publish('maintenance:ticket.resolved', {
        ticketId: updated.id,
        stationId: updated.stationId,
        resolvedAt: updated.resolvedAt
      });
    }
    return updated;
  }

  function advanceFirmware(id) {
    let updated;
    store.update((d) => {
      const fw = d.firmwareRollouts.find((x) => x.id === id);
      if (!fw) throw new HttpError(404, `Firmware campaign ${id} not found`);
      fw.updatedUnits = Math.min(fw.totalUnits, fw.updatedUnits + Math.max(1, Math.ceil(fw.totalUnits * 0.25)));
      fw.status = fw.updatedUnits >= fw.totalUnits ? 'Completed' : 'Rolling Out';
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
    listFirmware: () => store.read().firmwareRollouts,
    advanceFirmware
  };
}

module.exports = { createMaintenanceService };
