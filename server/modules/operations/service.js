'use strict';

const { createModuleStore } = require('../../core/store');
const { HttpError, requireString, requireNumber, makeId } = require('../../core/router');
const { buildSeedOperations } = require('./seed');
const { validateStationInput } = require('./schema');
const { assertTransition } = require('./stateMachine');

const MAX_COMMAND_LOGS = 100;
const STALE_HEARTBEAT_MINS = 30;

function annotateHeartbeat(station) {
  const diffMins = station.lastHeartbeat
    ? Math.max(0, Math.round((Date.now() - new Date(station.lastHeartbeat).getTime()) / 60000))
    : null;
  return {
    ...station,
    minutesSinceHeartbeat: diffMins,
    isStale: diffMins !== null && diffMins > STALE_HEARTBEAT_MINS
  };
}

function createOperationsService({ moduleDir, eventBus }) {
  const store = createModuleStore(moduleDir, buildSeedOperations);

  function appendCommandLog(data, stationId, connectorId, command, status = 'Accepted', createdAt = new Date().toISOString()) {
    const entry = { id: makeId('CMD'), stationId, connectorId, command, status, createdAt };
    data.commandLogs.unshift(entry);
    if (data.commandLogs.length > MAX_COMMAND_LOGS) data.commandLogs.length = MAX_COMMAND_LOGS;
    return entry;
  }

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
    let list = data.stations.map(annotateHeartbeat);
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
    return annotateHeartbeat(st);
  }

  function createStation(payload) {
    const check = validateStationInput(payload);
    if (!check.valid) throw new HttpError(400, check.errors.join('; '), check.errors);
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
      appendCommandLog(d, station.id, '-', 'BootNotification', 'Accepted', station.lastHeartbeat);
    });

    eventBus.publish('operations:station.created', { stationId: station.id, name: station.name, region: station.region });
    return station;
  }

  function publishSessionStarted(session) {
    eventBus.publish('operations:session.started', {
      sessionId: session.id,
      stationId: session.stationId,
      stationName: session.stationName,
      connectorId: session.connectorId,
      powerKw: Number(session.currentKw) || 0,
      userId: session.userId,
      startedAt: session.startedAt
    });
  }

  function publishSessionStopped(completed) {
    eventBus.publish('operations:session.stopped', {
      sessionId: completed.id,
      stationId: completed.stationId,
      stationName: completed.stationName,
      connectorId: completed.connectorId,
      connectorType: completed.connectorType,
      userId: completed.userId,
      kwhDelivered: Number(completed.kwhDelivered) || 0,
      durationMinutes: Number(completed.durationMinutes) || 15,
      startedAt: completed.startedAt,
      endedAt: completed.endedAt
    });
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
      assertTransition(c.status, 'Charging', `connector ${connectorId}`);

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
      appendCommandLog(d, st.id, c.id, 'RemoteStartTransaction', 'Accepted', session.startedAt);
    });

    publishSessionStarted(session);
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
      assertTransition(c.status, 'Available', `connector ${connectorId}`);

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
      appendCommandLog(d, st.id, c.id, 'RemoteStopTransaction', 'Accepted', endedAt);
    });

    publishSessionStopped(completed);
    return completed;
  }

  function publishConnectorFaulted({ stationId, stationName, connectorId, errorCode, severity, message, occurredAt }) {
    eventBus.publish('operations:connector.faulted', {
      stationId,
      stationName,
      connectorId,
      errorCode,
      severity,
      message,
      occurredAt
    });
  }

  function publishConnectorRecovered({ stationId, connectorId, recoveredAt }) {
    eventBus.publish('operations:connector.recovered', { stationId, connectorId, recoveredAt });
  }

  function triggerFault(stationId, connectorId, payload = {}) {
    const allowedSeverities = ['Critical', 'High', 'Medium', 'Low'];
    const errorCode = payload.errorCode ? String(payload.errorCode).trim() : 'OverCurrentFailure';
    const severity = payload.severity || 'High';
    if (!allowedSeverities.includes(severity)) {
      throw new HttpError(400, `severity must be one of: ${allowedSeverities.join(', ')}`);
    }
    const message = payload.message ? String(payload.message).trim() : `Connector ${connectorId} reported ${errorCode}`;
    let stationName = '';
    const occurredAt = new Date().toISOString();

    store.update((d) => {
      const st = d.stations.find((s) => s.id === stationId);
      if (!st) throw new HttpError(404, `Station ${stationId} not found`);
      const c = st.connectors.find((x) => x.id === connectorId);
      if (!c) throw new HttpError(404, `Connector ${connectorId} not found`);
      if (c.status === 'Faulted') throw new HttpError(409, `Connector ${connectorId} is already Faulted`);
      assertTransition(c.status, 'Faulted', `connector ${connectorId}`);
      stationName = st.name;
      c.status = 'Faulted';
      c.currentKw = 0;
      c.activeSessionId = null;
      c.faultCode = errorCode;
      appendCommandLog(d, st.id, c.id, `StatusNotification(${errorCode})`, 'Alerted', occurredAt);
    });

    publishConnectorFaulted({ stationId, stationName, connectorId, errorCode, severity, message, occurredAt });
    return { stationId, connectorId, status: 'Faulted', errorCode, severity, occurredAt };
  }

  function clearFault(stationId, connectorId) {
    const recoveredAt = new Date().toISOString();
    store.update((d) => {
      const st = d.stations.find((s) => s.id === stationId);
      if (!st) throw new HttpError(404, `Station ${stationId} not found`);
      const c = st.connectors.find((x) => x.id === connectorId);
      if (!c) throw new HttpError(404, `Connector ${connectorId} not found`);
      if (c.status !== 'Faulted' && c.status !== 'Offline') {
        throw new HttpError(409, `Connector ${connectorId} is ${c.status}, not Faulted or Offline`);
      }
      assertTransition(c.status, 'Available', `connector ${connectorId}`);
      c.status = 'Available';
      c.currentKw = 0;
      delete c.faultCode;
      st.status = 'Online';
      st.lastHeartbeat = recoveredAt;
      appendCommandLog(d, st.id, c.id, 'Reset(Soft)', 'Accepted', recoveredAt);
    });

    publishConnectorRecovered({ stationId, connectorId, recoveredAt });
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
      appendCommandLog(d, st.id, 'ALL', 'Reset(Hard)', 'Accepted', ts);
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
