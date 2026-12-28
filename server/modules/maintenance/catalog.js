'use strict';

const ERROR_CATALOG = Object.freeze([
  Object.freeze({
    code: 'GroundFailure',
    title: 'Ground / Earth Fault Detected',
    subsystem: 'Electrical',
    severity: 'Critical',
    description: 'Residual current or earth leakage exceeded the safe operating threshold, triggering protective isolation.',
    checklist: Object.freeze([
      'Isolate the charger breaker and verify safe lock-out/tag-out.',
      'Measure earth resistance and confirm it is below 5 ohms.',
      'Inspect the RCD/GFCI module and cable insulation for moisture or damage.',
      'Reset the breaker and run a self-test before returning to service.'
    ])
  }),
  Object.freeze({
    code: 'OverCurrent',
    title: 'Over-Current Protection Tripped',
    subsystem: 'Power Module',
    severity: 'High',
    description: 'Output current exceeded the rated connector or power module limit during a charging session.',
    checklist: Object.freeze([
      'Inspect DC contactor contacts for welding or arcing signs.',
      'Check vehicle inlet and connector pins for debris or damage.',
      'Verify power module current calibration and soft limits.',
      'Clear the fault and monitor the next session under load.'
    ])
  }),
  Object.freeze({
    code: 'HighTemp',
    title: 'Over-Temperature Warning',
    subsystem: 'Thermal',
    severity: 'Medium',
    description: 'Internal cabinet, power module, or connector temperature crossed the safe operating threshold.',
    checklist: Object.freeze([
      'Clean intake and exhaust dust filters.',
      'Verify cooling fan RPM and airflow obstructions.',
      'Derate output power until internal temperature stabilizes.',
      'Inspect thermal sensors and heatsink mounting.'
    ])
  }),
  Object.freeze({
    code: 'LockFailure',
    title: 'Connector Lock / Latch Failure',
    subsystem: 'Mechanical',
    severity: 'Medium',
    description: 'The connector locking actuator failed to engage or release properly.',
    checklist: Object.freeze([
      'Send a remote UnlockConnector command via OCPP.',
      'Inspect the connector latch and solenoid actuator for debris or wear.',
      'Test manual release and verify micro-switch feedback.',
      'Replace the lock actuator assembly if the fault persists.'
    ])
  }),
  Object.freeze({
    code: 'ReaderFailure',
    title: 'RFID / Card Reader Failure',
    subsystem: 'RFID / HMI',
    severity: 'Low',
    description: 'The RFID/NFC reader stopped responding or failed to read driver authentication cards.',
    checklist: Object.freeze([
      'Restart the HMI / reader service remotely.',
      'Test authentication using a known-good master service card.',
      'Check internal ribbon/USB cable connections to the reader.',
      'Replace the RFID antenna module if unresponsive.'
    ])
  })
]);

function getErrorByCode(code) {
  return ERROR_CATALOG.find((entry) => entry.code === code) || null;
}

module.exports = {
  ERROR_CATALOG,
  getErrorByCode
};
