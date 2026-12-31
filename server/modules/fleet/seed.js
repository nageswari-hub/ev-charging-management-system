'use strict';

function buildSeedFleet() {
  const inHours = (h) => new Date(Date.now() + h * 3600000).toISOString();
  return {
    vehicles: [
      {
        id: 'FLT-101',
        name: 'Metro Express Bus #01',
        plate: 'TS-09-EV-1011',
        type: 'Bus',
        depotId: 'STN-HYD-01',
        depotName: 'HITEC City Cyber Hub',
        driverName: 'Prakash R.',
        batteryKwh: 320,
        currentSocPct: 42,
        targetSocPct: 90,
        status: 'Charging',
        priority: 'Urgent',
        departureAt: inHours(2.5),
        maxChargeKw: 120,
        totalKwhUsed: 1840,
        totalCostInr: 25760
      },
      {
        id: 'FLT-102',
        name: 'Cargo Van Alpha',
        plate: 'KA-01-EV-4420',
        type: 'Van',
        depotId: 'STN-BLR-02',
        depotName: 'Indiranagar Metro Plaza',
        driverName: 'Deepak S.',
        batteryKwh: 75,
        currentSocPct: 88,
        targetSocPct: 90,
        status: 'Ready',
        priority: 'Standard',
        departureAt: inHours(4),
        maxChargeKw: 50,
        totalKwhUsed: 620,
        totalCostInr: 8680
      },
      {
        id: 'FLT-103',
        name: 'Airport Shuttle SUV',
        plate: 'DL-03-EV-8891',
        type: 'SUV',
        depotId: 'STN-DEL-06',
        depotName: 'Aerocity Express Hub',
        driverName: 'Neha G.',
        batteryKwh: 82,
        currentSocPct: 24,
        targetSocPct: 85,
        status: 'Parked',
        priority: 'Urgent',
        departureAt: inHours(1.2),
        maxChargeKw: 60,
        totalKwhUsed: 910,
        totalCostInr: 13650
      },
      {
        id: 'FLT-104',
        name: 'City Delivery Truck',
        plate: 'AP-16-EV-2205',
        type: 'Truck',
        depotId: 'STN-VJA-03',
        depotName: 'Benz Circle Highway Hub',
        driverName: 'Manoj K.',
        batteryKwh: 190,
        currentSocPct: 61,
        targetSocPct: 95,
        status: 'Charging',
        priority: 'Standard',
        departureAt: inHours(5),
        maxChargeKw: 60,
        totalKwhUsed: 1120,
        totalCostInr: 15680
      },
      {
        id: 'FLT-105',
        name: 'Corporate Sedan #07',
        plate: 'TN-07-EV-5519',
        type: 'Sedan',
        depotId: 'STN-CHN-04',
        depotName: 'OMR Tech Park Deck',
        driverName: 'Karthik V.',
        batteryKwh: 62,
        currentSocPct: 94,
        targetSocPct: 90,
        status: 'Ready',
        priority: 'Eco',
        departureAt: inHours(8),
        maxChargeKw: 22,
        totalKwhUsed: 430,
        totalCostInr: 4730
      },
      {
        id: 'FLT-106',
        name: 'Night Cargo Van #04',
        plate: 'MH-02-EV-3108',
        type: 'Van',
        depotId: 'STN-BOM-05',
        depotName: 'BKC Financial Centre',
        driverName: 'Unassigned',
        batteryKwh: 75,
        currentSocPct: 31,
        targetSocPct: 95,
        status: 'Maintenance',
        priority: 'Eco',
        departureAt: inHours(12),
        maxChargeKw: 50,
        totalKwhUsed: 540,
        totalCostInr: 7560
      }
    ],
    schedules: [
      {
        id: 'SCH-01',
        vehicleId: 'FLT-101',
        depotId: 'STN-HYD-01',
        targetSocPct: 90,
        recommendedKw: 65,
        estimatedMinutes: 142,
        risk: 'On Track',
        createdAt: new Date().toISOString()
      }
    ]
  };
}

module.exports = { buildSeedFleet };
