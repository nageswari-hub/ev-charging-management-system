# Contributing to VoltGrid EV CSMS

This repository follows a strict **zero-merge-conflict modular architecture** across 4 role-based dashboards.

## Module Ownership

| Member | Dashboard | Exclusive Directories |
|---|---|---|
| Member 1 | Live Operations & NOC | `server/modules/operations/`, `public/modules/operations/`, `tests/operations.test.js`, `docs/modules/operations/` |
| Member 2 | Billing, Finance & Tariffs | `server/modules/billing/`, `public/modules/billing/`, `tests/billing.test.js`, `docs/modules/billing/` |
| Member 3 | Maintenance & Diagnostics | `server/modules/maintenance/`, `public/modules/maintenance/`, `tests/maintenance.test.js`, `docs/modules/maintenance/` |
| Member 4 | Energy, Load & Analytics | `server/modules/energy/`, `public/modules/energy/`, `tests/energy.test.js`, `docs/modules/energy/` |

## Workflow

1. Sync `main`: `git fetch origin main`
2. Branch from `origin/main`: `git checkout -b feat/<code-prXX-short-name> origin/main`
3. Edit only files inside your exclusive ownership paths.
4. Run checks before opening a PR:
   ```bash
   npm run check
   npm test
   ```
5. Open a PR targeting `main` and complete the PR template checklist.

## Cross-Module Communication

Modules must **never** import another module's internal service files. Communicate strictly via the frozen `eventBus` contracts in `docs/contracts/events-v1.json`.
