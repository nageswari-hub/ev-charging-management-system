// LOCKED manifest mapping the 4 isolated member dashboards.
export const DASHBOARD_REGISTRY = [
  {
    id: 'operations',
    title: 'Live Operations & NOC',
    shortTitle: 'Operations / NOC',
    subtitle: 'Real-time station map, connector health, active sessions & remote OCPP commands',
    owner: 'Member 1',
    icon: '🛰️',
    accent: '#10b981',
    loader: () => import('/modules/operations/index.js')
  },
  {
    id: 'billing',
    title: 'Billing, Finance & Tariffs',
    shortTitle: 'Billing & Tariffs',
    subtitle: 'Tariff plans, auto-generated CDRs, invoices, payment statuses & revenue charts',
    owner: 'Member 2',
    icon: '💳',
    accent: '#3b82f6',
    loader: () => import('/modules/billing/index.js')
  },
  {
    id: 'maintenance',
    title: 'Maintenance & Diagnostics',
    shortTitle: 'Maintenance',
    subtitle: 'OCPP fault tickets, technician dispatch, error catalog & firmware rollouts',
    owner: 'Member 3',
    icon: '🛠️',
    accent: '#f59e0b',
    loader: () => import('/modules/maintenance/index.js')
  },
  {
    id: 'energy',
    title: 'Energy, Load & Analytics',
    shortTitle: 'Energy & Load',
    subtitle: 'Site grid capacity, dynamic load balancing, TOU rules & ESG carbon metrics',
    owner: 'Member 4',
    icon: '⚡',
    accent: '#8b5cf6',
    loader: () => import('/modules/energy/index.js')
  }
];
