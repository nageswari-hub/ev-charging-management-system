# Driver Portal, RFID & Customer Support Dashboard

API Prefix: `/api/drivers`  
Exclusive Paths: `server/modules/drivers/`, `public/modules/drivers/`, `tests/drivers.test.js`, `docs/modules/drivers/`

## Features
- Driver account directory with `Standard` / `Plus` / `Fleet` tiers & RFID issuance/blocking
- Prepaid wallet reload & transaction ledger (`Top-Up`, `Charge`, `Refund`)
- Support dispute tickets with automatic wallet refund credit on **`Refunded`** status
- EventBus integration (`operations:session.stopped`) updating lifetime sessions & kWh
