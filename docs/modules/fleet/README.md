# Fleet Management & Depot Scheduling Dashboard

API Prefix: `/api/fleet`  
Exclusive Paths: `server/modules/fleet/`, `public/modules/fleet/`, `tests/fleet.test.js`, `docs/modules/fleet/`

## Features
- Commercial EV fleet vehicle directory (`Bus`, `Van`, `SUV`, `Sedan`, `Truck`)
- Departure-aware charge readiness calculator (`Ready`, `On Track`, `Tight`, `At Risk`)
- Proportional **Smart Depot Charge Scheduler** respecting site kW limits & priority weights
- Live SoC progress bars, SVG chart, CSV export & `operations:session.stopped` energy cost attribution
