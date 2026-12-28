'use strict';

function buildSeedOperations() {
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
      { id: 'SES-1001', stationId: 'STN-HYD-01', stationName: 'HITEC City Cyber Hub', connectorId: 'C1', connectorType: 'CCS2', userId: 'DRV-401 (Aarav R.)', status: 'Active', kwhDelivered: 24.6, currentKw: 84, startedAt: iso(28), endedAt: null },
      { id: 'SES-1002', stationId: 'STN-BLR-02', stationName: 'Indiranagar Metro Plaza', connectorId: 'C1', connectorType: 'CCS2', userId: 'DRV-209 (Sneha K.)', status: 'Active', kwhDelivered: 31.2, currentKw: 112, startedAt: iso(19), endedAt: null },
      { id: 'SES-1003', stationId: 'STN-VJA-03', stationName: 'Benz Circle Highway Hub', connectorId: 'C2', connectorType: 'Type 2', userId: 'DRV-118 (Vikram M.)', status: 'Active', kwhDelivered: 9.4, currentKw: 18, startedAt: iso(42), endedAt: null }
    ],
    commandLogs: [
      { id: 'CMD-101', stationId: 'STN-HYD-01', connectorId: 'C1', command: 'RemoteStartTransaction', status: 'Accepted', createdAt: iso(28) },
      { id: 'CMD-102', stationId: 'STN-BLR-02', connectorId: 'C2', command: 'StatusNotification(Faulted)', status: 'Logged', createdAt: iso(16) }
    ]
  };
}

module.exports = { buildSeedOperations };
