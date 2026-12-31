## Summary
- PR ID (e.g., `OPS-PRXX`, `BIL-PRXX`, `MNT-PRXX`, `ENG-PRXX`):
- Short description of changes:

## Ownership & Zero-Conflict Checklist
- [ ] Only modified files inside my assigned module boundary (see `.github/CODEOWNERS`)
- [ ] Did NOT modify locked core files (`server/index.js`, `server/core/*`, `public/index.html`, `public/js/*`, `public/styles/core.css`)
- [ ] Cross-module events match frozen `docs/contracts/events-v1.json`
- [ ] CSS selectors are scoped under `.mod-<module>`

## Verification
- [ ] `npm run check` passes
- [ ] `npm test` passes (all 5 suites green)
