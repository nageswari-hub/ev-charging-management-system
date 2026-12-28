'use strict';

const { HttpError, requireString } = require('../../core/router');

const TICKET_SEVERITIES = Object.freeze(['Critical', 'High', 'Medium', 'Low']);
const TICKET_STATUSES = Object.freeze(['Open', 'Assigned', 'In Progress', 'Resolved']);

const SLA_PRIORITIES = Object.freeze({
  Critical: Object.freeze({ level: 1, responseMinutes: 15, resolutionHours: 4 }),
  High: Object.freeze({ level: 2, responseMinutes: 60, resolutionHours: 12 }),
  Medium: Object.freeze({ level: 3, responseMinutes: 240, resolutionHours: 48 }),
  Low: Object.freeze({ level: 4, responseMinutes: 1440, resolutionHours: 120 })
});

function requireEnum(value, allowed, field) {
  if (!allowed.includes(value)) {
    throw new HttpError(400, `${field} must be one of ${allowed.join(', ')}`);
  }
  return value;
}

function requireIsoTimestamp(value, field) {
  const ts = requireString(value, field);
  if (Number.isNaN(Date.parse(ts))) {
    throw new HttpError(400, `${field} must be a valid ISO timestamp`);
  }
  return ts;
}

function validateNote(note) {
  if (typeof note === 'string') {
    const text = requireString(note, 'note');
    return { text, timestamp: new Date().toISOString() };
  }
  if (!note || typeof note !== 'object') {
    throw new HttpError(400, 'note must be a string or an object with text and timestamp');
  }
  const text = requireString(note.text ?? note.message, 'note.text');
  const rawTimestamp = note.timestamp ?? note.createdAt;
  const timestamp = rawTimestamp !== undefined
    ? requireIsoTimestamp(rawTimestamp, 'note.timestamp')
    : new Date().toISOString();
  return { text, timestamp };
}

function validateTicket(ticket) {
  if (!ticket || typeof ticket !== 'object') {
    throw new HttpError(400, 'ticket must be an object');
  }

  const severity = requireEnum(ticket.severity, TICKET_SEVERITIES, 'severity');
  const status = requireEnum(ticket.status, TICKET_STATUSES, 'status');
  const createdAt = ticket.createdAt !== undefined
    ? requireIsoTimestamp(ticket.createdAt, 'createdAt')
    : new Date().toISOString();
  const resolvedAt = ticket.resolvedAt != null
    ? requireIsoTimestamp(ticket.resolvedAt, 'resolvedAt')
    : null;

  let notes = [];
  if (ticket.notes !== undefined) {
    if (!Array.isArray(ticket.notes)) {
      throw new HttpError(400, 'notes must be an array');
    }
    notes = ticket.notes.map(validateNote);
  }

  return {
    id: requireString(ticket.id, 'id'),
    stationId: requireString(ticket.stationId, 'stationId', 2),
    stationName: ticket.stationName ? requireString(ticket.stationName, 'stationName', 2) : ticket.stationId.trim(),
    connectorId: requireString(ticket.connectorId, 'connectorId'),
    errorCode: requireString(ticket.errorCode, 'errorCode'),
    severity,
    sla: SLA_PRIORITIES[severity],
    status,
    assignee: ticket.assignee ? requireString(ticket.assignee, 'assignee') : 'Unassigned',
    title: requireString(ticket.title, 'title', 3),
    notes,
    createdAt,
    resolvedAt
  };
}

module.exports = {
  TICKET_SEVERITIES,
  TICKET_STATUSES,
  SLA_PRIORITIES,
  validateNote,
  validateTicket
};
