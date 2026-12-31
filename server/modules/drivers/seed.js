'use strict';

function buildSeedDrivers() {
  const iso = (daysAgo) => new Date(Date.now() - daysAgo * 86400000).toISOString();
  return {
    drivers: [
      {
        id: 'DRV-401',
        name: 'Aarav Rao',
        email: 'aarav.rao@voltgrid.demo',
        phone: '+91-98480-11223',
        tier: 'Plus',
        rfidTag: 'RFID-9910-A1',
        rfidStatus: 'Active',
        walletBalanceInr: 1840.5,
        totalSessions: 42,
        totalKwh: 1210,
        favoriteStation: 'HITEC City Cyber Hub',
        joinedAt: iso(110)
      },
      {
        id: 'DRV-209',
        name: 'Sneha Kulkarni',
        email: 'sneha.k@voltgrid.demo',
        phone: '+91-99001-44556',
        tier: 'Fleet',
        rfidTag: 'RFID-9910-B4',
        rfidStatus: 'Active',
        walletBalanceInr: 4200.0,
        totalSessions: 78,
        totalKwh: 2640,
        favoriteStation: 'Indiranagar Metro Plaza',
        joinedAt: iso(165)
      },
      {
        id: 'DRV-118',
        name: 'Vikram Menon',
        email: 'vikram.m@voltgrid.demo',
        phone: '+91-94400-77889',
        tier: 'Standard',
        rfidTag: 'RFID-9910-C2',
        rfidStatus: 'Active',
        walletBalanceInr: 625.0,
        totalSessions: 19,
        totalKwh: 430,
        favoriteStation: 'Benz Circle Highway Hub',
        joinedAt: iso(54)
      },
      {
        id: 'DRV-619',
        name: 'Divya Nair',
        email: 'divya.n@voltgrid.demo',
        phone: '+91-98400-33221',
        tier: 'Plus',
        rfidTag: 'RFID-9910-D8',
        rfidStatus: 'Blocked',
        walletBalanceInr: 95.0,
        totalSessions: 31,
        totalKwh: 890,
        favoriteStation: 'OMR Tech Park Deck',
        joinedAt: iso(88)
      },
      {
        id: 'DRV-512',
        name: 'Arjun Verma',
        email: 'arjun.v@voltgrid.demo',
        phone: '+91-98110-99004',
        tier: 'Standard',
        rfidTag: 'RFID-9910-E5',
        rfidStatus: 'Active',
        walletBalanceInr: 1290.0,
        totalSessions: 27,
        totalKwh: 740,
        favoriteStation: 'Aerocity Express Hub',
        joinedAt: iso(41)
      }
    ],
    transactions: [
      { id: 'TXN-7001', driverId: 'DRV-401', type: 'Top-Up', amountInr: 1500, note: 'UPI wallet reload', createdAt: iso(2) },
      { id: 'TXN-7002', driverId: 'DRV-209', type: 'Charge', amountInr: -840, note: 'Session SES-1002 debit', createdAt: iso(1) },
      { id: 'TXN-7003', driverId: 'DRV-619', type: 'Refund', amountInr: 220, note: 'Interrupted session credit', createdAt: iso(3) }
    ],
    supportTickets: [
      {
        id: 'SUP-401',
        driverId: 'DRV-619',
        driverName: 'Divya Nair',
        subject: 'Double debit alert on failed wallet retry',
        category: 'Billing',
        refundAmountInr: 220,
        status: 'Investigating',
        createdAt: iso(1)
      },
      {
        id: 'SUP-402',
        driverId: 'DRV-118',
        driverName: 'Vikram Menon',
        subject: 'RFID tap delay at Benz Circle C2',
        category: 'RFID / Hardware',
        refundAmountInr: 0,
        status: 'Open',
        createdAt: iso(0)
      }
    ]
  };
}

module.exports = { buildSeedDrivers };
