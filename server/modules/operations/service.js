'use strict';

const { createModuleStore } = require('../../core/store');
const { HttpError, requireString, requireNumber, makeId } = require('../../core/router');

function seedOperations() {
  const now = Date.now();
  const iso = (minsAgo) => new Date(now - minsAgo * 60000).toISOString();
  return {
    stations: [
      {
        id: 'STN-HYD-01',
        name: 'HITEC City Cyber Hub',
        region: 'Hyderabad',
        address: 'Plot 14, Madhapur Main Rd',
        lat: 17.4483,
        lng: 78.3915,
        status: 'Online',
        firmware: 'v2.4.1',
        mapX: 62,
        mapY: 56,
        lastHeartbeat: iso(1),
        connectors: [
          { id: 'C1', type: 'CCS2', maxKw: 120, status: 'Charging', currentKw: 84, activeSessionId: 'SES-1001' },
          { id: 'C2', type: 'CCS2', maxKw: 120, status: 'Available', currentKw: 0, activeSessionId: null },
          { id: 'C3', type: 'Type 2', maxKw: 22, status: 'Available', currentKw: 0, activeSessionId: null }
        ]
      },
      {
        id: 'STN-BLR-02',
        name: 'Indiranagar Metro Plaza',
        region: 'Bengaluru',
        address: '100 Feet Road, Indiranagar',
        lat: 12.9784,
        lng: 77.6408,
        status: 'Online',
        firmware: 'v2.4.1',
        mapX: 48,
        mapY: 74,
        lastHeartbeat: iso(2),
        connectors: [
          { id: 'C1', type: 'CCS2', maxKw: 150, status: 'Charging', currentKw: 112, activeSessionId: 'SES-1002' },
          { id: 'C2', type: 'CHAdeMO', maxKw: 50, status: 'Faulted', currentKw: 0, activeSessionId: null, faultCode: 'GroundFailure' }
        ]
      },
      {
        id: 'STN-VJA-03',
        name: 'Benz Circle Highway Hub',
        region: 'Vijayawada',
        address: 'NH-16 Service Lane, Vijayawada',
        lat: 16.4971,
        lng: 80.6532,
        status: 'Online',
        firmware: 'v2.3.8',
        mapX: 74,
        mapY: 62,
        lastHeartbeat: iso(1),
        connectors: [
          { id: 'C1', type: 'CCS2', maxKw: 60, status: 'Available', currentKw: 0, activeSessionId: null },
          { id: 'C2', type: 'Type 2', maxKw: 22, status: 'Charging', currentKw: 18, activeSessionId: 'SES-1003' }
        ]
      },
      {
        id: 'STN-CHN-04',
        name: 'OMR Tech Park Deck',
        region: 'Chennai',
        address: 'Sholinganallur IT Corridor',
        lat: 12.9010,
        lng: 80.2279,
        status: 'Online',
        firmware: 'v2.4.0',
        mapX: 66,
        mapY: 82,
        lastHeartbeat: iso(3),
        connectors: [
          { id: 'C1', type: 'CCS2', maxKw: 180, status: 'Available', currentKw: 0, activeSessionId: null },
          { id: 'C2', type: 'CCS2', maxKw: 180, status: 'Available', currentKw: 0, activeSessionId: null }
        ]
      },
      {
        id: 'STN-BOM-05',
        name: 'BKC Financial Centre',
        region: 'Mumbai',
        address: 'G Block, Bandra Kurla Complex',
        lat: 19.0653,
        lng: 72.8687,
        status: 'Offline',
        firmware: 'v2.2.9',
        mapX: 28,
        mapY: 46,
        lastHeartbeat: iso(95),
        connectors: [
          { id: 'C1', type: 'CCS2', maxKw: 120, status: 'Offline', currentKw: 0, activeSessionId: null },
          { id: 'C2', type: 'Type 2', maxKw: 22, status: 'Offline', currentKw: 0, activeSessionId: null }
        ]
      },
      {
        id: 'STN-DEL-06',
        name: 'Aerocity Express Hub',
        region: 'Delhi',
        address: 'Asset 5, Hospitality District',
        lat: 28.5562,
        lng: 77.1000,
        status: 'Online',
        firmware: 'v2.4.1',
        mapX: 44,
        mapY: 22,
        lastHeartbeat: iso(1),
        connectors: [
          { id: 'C1', type: 'CCS2', maxKw: 240, status: 'Available', currentKw: 0, activeSessionId: null },
          { id: 'C2', type: 'CHAdeMO', maxKw: 60, status: 'Available', currentKw: 0, activeSessionId: null }
        ]
      }
    ],
    sessions: [
      {
        id: 'SES-1001',
        stationId: 'STN-HYD-01',
        stationName: 'HITEC City Cyber Hub',
        connectorId: 'C1',
        connectorType: 'CCS2',
        userId: 'DRV-401 (Aarav R.)',
        status: 'Active',
        kwhDelivered: 24.6,
        currentKw: 84,
        startedAt: iso(28),
        endedAt: null
      },
      {
        id: 'SES-1002',
        stationId: 'STN-BLR-02',
        stationName: 'Indiranagar Metro Plaza',
        connectorId: 'C1',
        connectorType: 'CCS2',
        userId: 'DRV-209 (Sneha K.)',
        status: 'Active',
        kwhDelivered: 31.2,
        currentKw: 112,
        startedAt: iso(19),
        endedAt: null
      },
      {
        id: 'SES-1003',
        stationId: 'STN-VJA-03',
        stationName: 'Benz Circle Highway Hub',
        connectorId: 'C2',
        connectorType: 'Type 2',
        userId: 'DRV-118 (Vikram M.)',
        status: 'Active',
        kwhDelivered: 9.4,
        currentKw: 18,
        startedAt: iso(42),
        endedAt: null
      }
    ],
    commandLogs: [
      { id: 'CMD-101', stationId: 'STN-HYD-01', connectorId: 'C1', command: 'RemoteStartTransaction', status: 'Accepted', createdAt: iso(28) },
      { id: 'CMD-102', stationId: 'STN-BLR-02', connectorId: 'C2', command: 'StatusNotification(Faulted)', status: 'Logged', createdAt: iso(16) }
    ]
  };
}

function createOperationsService({ moduleDir, eventBus }) {
  const store = createModuleStore(moduleDir, seedOperations);

  function getSummary() {
    const data = store.read();
    const connectors = data.stations.flatMap((s) => s.connectors);
    const activeSessions = data.sessions.filter((s) => s.status === 'Active');
    const livePowerKw = connectors.reduce((sum, c) => sum + (Number(c.currentKw) || 0), 0);
    return {
      totalStations: data.stations.length,
      onlineStations: data.stations.filter((s) => s.status === 'Online').length,
      offlineStations: data.stations.filter((s) => s.status === 'Offline').length,
      totalConnectors: connectors.length,
      availableConnectors: connectors.filter((c) => c.status === 'Available').length,
      chargingConnectors: connectors.filter((c) => c.status === 'Charging').length,
      faultedConnectors: connectors.filter((c) => c.status === 'Faulted').length,
      activeSessions: activeSessions.length,
      livePowerKw: Math.round(livePowerKw * 10) / 10
    };
  }

  function listStations(query = {}) {
    const data = store.read();
    let list = data.stations.slice();
    if (query.status && query.status !== 'All') {
      list = list.filter((s) => s.status === query.status || s.connectors.some((c) => c.status === query.status));
    }
    if (query.region && query.region !== 'All') {
      list = list.filter((s) => s.region === query.region);
    }
    if (query.search) {
      const q = query.search.toLowerCase();
      list = list.filter((s) => s.id.toLowerCase().includes(q) || s.name.toLowerCase().includes(q) || s.region.toLowerCase().includes(q));
    }
    return list;
  }

  function getStation(id) {
    const st = store.read().stations.find((s) => s.id === id);
    if (!st) throw new HttpError(404, `Station ${id} not found`);
    return st;
  }

  function createStation(payload) {
    const name = requireString(payload.name, 'name', 2);
    const region = requireString(payload.region, 'region', 2);
    const address = requireString(payload.address || 'Main EV Plaza', 'address', 2);
    const connectorCount = Math.min(Math.max(Number(payload.connectorCount) || 2, 1), 6);
    const maxKw = requireNumber(payload.maxKw || 120, 'maxKw', 7);
    const connectorType = payload.connectorType || 'CCS2';

    const station = {
      id: makeId('STN'),
      name,
      region,
      address,
      lat: Number(payload.lat) || 17.4 + Math.random() * 6,
      lng: Number(payload.lng) || 74.0 + Math.random() * 8,
      status: 'Online',
      firmware: 'v2.4.1',
      mapX: 25 + Math.floor(Math.random() * 55),
      mapY: 20 + Math.floor(Math.random() * 62),
      lastHeartbeat: new Date().toISOString(),
      connectors: Array.from({ length: connectorCount }, (_, i) => ({
        id: `C${i + 1}`,
        type: i === connectorCount - 1 && connectorCount > 1 ? 'Type 2' : connectorType,
        maxKw: i === connectorCount - 1 && connectorCount > 1 ? 22 : maxKw,
        status: 'Available',
        currentKw: 0,
        activeSessionId: null
      }))
    };

    store.update((d) => {
      d.stations.unshift(station);
      d.commandLogs.unshift({
        id: makeId('CMD'),
        stationId: station.id,
        connectorId: '-',
        command: 'BootNotification',
        status: 'Accepted',
        createdAt: station.lastHeartbeat
      });
    });

    eventBus.publish('operations:station.created', { stationId: station.id, name: station.name, region: station.region });
    return station;
  }

  function startSession(stationId, connectorId, payload = {}) {
    const userId = (payload.userId && String(payload.userId).trim()) || `DRV-${Math.floor(100 + Math.random() * 899)} (Guest)`;
    let session;
    store.update((d) => {
      const st = d.stations.find((s) => s.id === stationId);
      if (!st) throw new HttpError(404, `Station ${stationId} not found`);
      if (st.status !== 'Online') throw new HttpError(409, `Station ${stationId} is ${st.status}`);
      const c = st.connectors.find((x) => x.id === connectorId);
      if (!c) throw new HttpError(404, `Connector ${connectorId} not found`);
      if (c.status !== 'Available') throw new HttpError(409, `Connector ${connectorId} is currently ${c.status}`);

      const powerKw = Math.round(c.maxKw * 0.72);
      session = {
        id: makeId('SES'),
        stationId: st.id,
        stationName: st.name,
        connectorId: c.id,
        connectorType: c.type,
        userId,
        status: 'Active',
        kwhDelivered: Number((0.4 + Math.random() * 1.2).toFixed(2)),
        currentKw: powerKw,
        startedAt: new Date().toISOString(),
        endedAt: null
      };
      c.status = 'Charging';
      c.currentKw = powerKw;
      c.activeSessionId = session.id;
      st.lastHeartbeat = session.startedAt;
      d.sessions.unshift(session);
      d.commandLogs.unshift({
        id: makeId('CMD'),
        stationId: st.id,
        connectorId: c.id,
        command: 'RemoteStartTransaction',
        status: 'Accepted',
        createdAt: session.startedAt
      });
    });

    eventBus.publish('operations:session.started', {
      sessionId: session.id,
      stationId: session.stationId,
      stationName: session.stationName,
      connectorId: session.connectorId,
      powerKw: session.currentKw,
      userId: session.userId,
      startedAt: session.startedAt
    });
    return session;
  }

  function stopSession(stationId, connectorId) {
    let completed;
    store.update((d) => {
      const st = d.stations.find((s) => s.id === stationId);
      if (!st) throw new HttpError(404, `Station ${stationId} not found`);
      const c = st.connectors.find((x) => x.id === connectorId);
      if (!c) throw new HttpError(404, `Connector ${connectorId} not found`);
      if (c.status !== 'Charging') throw new HttpError(409, `No active charging session on ${connectorId}`);

      const ses = d.sessions.find((s) => s.id === c.activeSessionId) ||
        d.sessions.find((s) => s.stationId === stationId && s.connectorId === connectorId && s.status === 'Active');
      const endedAt = new Date().toISOString();
      if (ses) {
        const mins = Math.max(5, Math.round((Date.now() - new Date(ses.startedAt).getTime()) / 60000));
        const extraKwh = Math.max(4.5, Number(((c.currentKw || 22) * (Math.min(mins, 45) / 60) * 0.45).toFixed(2)));
        ses.kwhDelivered = Number((ses.kwhDelivered + extraKwh).toFixed(2));
        ses.currentKw = 0;
        ses.status = 'Completed';
        ses.endedAt = endedAt;
        ses.durationMinutes = mins;
        completed = { ...ses };
      } else {
        completed = {
          id: makeId('SES'),
          stationId: st.id,
          stationName: st.name,
          connectorId: c.id,
          connectorType: c.type,
          userId: 'DRV-GUEST',
          status: 'Completed',
          kwhDelivered: 18.5,
          durationMinutes: 24,
          startedAt: new Date(Date.now() - 24 * 60000).toISOString(),
          endedAt
        };
      }
      c.status = 'Available';
      c.currentKw = 0;
      c.activeSessionId = null;
      st.lastHeartbeat = endedAt;
      d.commandLogs.unshift({
        id: makeId('CMD'),
        stationId: st.id,
        connectorId: c.id,
        command: 'RemoteStopTransaction',
        status: 'Accepted',
        createdAt: endedAt
      });
    });

    eventBus.publish('operations:session.stopped', {
      sessionId: completed.id,
      stationId: completed.stationId,
      stationName: completed.stationName,
      connectorId: completed.connectorId,
      connectorType: completed.connectorType,
      userId: completed.userId,
      kwhDelivered: completed.kwhDelivered,
      durationMinutes: completed.durationMinutes || 15,
      startedAt: completed.startedAt,
      endedAt: completed.endedAt
    });
    return completed;
  }

  function triggerFault(stationId, connectorId, payload = {}) {
    const errorCode = payload.errorCode || 'OverCurrentFailure';
    const severity = payload.severity || 'High';
    const message = payload.message || `Connector ${connectorId} reported ${errorCode}`;
    let stationName = '';
    const occurredAt = new Date().toISOString();

    store.update((d) => {
      const st = d.stations.find((s) => s.id === stationId);
      if (!st) throw new HttpError(404, `Station ${stationId} not found`);
      const c = st.connectors.find((x) => x.id === connectorId);
      if (!c) throw new HttpError(404, `Connector ${connectorId} not found`);
      stationName = st.name;
      c.status = 'Faulted';
      c.currentKw = 0;
      c.activeSessionId = null;
      c.faultCode = errorCode;
      d.commandLogs.unshift({
        id: makeId('CMD'),
        stationId: st.id,
        connectorId: c.id,
        command: `StatusNotification(${errorCode})`,
        status: 'Alerted',
        createdAt: occurredAt
      });
    });

    eventBus.publish('operations:connector.faulted', {
      stationId,
      stationName,
      connectorId,
      errorCode,
      severity,
      message,
      occurredAt
    });
    return { stationId, connectorId, status: 'Faulted', errorCode, severity, occurredAt };
  }

  function clearFault(stationId, connectorId) {
    const recoveredAt = new Date().toISOString();
    store.update((d) => {
      const st = d.stations.find((s) => s.id === stationId);
      if (!st) throw new HttpError(404, `Station ${stationId} not found`);
      const c = st.connectors.find((x) => x.id === connectorId);
      if (!c) throw new HttpError(404, `Connector ${connectorId} not found`);
      c.status = 'Available';
      c.currentKw = 0;
      delete c.faultCode;
      st.status = 'Online';
      st.lastHeartbeat = recoveredAt;
      d.commandLogs.unshift({
        id: makeId('CMD'),
        stationId: st.id,
        connectorId: c.id,
        command: 'Reset(Soft)',
        status: 'Accepted',
        createdAt: recoveredAt
      });
    });

    eventBus.publish('operations:connector.recovered', { stationId, connectorId, recoveredAt });
    return { stationId, connectorId, status: 'Available', recoveredAt };
  }

  function rebootStation(stationId) {
    const ts = new Date().toISOString();
    let station;
    store.update((d) => {
      const st = d.stations.find((s) => s.id === stationId);
      if (!st) throw new HttpError(404, `Station ${stationId} not found`);
      st.status = 'Online';
      st.lastHeartbeat = ts;
      st.connectors.forEach((c) => {
        if (c.status === 'Offline') c.status = 'Available';
      });
      d.commandLogs.unshift({
        id: makeId('CMD'),
        stationId: st.id,
        connectorId: 'ALL',
        command: 'Reset(Hard)',
        status: 'Accepted',
        createdAt: ts
      });
      station = { ...st };
    });
    eventBus.publish('operations:station.rebooted', { stationId, timestamp: ts });
    return station;
  }

  function deleteStation(stationId) {
    store.update((d) => {
      const idx = d.stations.findIndex((s) => s.id === stationId);
      if (idx === -1) throw new HttpError(404, `Station ${stationId} not found`);
      d.stations.splice(idx, 1);
    });
    return { deleted: true, stationId };
  }

  return {
    store,
    getSummary,
    listStations,
    getStation,
    createStation,
    deleteStation,
    startSession,
    stopSession,
    triggerFault,
    clearFault,
    rebootStation,
    listSessions: () => store.read().sessions,
    listLogs: () => store.read().commandLogs.slice(0, 40)
  };
}

module.exports = { createOperationsService };
