'use strict';

const { validateTariffPlan, validateCdr, validateInvoice } = require('./schema');

function seedBilling() {
  const now = Date.now();
  const daysAgo = (days) => new Date(now - days * 86400000).toISOString();

  const tariffs = [
    { id: 'TRF-DC', name: 'DC Fast Standard', connectorType: 'CCS2', ratePerKwh: 18.5, connectionFee: 20, idleFeePerMin: 2.5, taxPct: 18, active: true },
    { id: 'TRF-AC', name: 'AC Workplace', connectorType: 'Type 2', ratePerKwh: 11, connectionFee: 10, idleFeePerMin: 1, taxPct: 18, active: true },
    { id: 'TRF-PEAK', name: 'Highway Express', connectorType: 'CCS2', ratePerKwh: 23, connectionFee: 30, idleFeePerMin: 4, taxPct: 18, active: true },
    { id: 'TRF-NIGHT', name: 'Overnight Saver', connectorType: 'Type 2', ratePerKwh: 9.5, connectionFee: 0, idleFeePerMin: 0.5, taxPct: 18, active: false }
  ].map(validateTariffPlan);

  const cdrs = [
    { id: 'CDR-801', sessionId: 'SES-991', tariffId: 'TRF-DC', energyKwh: 38.4, subtotal: 730.4, taxAmount: 131.47, totalAmount: 861.87, status: 'Invoiced' },
    { id: 'CDR-802', sessionId: 'SES-992', tariffId: 'TRF-PEAK', energyKwh: 42.1, subtotal: 998.3, taxAmount: 179.69, totalAmount: 1177.99, status: 'Invoiced' },
    { id: 'CDR-803', sessionId: 'SES-993', tariffId: 'TRF-AC', energyKwh: 16.8, subtotal: 194.8, taxAmount: 35.06, totalAmount: 229.86, status: 'Pending' },
    { id: 'CDR-804', sessionId: 'SES-994', tariffId: 'TRF-NIGHT', energyKwh: 24.6, subtotal: 233.7, taxAmount: 42.07, totalAmount: 275.77, status: 'Invoiced' },
    { id: 'CDR-805', sessionId: 'SES-995', tariffId: 'TRF-DC', energyKwh: 29.5, subtotal: 565.75, taxAmount: 101.84, totalAmount: 667.59, status: 'Pending' }
  ].map(validateCdr);

  const invoices = [
    { id: 'INV-5001', cdrId: 'CDR-801', amount: 861.87, status: 'Unpaid', createdAt: daysAgo(0) },
    { id: 'INV-5002', cdrId: 'CDR-802', amount: 1177.99, status: 'Paid', createdAt: daysAgo(1) },
    { id: 'INV-5003', cdrId: 'CDR-804', amount: 275.77, status: 'Paid', createdAt: daysAgo(3) }
  ].map(validateInvoice);

  // Network-wide daily revenue in INR, including sessions outside this sample.
  const revenueSeries = [4820, 5640, 5180, 6695.77, 7420, 8297.99, 6890].map((amount, index) => ({
    label: new Date(daysAgo(6 - index)).toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'Asia/Kolkata' }),
    amount
  }));

  return { tariffs, cdrs, invoices, revenueSeries };
}

module.exports = { seedBilling };
