// LOCKED manifest mapping the 4 isolated member dashboards.
export const DASHBOARD_REGISTRY = [
  {
    id: 'operations',
    title: 'Live Operations & NOC',
    shortTitle: 'Operations',
    subtitle: 'Real-time station health, connector status, active sessions & remote OCPP controls',
    owner: 'Member 1 · NOC',
    icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>`,
    accent: '#059669',
    loader: () => import('/modules/operations/index.js')
  },
  {
    id: 'billing',
    title: 'Billing, Finance & Tariffs',
    shortTitle: 'Billing & Tariffs',
    subtitle: 'Tariff plans, charge detail records (CDRs), invoicing & revenue collections',
    owner: 'Member 2 · Finance',
    icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/></svg>`,
    accent: '#2563eb',
    loader: () => import('/modules/billing/index.js')
  },
  {
    id: 'maintenance',
    title: 'Maintenance & Diagnostics',
    shortTitle: 'Maintenance',
    subtitle: 'Fault tickets, SLA monitoring, OCPP error catalog & OTA firmware campaigns',
    owner: 'Member 3 · Reliability',
    icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>`,
    accent: '#d97706',
    loader: () => import('/modules/maintenance/index.js')
  },
  {
    id: 'energy',
    title: 'Energy, Load & Analytics',
    shortTitle: 'Energy & Load',
    subtitle: 'Grid capacity limits, dynamic load balancing, TOU schedules & ESG metrics',
    owner: 'Member 4 · Grid',
    icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg>`,
    accent: '#4f46e5',
    loader: () => import('/modules/energy/index.js')
  },
  {
    id: 'fleet',
    title: 'Fleet & Depot Scheduling',
    shortTitle: 'Fleet & Depot',
    subtitle: 'Commercial EV SoC readiness, departure risks & smart depot charge scheduling',
    owner: 'Module 5 · Fleet',
    icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>`,
    accent: '#0e7490',
    loader: () => import('/modules/fleet/index.js')
  },
  {
    id: 'drivers',
    title: 'Drivers, RFID & Support',
    shortTitle: 'Drivers & Support',
    subtitle: 'EV driver accounts, RFID access tags, prepaid wallets & dispute refunds',
    owner: 'Module 6 · CRM',
    icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    accent: '#be123c',
    loader: () => import('/modules/drivers/index.js')
  }
];
