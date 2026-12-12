# Test Report

## Previous recorded successful run

The project's last recorded successful full backend run was **102 tests across 12 suites**. The last available ignored coverage artifact, `backend/coverage/coverage-summary.json`, reports:

- Statements: 99.30%
- Branches: 93.77%
- Functions: 100%
- Lines: 99.30%

These are previous successful results; they were not reproduced during this documentation audit.

## Verification during the 2026-12-12 documentation audit

| Command | Result |
|---|---|
| `npm --prefix backend run test:unit` | Passed: 38 tests across 7 suites |
| `npm --prefix backend run test:coverage` | Could not complete: integration suites could not connect to `127.0.0.1:27017` (`MongooseServerSelectionError`, `ETIMEDOUT`) |
| `npm --prefix frontend test` | Passed: 8 tests |
| `npm --prefix frontend run lint` | Passed |
| `npm --prefix frontend run build` | Passed |
| `npm --prefix backend run lint` | Passed |
| `git diff --check` | Passed after documentation edits |

The integration safety guard required the configured test URI and did not fall back to the development URI. The local MongoDB service was unavailable, so integration and full-suite results remain unverified in this audit. Start the disposable test database, confirm its database name differs from `MONGODB_URI`, then run:

```powershell
npm --prefix backend run test:integration
npm --prefix backend run test:coverage
npm --prefix backend run lint
```

Frontend automated tests currently exercise plain JavaScript helpers for booking totals, ticket quantity options, booking time boundaries, discovery state, and session expiry. They do not render React components or replace manual browser testing.
