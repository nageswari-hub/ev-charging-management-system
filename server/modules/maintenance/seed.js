'use strict';

const { validateTicket, validateFirmwareRollout } = require('./schema');
const { ERROR_CATALOG } = require('./catalog');

function seedMaintenance() {
  const now = Date.now();
  const hrsAgo = (hrs) => new Date(now - hrs * 3600000).toISOString();

  const tickets = [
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
      notes: [
        { text: 'Automated OCPP StatusNotification received.', timestamp: hrsAgo(2) }
      ],
      createdAt: hrsAgo(2),
      resolvedAt: null
    },
    {
      id: 'TKT-302',
      stationId: 'STN-BOM-05',
      stationName: 'BKC Financial Centre',
      connectorId: 'ALL',
      errorCode: 'OverCurrent',
      severity: 'High',
      status: 'In Progress',
      assignee: 'Ravi K.',
      title: 'DC contactor over-current trip during peak load',
      notes: [
        { text: 'Dispatched field tech with replacement contactor kit.', timestamp: hrsAgo(5) }
      ],
      createdAt: hrsAgo(6),
      resolvedAt: null
    },
    {
      id: 'TKT-303',
      stationId: 'STN-VJA-03',
      stationName: 'Benz Circle Highway Hub',
      connectorId: 'C1',
      errorCode: 'LockFailure',
      severity: 'Medium',
      status: 'Assigned',
      assignee: 'Ananya T.',
      title: 'Intermittent latch release on CCS2 connector',
      notes: [
        { text: 'Scheduled actuator inspection during low load window.', timestamp: hrsAgo(12) }
      ],
      createdAt: hrsAgo(14),
      resolvedAt: null
    },
    {
      id: 'TKT-304',
      stationId: 'STN-HYD-01',
      stationName: 'HITEC City Cyber Hub',
      connectorId: 'C3',
      errorCode: 'HighTemp',
      severity: 'Low',
      status: 'Resolved',
      assignee: 'Suresh B.',
      title: 'Cabinet intake dust filter warning',
      notes: [
        { text: 'Replaced dust filter; thermals back to 38C.', timestamp: hrsAgo(32) }
      ],
      createdAt: hrsAgo(36),
      resolvedAt: hrsAgo(32)
    }
  ].map(validateTicket);

  const firmwareRollouts = [
    {
      id: 'FW-241',
      model: 'HyperCharge DC-150',
      currentVersion: 'v2.4.0',
      targetVersion: 'v2.4.1',
      totalUnits: 24,
      updatedUnits: 18,
      status: 'In Progress'
    },
    {
      id: 'FW-238',
      model: 'VoltCube DC-60',
      currentVersion: 'v2.3.8',
      targetVersion: 'v2.4.1',
      totalUnits: 14,
      updatedUnits: 0,
      status: 'Pending'
    },
    {
      id: 'FW-240',
      model: 'EcoAC Wallbox-22',
      currentVersion: 'v2.4.1',
      targetVersion: 'v2.4.1',
      totalUnits: 32,
      updatedUnits: 32,
      status: 'Completed'
    }
  ].map(validateFirmwareRollout);

  return {
    tickets,
    errorCatalog: ERROR_CATALOG.map((entry) => ({ ...entry, checklist: [...entry.checklist] })),
    firmwareRollouts
  };
}

module.exports = { seedMaintenance };
