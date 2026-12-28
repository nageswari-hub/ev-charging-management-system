'use strict';

const ALLOWED_TRANSITIONS = Object.freeze({
  Available: ['Charging', 'Faulted', 'Offline'],
  Charging: ['Available', 'Faulted', 'Offline'],
  Faulted: ['Available', 'Offline'],
  Offline: ['Available', 'Faulted']
});

function canTransition(fromStatus, toStatus) {
  const allowed = ALLOWED_TRANSITIONS[fromStatus];
  return Array.isArray(allowed) && allowed.includes(toStatus);
}

function assertTransition(fromStatus, toStatus, context = 'connector') {
  if (!canTransition(fromStatus, toStatus)) {
    const err = new Error(`Invalid ${context} transition: ${fromStatus} -> ${toStatus}`);
    err.status = 409;
    throw err;
  }
  return toStatus;
}

module.exports = {
  ALLOWED_TRANSITIONS,
  canTransition,
  assertTransition
};
