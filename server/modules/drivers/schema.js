'use strict';

const MEMBERSHIP_TIERS = ['Standard', 'Plus', 'Fleet'];
const RFID_STATUSES = ['Active', 'Blocked'];
const SUPPORT_STATUSES = ['Open', 'Investigating', 'Resolved', 'Refunded'];

function validateDriverInput(input = {}) {
  const errors = [];
  if (typeof input.name !== 'string' || input.name.trim().length < 2) {
    errors.push('name must be at least 2 characters');
  }
  if (typeof input.email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    errors.push('valid email is required');
  }
  if (input.tier && !MEMBERSHIP_TIERS.includes(input.tier)) {
    errors.push(`tier must be one of: ${MEMBERSHIP_TIERS.join(', ')}`);
  }
  if (input.walletBalanceInr !== undefined) {
    const bal = Number(input.walletBalanceInr);
    if (!Number.isFinite(bal) || bal < 0 || bal > 100000) {
      errors.push('walletBalanceInr must be between 0 and 100000');
    }
  }
  return { valid: errors.length === 0, errors };
}

function validateSupportTicket(input = {}) {
  const errors = [];
  if (!input.driverId || typeof input.driverId !== 'string') {
    errors.push('driverId is required');
  }
  if (typeof input.subject !== 'string' || input.subject.trim().length < 3) {
    errors.push('subject must be at least 3 characters');
  }
  if (input.refundAmountInr !== undefined) {
    const amt = Number(input.refundAmountInr);
    if (!Number.isFinite(amt) || amt < 0 || amt > 50000) {
      errors.push('refundAmountInr must be between 0 and 50000');
    }
  }
  return { valid: errors.length === 0, errors };
}

module.exports = {
  MEMBERSHIP_TIERS,
  RFID_STATUSES,
  SUPPORT_STATUSES,
  validateDriverInput,
  validateSupportTicket
};
