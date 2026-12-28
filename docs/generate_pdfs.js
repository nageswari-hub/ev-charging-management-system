'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const DOCS_DIR = __dirname;
const HTML_DIR = path.join(DOCS_DIR, 'html');
const PDF_DIR = path.join(DOCS_DIR, 'pdfs');

fs.mkdirSync(HTML_DIR, { recursive: true });
fs.mkdirSync(PDF_DIR, { recursive: true });

// Locate Chrome or Edge for crisp headless PDF rendering
function findBrowser() {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Neither Chrome nor Edge found for PDF rendering.');
}

const MEMBERS = [
  {
    id: 'operations',
    num: 1,
    code: 'OPS',
    name: 'Member 1',
    role: 'Operations & OCPP Engineer',
    dashboard: 'Live Operations & NOC Dashboard',
    accent: '#059669',
    accentLight: '#ecfdf5',
    accentBorder: '#a7f3d0',
    pdfFile: 'Member1_Live_Operations_NOC_Dashboard_30PR_Plan.pdf',
    routePrefix: '/api/operations',
    ownedPaths: [
      'server/modules/operations/',
      'public/modules/operations/',
      'tests/operations.test.js',
      'docs/modules/operations/'
    ],
    publishes: [
      'operations:station.created',
      'operations:session.started',
      'operations:session.stopped',
      'operations:connector.faulted',
      'operations:connector.recovered',
      'operations:station.rebooted'
    ],
    consumes: ['(Source producer — no inbound event dependencies)'],
    prs: [
      // Wave 1: Domain & Data
      [1, 'W1', 'Backend', 'feat/ops-pr01-station-schema', 'Define station & connector domain schema', 'server/modules/operations/schema.js', 'PR-00', 'Validates station ID, region, GPS coords, connector types & kW limits'],
      [2, 'W1', 'Backend', 'feat/ops-pr02-seed-dataset', 'Create realistic multi-city seed dataset', 'server/modules/operations/seed.js', 'OPS-PR01', 'Seeds 6 hubs across Hyderabad, Bengaluru, Vijayawada, Chennai, Mumbai & Delhi'],
      [3, 'W1', 'Backend', 'feat/ops-pr03-store-adapter', 'Wire isolated module JSON store adapter', 'server/modules/operations/service.js', 'OPS-PR02', 'Reads/writes exclusively to server/modules/operations/data.json'],
      [4, 'W1', 'Backend', 'feat/ops-pr04-session-state-machine', 'Implement charging session state machine', 'server/modules/operations/stateMachine.js', 'OPS-PR01', 'Enforces valid transitions: Available -> Charging -> Available / Faulted'],
      [5, 'W1', 'Backend', 'feat/ops-pr05-command-audit-log', 'Add OCPP command audit log model', 'server/modules/operations/service.js', 'OPS-PR03', 'Logs BootNotification, RemoteStart/Stop, Reset & StatusNotification'],
      // Wave 2: REST APIs
      [6, 'W2', 'Backend', 'feat/ops-pr06-summary-endpoint', 'Build GET /summary KPI aggregation API', 'server/modules/operations/index.js', 'OPS-PR03', 'Returns total/online/offline stations, connector counts & live kW'],
      [7, 'W2', 'Backend', 'feat/ops-pr07-stations-list-filter', 'Build GET /stations with search & filters', 'server/modules/operations/index.js', 'OPS-PR06', 'Supports query params: search, status, region'],
      [8, 'W2', 'Backend', 'feat/ops-pr08-station-crud-api', 'Build POST/GET/DELETE /stations/:id APIs', 'server/modules/operations/index.js', 'OPS-PR07', 'Provisions new station with auto-generated connectors & 404/400 handling'],
      [9, 'W2', 'Backend', 'feat/ops-pr09-remote-session-api', 'Build connector start & stop session APIs', 'server/modules/operations/index.js', 'OPS-PR04', 'POST .../start and .../stop update state and compute delivered kWh'],
      [10, 'W2', 'Backend', 'feat/ops-pr10-fault-reboot-api', 'Build fault simulation, recover & reboot APIs', 'server/modules/operations/index.js', 'OPS-PR05', 'POST .../fault, .../recover, and /stations/:id/reboot work cleanly'],
      // Wave 3: Frontend Shell & KPIs
      [11, 'W3', 'Frontend', 'feat/ops-pr11-scoped-styles', 'Create scoped .mod-operations CSS theme', 'public/modules/operations/styles.css', 'PR-00', 'All selectors scoped under .mod-operations; zero style bleed'],
      [12, 'W3', 'Frontend', 'feat/ops-pr12-api-client', 'Add operations API client wrapper module', 'public/modules/operations/client.js', 'OPS-PR08', 'Centralizes fetch calls for summary, stations, sessions & logs'],
      [13, 'W3', 'Frontend', 'feat/ops-pr13-kpi-strip-ui', 'Render 5-card NOC KPI summary strip', 'public/modules/operations/index.js', 'OPS-PR12', 'Displays Stations, Active Sessions, Available Guns, Faults & Live kW'],
      [14, 'W3', 'Frontend', 'feat/ops-pr14-station-table-ui', 'Build station directory table component', 'public/modules/operations/index.js', 'OPS-PR13', 'Shows status badge, connector counts, live load & heartbeat timestamp'],
      [15, 'W3', 'Frontend', 'feat/ops-pr15-activity-feed-ui', 'Build OCPP command & alert feed panel', 'public/modules/operations/index.js', 'OPS-PR13', 'Scrollable panel displaying latest 12 command logs with status pills'],
      // Wave 4: Interactive Workflows
      [16, 'W4', 'Frontend', 'feat/ops-pr16-search-filter-bar', 'Wire search, status & region filter bar', 'public/modules/operations/index.js', 'OPS-PR14', 'Filters station directory & map pins dynamically via backend query params'],
      [17, 'W4', 'Frontend', 'feat/ops-pr17-add-station-modal', 'Add "Provision New Station" modal form', 'public/modules/operations/index.js', 'OPS-PR16', 'Submits POST /stations, closes modal, shows toast & refreshes KPIs'],
      [18, 'W4', 'Frontend', 'feat/ops-pr18-connector-panel', 'Build selected station connector deck', 'public/modules/operations/index.js', 'OPS-PR14', 'Displays CCS2/CHAdeMO/Type 2 cards with max/live kW & fault codes'],
      [19, 'W4', 'Frontend', 'feat/ops-pr19-remote-controls-ui', 'Wire Start, Stop & Clear Fault buttons', 'public/modules/operations/index.js', 'OPS-PR18', 'Triggers remote connector APIs with optimistic feedback & error toasts'],
      [20, 'W4', 'Frontend', 'feat/ops-pr20-station-reboot-ui', 'Wire Hard Reboot & Delete Station actions', 'public/modules/operations/index.js', 'OPS-PR18', 'Brings Offline station back online & logs Reset(Hard) command'],
      // Wave 5: Real-Time, Map & Events
      [21, 'W5', 'Frontend', 'feat/ops-pr21-interactive-map', 'Build interactive zone station pin map', 'public/modules/operations/index.js', 'OPS-PR14', 'Color-coded pins (green/red/gray); clicking selects station deck'],
      [22, 'W5', 'Backend', 'feat/ops-pr22-publish-session-events', 'Publish session.started/stopped to EventBus', 'server/modules/operations/service.js', 'OPS-PR09', 'Matches frozen docs/contracts/events-v1.json payload exactly'],
      [23, 'W5', 'Backend', 'feat/ops-pr23-publish-fault-events', 'Publish connector.faulted/recovered events', 'server/modules/operations/service.js', 'OPS-PR10', 'Triggers Maintenance auto-ticket creation without direct import'],
      [24, 'W5', 'Frontend', 'feat/ops-pr24-sse-auto-refresh', 'Subscribe frontend to live SSE events', 'public/modules/operations/index.js', 'OPS-PR22', 'Auto-refreshes NOC view on operations:* events in real time'],
      [25, 'W5', 'Full-Stack', 'feat/ops-pr25-heartbeat-monitor', 'Add stale heartbeat detection indicator', 'server/modules/operations/service.js', 'OPS-PR24', 'Flags chargers silent > 30 mins as Offline warning badge'],
      // Wave 6: Hardening, Tests & Docs
      [26, 'W6', 'Backend', 'feat/ops-pr26-input-validation', 'Harden payload validation & HTTP 409 guards', 'server/modules/operations/service.js', 'OPS-PR10', 'Rejects starting busy connector or stopping idle connector safely'],
      [27, 'W6', 'Testing', 'test/ops-pr27-service-unit-tests', 'Add unit tests for station & session logic', 'tests/operations.test.js', 'OPS-PR26', 'Covers state machine, CRUD, start/stop & fault/recover paths'],
      [28, 'W6', 'Testing', 'test/ops-pr28-api-contract-tests', 'Add REST API & event payload contract tests', 'tests/operations.test.js', 'OPS-PR27', 'Verifies events match events-v1.json schema for Billing/Maint/Energy'],
      [29, 'W6', 'Full-Stack', 'perf/ops-pr29-render-optimization', 'Add query debounce & log pagination cap', 'public/modules/operations/index.js', 'OPS-PR24', 'Keeps map/table smooth with 50+ stations and caps logs at 40 entries'],
      [30, 'W6', 'Docs', 'docs/ops-pr30-runbook-and-openapi', 'Write NOC runbook & OpenAPI endpoint spec', 'docs/modules/operations/README.md', 'OPS-PR28', 'Documents all endpoints, event payloads & operator troubleshooting guide']
    ]
  },
  {
    id: 'billing',
    num: 2,
    code: 'BIL',
    name: 'Member 2',
    role: 'FinTech & Billing Engineer',
    dashboard: 'Billing, Finance & Tariff Dashboard',
    accent: '#2563eb',
    accentLight: '#eff6ff',
    accentBorder: '#bfdbfe',
    pdfFile: 'Member2_Billing_Finance_Tariff_Dashboard_30PR_Plan.pdf',
    routePrefix: '/api/billing',
    ownedPaths: [
      'server/modules/billing/',
      'public/modules/billing/',
      'tests/billing.test.js',
      'docs/modules/billing/'
    ],
    publishes: [
      'billing:cdr.created',
      'billing:invoice.paid'
    ],
    consumes: [
      'operations:session.stopped (auto-generates Pending CDR draft)'
    ],
    prs: [
      // Wave 1: Domain & Data
      [1, 'W1', 'Backend', 'feat/bil-pr01-tariff-schema', 'Define tariff plan & fee schema', 'server/modules/billing/schema.js', 'PR-00', 'Supports ratePerKwh, connectionFee, idleFeePerMin, taxPct & active flag'],
      [2, 'W1', 'Backend', 'feat/bil-pr02-cdr-invoice-schema', 'Define CDR & Invoice entity models', 'server/modules/billing/schema.js', 'BIL-PR01', 'Links CDR -> sessionId and Invoice -> cdrId with status enum'],
      [3, 'W1', 'Backend', 'feat/bil-pr03-seed-financials', 'Seed realistic tariffs, CDRs & invoices', 'server/modules/billing/seed.js', 'BIL-PR02', 'Seeds 4 tariffs, 5 CDRs, 3 invoices & 7-day revenue series'],
      [4, 'W1', 'Backend', 'feat/bil-pr04-pricing-engine', 'Build deterministic tariff & GST calculator', 'server/modules/billing/pricing.js', 'BIL-PR01', 'Computes subtotal, GST/tax & rounded grand total to 2 decimals'],
      [5, 'W1', 'Backend', 'feat/bil-pr05-store-adapter', 'Wire isolated billing JSON data store', 'server/modules/billing/service.js', 'BIL-PR03', 'Persists solely to server/modules/billing/data.json'],
      // Wave 2: REST APIs
      [6, 'W2', 'Backend', 'feat/bil-pr06-summary-api', 'Build GET /summary finance KPI endpoint', 'server/modules/billing/index.js', 'BIL-PR05', 'Returns collected revenue, today gross, kWh billed, pending CDRs & avg'],
      [7, 'W2', 'Backend', 'feat/bil-pr07-revenue-series-api', 'Build GET /revenue-series trend endpoint', 'server/modules/billing/index.js', 'BIL-PR05', 'Returns Mon-Sun gross collection array for SVG bar chart'],
      [8, 'W2', 'Backend', 'feat/bil-pr08-tariff-crud-api', 'Build GET/POST /tariffs & PATCH /toggle', 'server/modules/billing/index.js', 'BIL-PR04', 'Creates new plans and activates/deactivates existing pricing rules'],
      [9, 'W2', 'Backend', 'feat/bil-pr09-cdr-invoice-api', 'Build GET /cdrs & POST /cdrs/:id/invoice', 'server/modules/billing/index.js', 'BIL-PR05', 'Filters CDRs by status/search and blocks duplicate invoice generation (409)'],
      [10, 'W2', 'Backend', 'feat/bil-pr10-payment-csv-api', 'Build invoice status PATCH & CSV export API', 'server/modules/billing/index.js', 'BIL-PR09', 'Supports Paid/Refunded/Failed transitions & RFC-4180 CSV download'],
      // Wave 3: Frontend Shell & KPIs
      [11, 'W3', 'Frontend', 'feat/bil-pr11-scoped-styles', 'Create scoped .mod-billing CSS theme', 'public/modules/billing/styles.css', 'PR-00', 'Defines tariff card grid & rate typography scoped inside .mod-billing'],
      [12, 'W3', 'Frontend', 'feat/bil-pr12-api-client', 'Create billing API client helper module', 'public/modules/billing/client.js', 'BIL-PR08', 'Wraps all /api/billing requests with typed error messages'],
      [13, 'W3', 'Frontend', 'feat/bil-pr13-kpi-strip-ui', 'Render 5-card finance KPI summary strip', 'public/modules/billing/index.js', 'BIL-PR12', 'Shows INR collected, daily gross, kWh billed, pending CDRs & failures'],
      [14, 'W3', 'Frontend', 'feat/bil-pr14-tariff-cards-ui', 'Build responsive tariff plans card grid', 'public/modules/billing/index.js', 'BIL-PR13', 'Displays rate/kWh, connector scope, connection fee, idle fee & GST'],
      [15, 'W3', 'Frontend', 'feat/bil-pr15-cdr-ledger-table', 'Build Charge Detail Records (CDR) table', 'public/modules/billing/index.js', 'BIL-PR13', 'Lists CDR ID, session, station, driver, kWh, tariff & GST-inclusive total'],
      // Wave 4: Interactive Workflows
      [16, 'W4', 'Frontend', 'feat/bil-pr16-create-tariff-modal', 'Add "Create Tariff Plan" modal form', 'public/modules/billing/index.js', 'BIL-PR14', 'Validates numeric rate/GST fields and posts to POST /tariffs'],
      [17, 'W4', 'Frontend', 'feat/bil-pr17-toggle-tariff-action', 'Wire Activate/Deactivate tariff button', 'public/modules/billing/index.js', 'BIL-PR14', 'Updates badge state & persists active flag across reloads'],
      [18, 'W4', 'Frontend', 'feat/bil-pr18-cdr-filter-search', 'Add CDR search & Pending/Invoiced filter', 'public/modules/billing/index.js', 'BIL-PR15', 'Queries GET /cdrs with live filter state'],
      [19, 'W4', 'Frontend', 'feat/bil-pr19-generate-invoice-ui', 'Wire "Generate Invoice" workflow per CDR', 'public/modules/billing/index.js', 'BIL-PR15', 'Transitions CDR to Invoiced and appends new invoice row instantly'],
      [20, 'W4', 'Frontend', 'feat/bil-pr20-invoice-actions-ui', 'Build Invoice Ledger with Paid/Refund btns', 'public/modules/billing/index.js', 'BIL-PR19', 'Marks unpaid/failed as Paid or issues Refund with toast notification'],
      // Wave 5: Charts, Export & Events
      [21, 'W5', 'Frontend', 'feat/bil-pr21-revenue-bar-chart', 'Integrate weekly INR revenue SVG bar chart', 'public/modules/billing/index.js', 'BIL-PR07', 'Uses frozen shared charts.js renderBarChart component'],
      [22, 'W5', 'Frontend', 'feat/bil-pr22-csv-export-button', 'Add one-click "Export CSV" download action', 'public/modules/billing/index.js', 'BIL-PR10', 'Downloads ev-invoices.csv directly from backend endpoint'],
      [23, 'W5', 'Backend', 'feat/bil-pr23-subscribe-session-stop', 'Subscribe to operations:session.stopped', 'server/modules/billing/service.js', 'BIL-PR04', 'Auto-creates Pending CDR using matched active connector tariff'],
      [24, 'W5', 'Backend', 'feat/bil-pr24-publish-billing-events', 'Publish billing:cdr.created & invoice.paid', 'server/modules/billing/service.js', 'BIL-PR23', 'Broadcasts billing lifecycle events to live SSE feed'],
      [25, 'W5', 'Frontend', 'feat/bil-pr25-sse-auto-refresh', 'Auto-refresh billing view on new CDR SSE', 'public/modules/billing/index.js', 'BIL-PR24', 'Updates CDR table & KPIs live whenever a session stops in Operations'],
      // Wave 6: Hardening, Tests & Docs
      [26, 'W6', 'Backend', 'feat/bil-pr26-idempotency-guards', 'Prevent duplicate CDR/Invoice per session', 'server/modules/billing/service.js', 'BIL-PR23', 'Checks existing sessionId/cdrId before insertion; handles edge rounding'],
      [27, 'W6', 'Testing', 'test/bil-pr27-pricing-unit-tests', 'Unit test GST, idle fee & tariff matching', 'tests/billing.test.js', 'BIL-PR26', 'Tests CCS2/Type 2/fallback tariffs and 0% vs 18% GST accuracy'],
      [28, 'W6', 'Testing', 'test/bil-pr28-event-integration-test', 'Test session.stopped -> CDR -> Invoice flow', 'tests/billing.test.js', 'BIL-PR27', 'Verifies full billing pipeline via isolated eventBus mock'],
      [29, 'W6', 'Full-Stack', 'feat/bil-pr29-currency-tax-format', 'Standardize INR formatting & CSV escaping', 'public/modules/billing/index.js', 'BIL-PR22', 'Handles commas/quotes in station names & Indian locale currency format'],
      [30, 'W6', 'Docs', 'docs/bil-pr30-finance-spec-guide', 'Add Billing API, GST & reconciliation docs', 'docs/modules/billing/README.md', 'BIL-PR28', 'Documents tariff priority rules, CDR schema & settlement workflow']
    ]
  },
  {
    id: 'maintenance',
    num: 3,
    code: 'MNT',
    name: 'Member 3',
    role: 'Reliability & Firmware Engineer',
    dashboard: 'Maintenance & Diagnostics Dashboard',
    accent: '#d97706',
    accentLight: '#fffbeb',
    accentBorder: '#fde68a',
    pdfFile: 'Member3_Maintenance_Diagnostics_Dashboard_30PR_Plan.pdf',
    routePrefix: '/api/maintenance',
    ownedPaths: [
      'server/modules/maintenance/',
      'public/modules/maintenance/',
      'tests/maintenance.test.js',
      'docs/modules/maintenance/'
    ],
    publishes: [
      'maintenance:ticket.created',
      'maintenance:ticket.resolved'
    ],
    consumes: [
      'operations:connector.faulted (auto-opens fault ticket)',
      'operations:connector.recovered (tracks recovery note)'
    ],
    prs: [
      // Wave 1: Domain & Data
      [1, 'W1', 'Backend', 'feat/mnt-pr01-ticket-schema', 'Define fault ticket & SLA priority schema', 'server/modules/maintenance/schema.js', 'PR-00', 'Supports severity (Critical/High/Medium/Low), status lifecycle & notes'],
      [2, 'W1', 'Backend', 'feat/mnt-pr02-error-catalog-seed', 'Create OCPP 1.6J/2.0.1 error catalog seed', 'server/modules/maintenance/catalog.js', 'MNT-PR01', 'Maps GroundFailure, OverCurrent, HighTemp, LockFailure, ReaderFailure'],
      [3, 'W1', 'Backend', 'feat/mnt-pr03-firmware-model', 'Define OTA firmware rollout campaign model', 'server/modules/maintenance/schema.js', 'MNT-PR01', 'Tracks model, currentVersion, targetVersion, totalUnits & updatedUnits'],
      [4, 'W1', 'Backend', 'feat/mnt-pr04-seed-tickets', 'Seed initial fault tickets & FW campaigns', 'server/modules/maintenance/seed.js', 'MNT-PR03', 'Seeds 4 tickets across Open/Assigned/In Progress/Resolved + 3 campaigns'],
      [5, 'W1', 'Backend', 'feat/mnt-pr05-store-adapter', 'Wire isolated maintenance JSON store', 'server/modules/maintenance/service.js', 'MNT-PR04', 'Persists solely to server/modules/maintenance/data.json'],
      // Wave 2: REST APIs
      [6, 'W2', 'Backend', 'feat/mnt-pr06-summary-mttr-api', 'Build GET /summary with MTTR & FW %', 'server/modules/maintenance/index.js', 'MNT-PR05', 'Computes open tickets, critical faults, avg MTTR hrs & FW compliance %'],
      [7, 'W2', 'Backend', 'feat/mnt-pr07-tickets-filter-api', 'Build GET /tickets with multi-facet filter', 'server/modules/maintenance/index.js', 'MNT-PR05', 'Supports status, severity & full-text search across ID/station/code'],
      [8, 'W2', 'Backend', 'feat/mnt-pr08-ticket-create-patch', 'Build POST /tickets & PATCH /tickets/:id', 'server/modules/maintenance/index.js', 'MNT-PR07', 'Creates tickets, assigns technician, appends timestamped notes & resolves'],
      [9, 'W2', 'Backend', 'feat/mnt-pr09-error-catalog-api', 'Build GET /error-catalog diagnostics API', 'server/modules/maintenance/index.js', 'MNT-PR02', 'Returns OCPP error codes, subsystem tags & remediation checklists'],
      [10, 'W2', 'Backend', 'feat/mnt-pr10-firmware-rollout-api', 'Build GET /firmware & POST /:id/advance', 'server/modules/maintenance/index.js', 'MNT-PR03', 'Advances rollout in 25% batches until status reaches Completed'],
      // Wave 3: Frontend Shell & KPIs
      [11, 'W3', 'Frontend', 'feat/mnt-pr11-scoped-styles', 'Create scoped .mod-maintenance CSS theme', 'public/modules/maintenance/styles.css', 'PR-00', 'Styles firmware cards & diagnostics items under .mod-maintenance'],
      [12, 'W3', 'Frontend', 'feat/mnt-pr12-api-client', 'Create maintenance API client helper', 'public/modules/maintenance/client.js', 'MNT-PR08', 'Encapsulates /api/maintenance fetch calls and error formatting'],
      [13, 'W3', 'Frontend', 'feat/mnt-pr13-kpi-strip-ui', 'Render 5-card reliability KPI strip', 'public/modules/maintenance/index.js', 'MNT-PR12', 'Displays Open, Critical, In Progress, Resolved/MTTR & FW Compliance'],
      [14, 'W3', 'Frontend', 'feat/mnt-pr14-tickets-table-ui', 'Build fault & maintenance tickets table', 'public/modules/maintenance/index.js', 'MNT-PR13', 'Renders severity/status badges, station/gun, error code & assignee'],
      [15, 'W3', 'Frontend', 'feat/mnt-pr15-error-catalog-ui', 'Build OCPP diagnostics reference panel', 'public/modules/maintenance/index.js', 'MNT-PR13', 'Shows remediation instructions grouped by Electrical/Thermal/HMI'],
      // Wave 4: Interactive Workflows
      [16, 'W4', 'Frontend', 'feat/mnt-pr16-ticket-filters', 'Wire search, severity & status filters', 'public/modules/maintenance/index.js', 'MNT-PR14', 'Dynamically filters ticket queue via backend query params'],
      [17, 'W4', 'Frontend', 'feat/mnt-pr17-new-ticket-modal', 'Add "Create Maintenance Ticket" modal', 'public/modules/maintenance/index.js', 'MNT-PR14', 'Validates stationId/title/errorCode/severity and creates ticket'],
      [18, 'W4', 'Frontend', 'feat/mnt-pr18-assign-tech-modal', 'Add Technician Dispatch & Note modal', 'public/modules/maintenance/index.js', 'MNT-PR14', 'Assigns field tech, adds note & transitions Open -> In Progress'],
      [19, 'W4', 'Frontend', 'feat/mnt-pr19-resolve-ticket-ui', 'Wire one-click Resolve Ticket action', 'public/modules/maintenance/index.js', 'MNT-PR18', 'Marks ticket Resolved, logs resolution time & updates MTTR KPI'],
      [20, 'W4', 'Frontend', 'feat/mnt-pr20-firmware-panel-ui', 'Build OTA firmware tracker & Roll Out btn', 'public/modules/maintenance/index.js', 'MNT-PR10', 'Progress bars turn emerald at 100%; triggers +25% batch rollout'],
      // Wave 5: Event Integration & Real-Time
      [21, 'W5', 'Backend', 'feat/mnt-pr21-subscribe-fault-event', 'Subscribe to operations:connector.faulted', 'server/modules/maintenance/service.js', 'MNT-PR05', 'Auto-creates Open ticket matching frozen events-v1.json payload'],
      [22, 'W5', 'Backend', 'feat/mnt-pr22-subscribe-recover-evt', 'Subscribe to operations:connector.recovered', 'server/modules/maintenance/service.js', 'MNT-PR21', 'Appends recovery note to open ticket for that station/connector'],
      [23, 'W5', 'Backend', 'feat/mnt-pr23-publish-ticket-events', 'Publish ticket.created & ticket.resolved', 'server/modules/maintenance/service.js', 'MNT-PR21', 'Broadcasts maintenance state transitions to SSE subscribers'],
      [24, 'W5', 'Frontend', 'feat/mnt-pr24-sse-auto-refresh', 'Auto-refresh ticket queue on fault SSE', 'public/modules/maintenance/index.js', 'MNT-PR23', 'Shows new auto-generated ticket immediately without manual reload'],
      [25, 'W5', 'Backend', 'feat/mnt-pr25-sla-age-calculation', 'Add ticket SLA aging & breach flag helper', 'server/modules/maintenance/service.js', 'MNT-PR06', 'Flags Critical tickets open > 4h and High tickets open > 12h'],
      // Wave 6: Hardening, Tests & Docs
      [26, 'W6', 'Backend', 'feat/mnt-pr26-transition-validation', 'Validate allowed status & firmware bounds', 'server/modules/maintenance/service.js', 'MNT-PR10', 'Clamps FW updatedUnits <= totalUnits and prevents invalid status strings'],
      [27, 'W6', 'Testing', 'test/mnt-pr27-ticket-unit-tests', 'Add unit tests for ticket CRUD & MTTR math', 'tests/maintenance.test.js', 'MNT-PR26', 'Covers creation, assignment, notes, resolve & MTTR averaging'],
      [28, 'W6', 'Testing', 'test/mnt-pr28-fault-event-tests', 'Test connector.faulted -> auto-ticket flow', 'tests/maintenance.test.js', 'MNT-PR27', 'Verifies zero-import integration via EventBus & payload validation'],
      [29, 'W6', 'Full-Stack', 'feat/mnt-pr29-fw-completion-guard', 'Disable rollout button & sync version tag', 'public/modules/maintenance/index.js', 'MNT-PR20', 'Displays "Up to date" badge once currentVersion === targetVersion'],
      [30, 'W6', 'Docs', 'docs/mnt-pr30-maintenance-playbook', 'Document fault playbook & OTA procedures', 'docs/modules/maintenance/README.md', 'MNT-PR28', 'Includes OCPP troubleshooting matrix, SLA targets & rollback checklist']
    ]
  },
  {
    id: 'energy',
    num: 4,
    code: 'ENG',
    name: 'Member 4',
    role: 'Smart Grid & Analytics Engineer',
    dashboard: 'Energy, Load & Analytics Dashboard',
    accent: '#7c3aed',
    accentLight: '#f5f3ff',
    accentBorder: '#ddd6fe',
    pdfFile: 'Member4_Energy_Load_Analytics_Dashboard_30PR_Plan.pdf',
    routePrefix: '/api/energy',
    ownedPaths: [
      'server/modules/energy/',
      'public/modules/energy/',
      'tests/energy.test.js',
      'docs/modules/energy/'
    ],
    publishes: [
      'energy:load.limit_reached'
    ],
    consumes: [
      'operations:session.started (adds live kW to site load)',
      'operations:session.stopped (reduces load & adds kWh to ESG total)'
    ],
    prs: [
      // Wave 1: Domain & Data
      [1, 'W1', 'Backend', 'feat/eng-pr01-site-capacity-schema', 'Define site grid capacity & DLB schema', 'server/modules/energy/schema.js', 'PR-00', 'Models capacityKw, currentLoadKw, peakTodayKw, reservePct & solarKw'],
      [2, 'W1', 'Backend', 'feat/eng-pr02-tou-rule-schema', 'Define TOU smart charging rule schema', 'server/modules/energy/schema.js', 'ENG-PR01', 'Models window, tier (Off-Peak/Mid-Peak/Peak), maxCapPct & rateNote'],
      [3, 'W1', 'Backend', 'feat/eng-pr03-seed-telemetry', 'Seed 5 site hubs, 24h curve & ESG mix', 'server/modules/energy/seed.js', 'ENG-PR02', 'Seeds realistic Indian hub capacities, load curve & solar/BESS mix'],
      [4, 'W1', 'Backend', 'feat/eng-pr04-esg-calculator', 'Create CO2 offset & trees-equivalent helper', 'server/modules/energy/esg.js', 'ENG-PR01', 'Uses 0.62 kg CO2/kWh ICE delta and 21 kg/tree-year equivalence'],
      [5, 'W1', 'Backend', 'feat/eng-pr05-store-adapter', 'Wire isolated energy JSON data store', 'server/modules/energy/service.js', 'ENG-PR03', 'Persists exclusively to server/modules/energy/data.json'],
      // Wave 2: REST APIs
      [6, 'W2', 'Backend', 'feat/eng-pr06-summary-api', 'Build GET /summary energy KPI endpoint', 'server/modules/energy/index.js', 'ENG-PR05', 'Computes total capacity, current load, headroom %, peak & CO2 saved'],
      [7, 'W2', 'Backend', 'feat/eng-pr07-sites-patch-api', 'Build GET /sites & PATCH /sites/:id APIs', 'server/modules/energy/index.js', 'ENG-PR05', 'Updates capacityKw, reservePct & toggles dlbEnabled safely'],
      [8, 'W2', 'Backend', 'feat/eng-pr08-tou-crud-api', 'Build GET/POST /tou-rules & PATCH /toggle', 'server/modules/energy/index.js', 'ENG-PR02', 'Adds time-of-use throttling schedules and pauses/enables rules'],
      [9, 'W2', 'Backend', 'feat/eng-pr09-load-curve-api', 'Build GET /load-curve 24h telemetry API', 'server/modules/energy/index.js', 'ENG-PR05', 'Returns timestamped load vs grid capacity points for SVG area chart'],
      [10, 'W2', 'Backend', 'feat/eng-pr10-esg-mix-api', 'Build GET /esg energy mix & carbon API', 'server/modules/energy/index.js', 'ENG-PR04', 'Returns solar/BESS/green-grid/standard percentages + summary KPIs'],
      // Wave 3: Frontend Shell & KPIs
      [11, 'W3', 'Frontend', 'feat/eng-pr11-scoped-styles', 'Create scoped .mod-energy CSS theme', 'public/modules/energy/styles.css', 'PR-00', 'Styles ESG pill & TOU list rows scoped inside .mod-energy'],
      [12, 'W3', 'Frontend', 'feat/eng-pr12-api-client', 'Create energy API client helper module', 'public/modules/energy/client.js', 'ENG-PR07', 'Centralizes all /api/energy REST calls & error handling'],
      [13, 'W3', 'Frontend', 'feat/eng-pr13-kpi-strip-ui', 'Render 5-card energy & ESG KPI strip', 'public/modules/energy/index.js', 'ENG-PR12', 'Displays Capacity, Current Load, Peak Demand, Renewable % & CO2 Saved'],
      [14, 'W3', 'Frontend', 'feat/eng-pr14-sites-table-ui', 'Build Site Capacity & DLB gauge table', 'public/modules/energy/index.js', 'ENG-PR13', 'Color-coded utilization bars (violet < 65%, amber < 85%, red >= 85%)'],
      [15, 'W3', 'Frontend', 'feat/eng-pr15-tou-list-ui', 'Build TOU smart charging schedule panel', 'public/modules/energy/index.js', 'ENG-PR13', 'Shows window, tier badge, power cap % & tariff rate note'],
      // Wave 4: Interactive Workflows
      [16, 'W4', 'Frontend', 'feat/eng-pr16-toggle-dlb-action', 'Wire Enable/Disable DLB button per site', 'public/modules/energy/index.js', 'ENG-PR14', 'Persists DLB flag via PATCH /sites/:id & refreshes active count KPI'],
      [17, 'W4', 'Frontend', 'feat/eng-pr17-edit-capacity-modal', 'Add "Edit Grid Capacity (kW)" modal form', 'public/modules/energy/index.js', 'ENG-PR14', 'Validates 20–2000 kW range and recalculates utilization bar'],
      [18, 'W4', 'Frontend', 'feat/eng-pr18-add-tou-modal', 'Add "Add TOU Rule" modal form', 'public/modules/energy/index.js', 'ENG-PR15', 'Creates new peak/mid-peak/off-peak charging cap rule'],
      [19, 'W4', 'Frontend', 'feat/eng-pr19-toggle-tou-action', 'Wire Pause/Enable action on TOU rules', 'public/modules/energy/index.js', 'ENG-PR15', 'Toggles active status badge and persists to energy data.json'],
      [20, 'W4', 'Frontend', 'feat/eng-pr20-esg-summary-card', 'Build ESG Carbon Offset callout panel', 'public/modules/energy/index.js', 'ENG-PR10', 'Shows cumulative CO2 avoided & methodology footnote'],
      // Wave 5: Charts & Event Integration
      [21, 'W5', 'Frontend', 'feat/eng-pr21-load-area-chart', 'Integrate 24h Load vs Capacity SVG chart', 'public/modules/energy/index.js', 'ENG-PR09', 'Uses frozen shared charts.js renderLineAreaChart with red limit line'],
      [22, 'W5', 'Frontend', 'feat/eng-pr22-esg-donut-chart', 'Integrate Renewable Mix SVG donut chart', 'public/modules/energy/index.js', 'ENG-PR10', 'Visualizes Solar, BESS, Green Grid PPA & Standard Grid shares'],
      [23, 'W5', 'Backend', 'feat/eng-pr23-subscribe-session-start', 'Subscribe to operations:session.started', 'server/modules/energy/service.js', 'ENG-PR05', 'Adds live session kW to site load & updates peakTodayKw'],
      [24, 'W5', 'Backend', 'feat/eng-pr24-subscribe-session-stop', 'Subscribe to operations:session.stopped', 'server/modules/energy/service.js', 'ENG-PR23', 'Reduces load & increments cumulativeKwh for live ESG CO2 math'],
      [25, 'W5', 'Backend', 'feat/eng-pr25-publish-load-alert', 'Publish energy:load.limit_reached >= 90%', 'server/modules/energy/service.js', 'ENG-PR23', 'Alerts NOC live SSE feed when site approaches transformer limit'],
      // Wave 6: Hardening, Tests & Docs
      [26, 'W6', 'Backend', 'feat/eng-pr26-dlb-cap-algorithm', 'Add proportional DLB power-sharing helper', 'server/modules/energy/dlb.js', 'ENG-PR25', 'Computes fair per-connector kW cap honoring reserve buffer %'],
      [27, 'W6', 'Testing', 'test/eng-pr27-dlb-esg-unit-tests', 'Unit test DLB caps, headroom & CO2 math', 'tests/energy.test.js', 'ENG-PR26', 'Verifies reserve buffer, cap clamping & renewable share sum = 100%'],
      [28, 'W6', 'Testing', 'test/eng-pr28-event-integration-test', 'Test session start/stop load & alert flow', 'tests/energy.test.js', 'ENG-PR27', 'Verifies 90% threshold publishes energy:load.limit_reached event'],
      [29, 'W6', 'Frontend', 'feat/eng-pr29-sse-live-refresh', 'Auto-refresh charts on session/energy SSE', 'public/modules/energy/index.js', 'ENG-PR25', 'Updates KPIs, gauges & ESG pill dynamically during live charging'],
      [30, 'W6', 'Docs', 'docs/eng-pr30-grid-and-esg-guide', 'Write DLB algorithm & ESG methodology docs', 'docs/modules/energy/README.md', 'ENG-PR28', 'Documents TOU scheduling rules, grid safety limits & carbon factor']
    ]
  }
];

// Programmatically ASSERT zero file overlap across all 4 members!
function verifyZeroMergeConflicts() {
  const ownership = new Map();
  for (const m of MEMBERS) {
    for (const pr of m.prs) {
      const file = pr[5];
      if (ownership.has(file) && ownership.get(file) !== m.id) {
        throw new Error(`MERGE CONFLICT DETECTED on file "${file}" between ${ownership.get(file)} and ${m.id}!`);
      }
      ownership.set(file, m.id);
      const allowed = m.ownedPaths.some((prefix) => file.startsWith(prefix.replace(/\/$/, '')));
      if (!allowed) {
        throw new Error(`OWNERSHIP VIOLATION: ${m.id} PR ${pr[0]} touches "${file}" outside ${m.ownedPaths.join(', ')}`);
      }
    }
    if (m.prs.length !== 30) {
      throw new Error(`${m.name} must have exactly 30 PRs, found ${m.prs.length}`);
    }
  }
  console.log(`VERIFIED: 120 PRs (4 × 30) across ${ownership.size} exclusive files — ZERO overlap & ZERO merge conflicts!`);
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (m) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
}

const WAVE_NAMES = {
  W1: 'Wave 1 · Domain Model, Seed & Store (PR 01–05)',
  W2: 'Wave 2 · REST API Endpoints & Contracts (PR 06–10)',
  W3: 'Wave 3 · Frontend Layout, KPIs & Tables (PR 11–15)',
  W4: 'Wave 4 · Interactive CRUD & Modals (PR 16–20)',
  W5: 'Wave 5 · Real-Time SSE, Charts & Events (PR 21–25)',
  W6: 'Wave 6 · Hardening, Tests & Documentation (PR 26–30)'
};

function layerBadge(layer) {
  const cls = {
    Backend: 'b-be',
    Frontend: 'b-fe',
    'Full-Stack': 'b-fs',
    Testing: 'b-ts',
    Docs: 'b-dc'
  }[layer] || 'b-be';
  return `<span class="badge ${cls}">${esc(layer)}</span>`;
}

function baseCss(accent, accentLight, accentBorder) {
  return `
  @page { size: A4; margin: 14mm 12mm 14mm 12mm; }
  * { box-sizing: border-box; }
  body {
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
    color: #0f172a;
    margin: 0;
    font-size: 9.2pt;
    line-height: 1.4;
    background: #fff;
  }
  .cover {
    border: 1.5px solid ${accentBorder};
    border-top: 8px solid ${accent};
    border-radius: 10px;
    padding: 26px 28px;
    background: linear-gradient(135deg, ${accentLight} 0%, #ffffff 70%);
    margin-bottom: 18px;
  }
  .kicker {
    display: inline-block;
    font-size: 8pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 1px;
    color: ${accent};
    background: #fff;
    border: 1px solid ${accentBorder};
    padding: 3px 9px;
    border-radius: 999px;
    margin-bottom: 10px;
  }
  h1 { margin: 0 0 6px; font-size: 21pt; color: #0f172a; letter-spacing: -0.3px; }
  .subtitle { font-size: 10.5pt; color: #475569; margin: 0 0 16px; }
  .meta-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;
    margin-top: 14px;
  }
  .meta-box {
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 7px;
    padding: 8px 10px;
  }
  .meta-label { font-size: 7pt; text-transform: uppercase; color: #64748b; font-weight: 700; letter-spacing: 0.5px; }
  .meta-val { font-size: 9.5pt; font-weight: 700; color: #0f172a; margin-top: 2px; }
  h2 {
    font-size: 12.5pt;
    color: #0f172a;
    border-bottom: 2px solid ${accent};
    padding-bottom: 4px;
    margin: 18px 0 8px;
    page-break-after: avoid;
  }
  h3 {
    font-size: 9.8pt;
    color: ${accent};
    margin: 12px 0 5px;
    page-break-after: avoid;
  }
  p, li { font-size: 8.8pt; color: #334155; }
  ul { margin: 4px 0 8px 18px; padding: 0; }
  .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 10px; }
  .info-card {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-left: 4px solid ${accent};
    border-radius: 6px;
    padding: 10px 12px;
    break-inside: avoid;
  }
  .info-card h4 { margin: 0 0 5px; font-size: 9pt; color: #0f172a; }
  .mono { font-family: Consolas, 'Courier New', monospace; font-size: 7.4pt; color: #1e293b; }
  table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 12px;
    font-size: 7.8pt;
  }
  th {
    background: #0f172a;
    color: #fff;
    text-align: left;
    padding: 6px 6px;
    font-size: 7.2pt;
    text-transform: uppercase;
    letter-spacing: 0.4px;
  }
  td {
    border-bottom: 1px solid #e2e8f0;
    padding: 5.5px 6px;
    vertical-align: top;
  }
  tr { break-inside: avoid; page-break-inside: avoid; }
  tbody tr:nth-child(even) td { background: #f8fafc; }
  .badge {
    display: inline-block;
    padding: 1.5px 6px;
    border-radius: 999px;
    font-size: 6.8pt;
    font-weight: 700;
    white-space: nowrap;
  }
  .b-be { background: #dbeafe; color: #1e40af; }
  .b-fe { background: #d1fae5; color: #065f46; }
  .b-fs { background: #ede9fe; color: #5b21b6; }
  .b-ts { background: #fef3c7; color: #92400e; }
  .b-dc { background: #e2e8f0; color: #334155; }
  .page-break { page-break-before: always; }
  .flow-box {
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    padding: 12px;
    margin: 10px 0 14px;
    break-inside: avoid;
  }
  .rule-box {
    background: #fef2f2;
    border: 1px solid #fecaca;
    border-left: 4px solid #dc2626;
    border-radius: 6px;
    padding: 9px 12px;
    margin: 10px 0;
    break-inside: avoid;
  }
  .rule-box strong { color: #991b1b; }
  .footer-note {
    margin-top: 14px;
    border-top: 1px solid #e2e8f0;
    padding-top: 6px;
    font-size: 7.4pt;
    color: #64748b;
    display: flex;
    justify-content: space-between;
  }
  .code-block {
    background: #0f172a;
    color: #e2e8f0;
    border-radius: 6px;
    padding: 9px 11px;
    font-family: Consolas, monospace;
    font-size: 7.4pt;
    white-space: pre-wrap;
    margin: 6px 0 10px;
    break-inside: avoid;
  }`;
}

function buildMemberHtml(m) {
  const waves = ['W1', 'W2', 'W3', 'W4', 'W5', 'W6'];
  const waveTables = waves.map((w) => {
    const items = m.prs.filter((p) => p[1] === w);
    return `
      <h3>${WAVE_NAMES[w]}</h3>
      <table>
        <thead>
          <tr>
            <th style="width:9%">PR ID</th>
            <th style="width:9%">Layer</th>
            <th style="width:24%">PR Title & Branch</th>
            <th style="width:21%">Exclusive Owned File</th>
            <th style="width:9%">Depends</th>
            <th style="width:28%">Acceptance Criteria</th>
          </tr>
        </thead>
        <tbody>
          ${items.map(([num, , layer, branch, title, file, dep, ac]) => `
            <tr>
              <td><strong style="color:${m.accent}">${m.code}-PR${String(num).padStart(2, '0')}</strong></td>
              <td>${layerBadge(layer)}</td>
              <td><strong>${esc(title)}</strong><div class="mono" style="color:#64748b;margin-top:2px">${esc(branch)}</div></td>
              <td class="mono">${esc(file)}</td>
              <td class="mono">${esc(dep)}</td>
              <td>${esc(ac)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>`;
  }).join('');

  return `<!DOCTYPE html>
  <html lang="en"><head><meta charset="UTF-8"><title>${esc(m.name)} — ${esc(m.dashboard)}</title>
  <style>${baseCss(m.accent, m.accentLight, m.accentBorder)}</style></head>
  <body>
    <div class="cover">
      <span class="kicker">VoltGrid EV CSMS · 30-PR Individual Delivery Plan</span>
      <h1>${esc(m.name)}: ${esc(m.dashboard)}</h1>
      <p class="subtitle">Full-stack (Backend + Frontend + Store + Tests + Docs) zero-merge-conflict implementation roadmap for <strong>${esc(m.role)}</strong>.</p>
      <div class="meta-grid">
        <div class="meta-box"><div class="meta-label">Total PRs</div><div class="meta-val">30 PRs (6 Waves)</div></div>
        <div class="meta-box"><div class="meta-label">API Prefix</div><div class="meta-val mono" style="font-size:8.5pt">${esc(m.routePrefix)}</div></div>
        <div class="meta-box"><div class="meta-label">Merge Conflicts</div><div class="meta-val" style="color:#059669">0 Guaranteed</div></div>
        <div class="meta-box"><div class="meta-label">Project Path</div><div class="meta-val mono" style="font-size:7.6pt">D:\\ev-charging-management-system</div></div>
      </div>
    </div>

    <h2>1. Strict Ownership Boundary (CODEOWNERS)</h2>
    <div class="two-col">
      <div class="info-card">
        <h4>Directories You Exclusively Own</h4>
        <ul>
          ${m.ownedPaths.map((p) => `<li><span class="mono">${esc(p)}</span></li>`).join('')}
        </ul>
      </div>
      <div class="info-card">
        <h4>Cross-Module Event Contracts (Frozen v1)</h4>
        <div style="font-size:7.8pt;margin-bottom:4px"><strong>Publishes:</strong></div>
        <ul>${m.publishes.map((e) => `<li><span class="mono">${esc(e)}</span></li>`).join('')}</ul>
        <div style="font-size:7.8pt;margin:4px 0 2px"><strong>Consumes:</strong></div>
        <ul>${m.consumes.map((e) => `<li><span class="mono">${esc(e)}</span></li>`).join('')}</ul>
      </div>
    </div>

    <div class="rule-box">
      <strong>HARD ZERO-CONFLICT RULE:</strong> Never modify locked core files (<span class="mono">server/index.js</span>, <span class="mono">server/core/*</span>, <span class="mono">public/index.html</span>, <span class="mono">public/styles/core.css</span>, <span class="mono">public/js/*</span>) or any other member's module directory. Auto-discovery mounts your routes and frontend automatically.
    </div>

    <h2>2. End-to-End Implementation Flow</h2>
    <div class="flow-box">
      <svg viewBox="0 0 740 88" style="width:100%;height:auto;display:block;">
        ${['W1: Schema\n& Store\n(PR 01–05)', 'W2: REST\nAPIs\n(PR 06–10)', 'W3: UI Shell\n& KPIs\n(PR 11–15)', 'W4: CRUD &\nModals\n(PR 16–20)', 'W5: SSE &\nEvents\n(PR 21–25)', 'W6: Tests\n& Docs\n(PR 26–30)'].map((label, i) => {
          const x = 6 + i * 123;
          const lines = label.split('\n');
          return `
            <rect x="${x}" y="12" width="106" height="62" rx="8" fill="${m.accentLight}" stroke="${m.accent}" stroke-width="1.6"/>
            <text x="${x + 53}" y="31" text-anchor="middle" font-size="9" font-weight="700" fill="${m.accent}">${lines[0]}</text>
            <text x="${x + 53}" y="46" text-anchor="middle" font-size="8.6" font-weight="600" fill="#0f172a">${lines[1]}</text>
            <text x="${x + 53}" y="61" text-anchor="middle" font-size="7.5" fill="#64748b">${lines[2]}</text>
            ${i < 5 ? `<line x1="${x + 106}" y1="43" x2="${x + 123}" y2="43" stroke="${m.accent}" stroke-width="2"/><polygon points="${x + 123},43 ${x + 117},39 ${x + 117},47" fill="${m.accent}"/>` : ''}
          `;
        }).join('')}
      </svg>
    </div>

    <h2>3. Daily Git Workflow (Conflict-Free Commands)</h2>
    <div class="code-block">git checkout main && git pull --rebase origin main
git checkout -b feat/${m.code.toLowerCase()}-prXX-short-name
# Edit ONLY files under: ${m.ownedPaths.join('  |  ')}
node tests/smoke.test.js
node tests/${m.id}.test.js   # once added in Wave 6
git add ${m.ownedPaths.join(' ')}
git commit -m "${m.code}-PRXX: concise feature summary"
git push -u origin HEAD      # Open PR -> CI verifies path ownership -> Squash merge!</div>

    <div class="page-break"></div>
    <h2>4. Complete 30-PR Implementation Plan — ${esc(m.dashboard)}</h2>
    <p>Every pull request below is atomic, reviewable in &lt;15 minutes, strictly confined to ${esc(m.name)}'s exclusive directories, and sequenced across 6 sprints/waves from domain schema to automated tests & documentation.</p>
    ${waveTables}

    <h2>5. Definition of Done & Verification Checklist</h2>
    <ul>
      <li><strong>Path Isolation Check:</strong> <span class="mono">git diff --name-only main</span> lists <em>only</em> paths inside your CODEOWNERS boundary.</li>
      <li><strong>API Health:</strong> All endpoints under <span class="mono">${esc(m.routePrefix)}</span> return valid JSON with proper HTTP status codes (200/201/400/404/409).</li>
      <li><strong>CSS Scoping:</strong> Every CSS selector in <span class="mono">public/modules/${m.id}/styles.css</span> starts with <span class="mono">.mod-${m.id}</span>.</li>
      <li><strong>Cross-Module Contract:</strong> Event names & payloads strictly match <span class="mono">docs/contracts/events-v1.json</span>.</li>
      <li><strong>Zero Regression:</strong> <span class="mono">node tests/smoke.test.js</span> and <span class="mono">node tests/${m.id}.test.js</span> pass 100% before merge.</li>
    </ul>

    <div class="footer-note">
      <span>VoltGrid EV Charging Station Management System (CSMS) · ${esc(m.name)} Plan</span>
      <span>Generated 2026-12-28 · Zero-Merge-Conflict Architecture v1.0</span>
    </div>
  </body></html>`;
}

function buildMasterHtml() {
  return `<!DOCTYPE html>
  <html lang="en"><head><meta charset="UTF-8"><title>VoltGrid EV CSMS — Master Architecture & 4-Member Plan</title>
  <style>${baseCss('#0f172a', '#f1f5f9', '#cbd5e1')}</style></head>
  <body>
    <div class="cover">
      <span class="kicker">VoltGrid EV CSMS · Master Engineering Blueprint</span>
      <h1>4-Member Zero-Merge-Conflict Architecture</h1>
      <p class="subtitle">Master coordination guide for <strong>4 dashboards × 30 PRs each = 120 Pull Requests</strong>, built on a modular plugin architecture inside <span class="mono" style="font-size:9pt">D:\\ev-charging-management-system</span>.</p>
      <div class="meta-grid">
        <div class="meta-box"><div class="meta-label">Team Size</div><div class="meta-val">4 Engineers</div></div>
        <div class="meta-box"><div class="meta-label">Total PRs</div><div class="meta-val">120 PRs + PR-00</div></div>
        <div class="meta-box"><div class="meta-label">Conflict Risk</div><div class="meta-val" style="color:#059669">0% (Isolated Paths)</div></div>
        <div class="meta-box"><div class="meta-label">Runtime Stack</div><div class="meta-val">Node.js + Vanilla SPA</div></div>
      </div>
    </div>

    <h2>1. Team Allocation & Exclusive Ownership Matrix</h2>
    <table>
      <thead>
        <tr>
          <th style="width:12%">Member</th>
          <th style="width:24%">Assigned Dashboard</th>
          <th style="width:16%">API Prefix</th>
          <th style="width:28%">Exclusive Owned Paths</th>
          <th style="width:20%">Individual PDF Guide</th>
        </tr>
      </thead>
      <tbody>
        ${MEMBERS.map((m) => `
          <tr>
            <td><strong style="color:${m.accent}">${esc(m.name)}</strong><div style="font-size:7pt;color:#64748b">${esc(m.role)}</div></td>
            <td><strong>${esc(m.dashboard)}</strong></td>
            <td class="mono">${esc(m.routePrefix)}</td>
            <td class="mono">${m.ownedPaths.map(esc).join('<br/>')}</td>
            <td class="mono" style="font-size:6.8pt">${esc(m.pdfFile)}</td>
          </tr>`).join('')}
      </tbody>
    </table>

    <h2>2. How Zero Merge Conflicts Are Mathematically Guaranteed</h2>
    <div class="two-col">
      <div class="info-card">
        <h4>1. Locked Core Shell (PR-00)</h4>
        <p style="margin:0">Shared bootstrap files (<span class="mono">server/index.js</span>, <span class="mono">server/core/*</span>, <span class="mono">public/index.html</span>, <span class="mono">public/styles/core.css</span>, <span class="mono">public/js/*</span>) are created once in PR-00 and frozen via <span class="mono">.github/CODEOWNERS</span>.</p>
      </div>
      <div class="info-card">
        <h4>2. Auto-Discovery Module Loader</h4>
        <p style="margin:0"><span class="mono">server/index.js</span> auto-scans <span class="mono">server/modules/*</span> and mounts each module's routes at <span class="mono">/api/&lt;module&gt;</span>. Members never edit central routing tables.</p>
      </div>
      <div class="info-card">
        <h4>3. Isolated Data Stores & Scoped CSS</h4>
        <p style="margin:0">Each module owns its own <span class="mono">data.json</span> persistence file (or table prefix in SQL) and scopes every CSS rule under <span class="mono">.mod-&lt;module&gt;</span>.</p>
      </div>
      <div class="info-card">
        <h4>4. Contract-First EventBus</h4>
        <p style="margin:0">Zero direct imports between modules! Dashboards react strictly to frozen v1 events in <span class="mono">docs/contracts/events-v1.json</span>.</p>
      </div>
    </div>

    <h2>3. End-to-End Cross-Module Event Flow Diagram</h2>
    <div class="flow-box">
      <svg viewBox="0 0 740 165" style="width:100%;height:auto;display:block;">
        <!-- Member 1 -->
        <rect x="20" y="48" width="195" height="68" rx="10" fill="#ecfdf5" stroke="#059669" stroke-width="2"/>
        <text x="117" y="72" text-anchor="middle" font-size="10" font-weight="700" fill="#065f46">Member 1: Operations / NOC</text>
        <text x="117" y="88" text-anchor="middle" font-size="8" fill="#334155">Stations · Connectors · Remote OCPP</text>
        <text x="117" y="103" text-anchor="middle" font-size="7.5" font-family="Consolas" fill="#059669">/api/operations</text>

        <!-- EventBus -->
        <rect x="285" y="42" width="160" height="80" rx="10" fill="#0f172a"/>
        <text x="365" y="72" text-anchor="middle" font-size="10" font-weight="700" fill="#fff">Frozen Core EventBus</text>
        <text x="365" y="88" text-anchor="middle" font-size="7.5" fill="#94a3b8">+ Real-Time SSE Stream</text>
        <text x="365" y="104" text-anchor="middle" font-size="7" font-family="Consolas" fill="#38bdf8">events-v1.json</text>

        <!-- Member 2 -->
        <rect x="520" y="8" width="200" height="44" rx="8" fill="#eff6ff" stroke="#2563eb" stroke-width="1.8"/>
        <text x="620" y="27" text-anchor="middle" font-size="9.5" font-weight="700" fill="#1e40af">Member 2: Billing & Tariffs</text>
        <text x="620" y="41" text-anchor="middle" font-size="7.4" fill="#334155">Auto-creates CDR on session.stopped</text>

        <!-- Member 3 -->
        <rect x="520" y="61" width="200" height="44" rx="8" fill="#fffbeb" stroke="#d97706" stroke-width="1.8"/>
        <text x="620" y="80" text-anchor="middle" font-size="9.5" font-weight="700" fill="#92400e">Member 3: Maintenance</text>
        <text x="620" y="94" text-anchor="middle" font-size="7.4" fill="#334155">Auto-opens ticket on connector.faulted</text>

        <!-- Member 4 -->
        <rect x="520" y="114" width="200" height="44" rx="8" fill="#f5f3ff" stroke="#7c3aed" stroke-width="1.8"/>
        <text x="620" y="133" text-anchor="middle" font-size="9.5" font-weight="700" fill="#5b21b6">Member 4: Energy & Load</text>
        <text x="620" y="147" text-anchor="middle" font-size="7.4" fill="#334155">Updates kW load, alerts & CO2 offset</text>

        <!-- Arrows -->
        <line x1="215" y1="82" x2="285" y2="82" stroke="#059669" stroke-width="2.2"/>
        <polygon points="285,82 278,78 278,86" fill="#059669"/>
        <text x="250" y="75" text-anchor="middle" font-size="6.8" fill="#065f46">publish()</text>

        <line x1="445" y1="62" x2="520" y2="30" stroke="#2563eb" stroke-width="1.8"/>
        <polygon points="520,30 512,30 516,36" fill="#2563eb"/>
        <line x1="445" y1="82" x2="520" y2="82" stroke="#d97706" stroke-width="1.8"/>
        <polygon points="520,82 513,78 513,86" fill="#d97706"/>
        <line x1="445" y1="102" x2="520" y2="134" stroke="#7c3aed" stroke-width="1.8"/>
        <polygon points="520,134 516,128 512,134" fill="#7c3aed"/>
      </svg>
    </div>

    <h2>4. Parallel 6-Wave Execution Schedule (All 4 Members Simultaneously)</h2>
    <table>
      <thead>
        <tr>
          <th style="width:14%">Wave</th>
          <th style="width:14%">PR Range / Member</th>
          <th style="width:14%">Total PRs Merged</th>
          <th style="width:36%">Deliverable Focus</th>
          <th style="width:22%">Release Gate</th>
        </tr>
      </thead>
      <tbody>
        <tr><td><strong>PR-00 (Day 0)</strong></td><td>Tech Lead</td><td>1 Foundation PR</td><td>Core shell, router, store, EventBus, CODEOWNERS & contracts</td><td>Smoke test green</td></tr>
        <tr><td><strong>Wave 1</strong></td><td>PR 01–05</td><td>20 PRs (4×5)</td><td>Domain schemas, seed datasets, pricing/MTTR/ESG helpers & store</td><td>Isolated seed valid</td></tr>
        <tr><td><strong>Wave 2</strong></td><td>PR 06–10</td><td>20 PRs (4×5)</td><td>REST API routes, filtering, CRUD mutations & error envelopes</td><td>All 4 API suites 200 OK</td></tr>
        <tr><td><strong>Wave 3</strong></td><td>PR 11–15</td><td>20 PRs (4×5)</td><td>Scoped CSS, API clients, 5-card KPI strips & core data tables</td><td>4 dashboards render cleanly</td></tr>
        <tr><td><strong>Wave 4</strong></td><td>PR 16–20</td><td>20 PRs (4×5)</td><td>Modals, filters, remote commands, ticket dispatch & DLB toggles</td><td>Full CRUD UI verified</td></tr>
        <tr><td><strong>Wave 5</strong></td><td>PR 21–25</td><td>20 PRs (4×5)</td><td>SVG maps/charts, CSV export, EventBus pub/sub & SSE live updates</td><td>Cross-module demo passes</td></tr>
        <tr><td><strong>Wave 6</strong></td><td>PR 26–30</td><td>20 PRs (4×5)</td><td>Validation hardening, unit/contract tests, perf tuning & docs</td><td>100% test pass + v1.0 tag</td></tr>
      </tbody>
    </table>

    <h2>5. Project Verification & Quick Start</h2>
    <div class="code-block"># Start server (double-click D:\\ev-charging-management-system\\start.bat OR run):
& "D:\\25-12-2026 DATA\\Downloads\\node.exe" D:\\ev-charging-management-system\\server\\index.js

# Run end-to-end smoke + cross-module integration tests:
& "D:\\25-12-2026 DATA\\Downloads\\node.exe" D:\\ev-charging-management-system\\tests\\smoke.test.js

# Open in browser:
http://localhost:3000/#operations    (Member 1)
http://localhost:3000/#billing       (Member 2)
http://localhost:3000/#maintenance   (Member 3)
http://localhost:3000/#energy        (Member 4)</div>

    <div class="footer-note">
      <span>VoltGrid EV Charging Station Management System (CSMS) · Master Blueprint</span>
      <span>Verified: 120 PRs · Zero File Overlap · 5 PDFs Generated</span>
    </div>
  </body></html>`;
}

function renderPdf(browserExe, htmlPath, pdfPath) {
  const fileUrl = 'file:///' + htmlPath.replace(/\\/g, '/');
  execFileSync(browserExe, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--no-pdf-header-footer',
    `--print-to-pdf=${pdfPath}`,
    fileUrl
  ], { stdio: 'pipe' });
  const stat = fs.statSync(pdfPath);
  console.log(`PDF created: ${path.basename(pdfPath)} (${Math.round(stat.size / 1024)} KB)`);
}

function main() {
  verifyZeroMergeConflicts();
  const browserExe = findBrowser();
  console.log(`Using browser renderer: ${browserExe}`);

  // 1. Master Blueprint PDF
  const masterHtml = path.join(HTML_DIR, '00_Master_Architecture_and_Merge_Free_Plan.html');
  const masterPdf = path.join(PDF_DIR, '00_Master_Architecture_and_Merge_Free_Plan.pdf');
  fs.writeFileSync(masterHtml, buildMasterHtml(), 'utf8');
  renderPdf(browserExe, masterHtml, masterPdf);

  // 2. Individual PDFs for all 4 members
  for (const m of MEMBERS) {
    const htmlPath = path.join(HTML_DIR, m.pdfFile.replace(/\.pdf$/, '.html'));
    const pdfPath = path.join(PDF_DIR, m.pdfFile);
    fs.writeFileSync(htmlPath, buildMemberHtml(m), 'utf8');
    renderPdf(browserExe, htmlPath, pdfPath);
  }

  console.log('\nAll 5 PDFs generated successfully in:', PDF_DIR);
}

main();
