# Test Report

## Humanization review: results before documentation edits — 2026-12-12

The worktree was clean at commit `4545f8c`. I ran the existing checks before editing any files. Database tests used a fresh disposable MongoDB instance with the database `gather_humanize_baseline_test`; its name differed from the development database, and the safety preflight passed.

| Command | Result before edits |
|---|---|
| `npm --prefix backend run test:unit` | Passed: 38 tests across 7 suites |
| `npm --prefix backend run test:integration` | Passed: 65 tests across 5 suites |
| `npm --prefix backend run test:coverage` | Passed: 103 tests across 12 suites |
| `npm --prefix backend run lint` | Passed |
| `npm --prefix frontend test` | Passed: 8 tests |
| `npm --prefix frontend run lint` | Passed |
| `npm --prefix frontend run build` | Passed |

Coverage before edits was 99.30% statements, 93.77% branches, 100% functions, and 99.30% lines.

## Humanization review: results after documentation edits — 2026-12-13

The after-edit checks used a fresh disposable MongoDB instance and the database `gather_humanize_after_test`, which was separate from the development database. No source code, test files, or test configuration changed during this review.

| Command | Result after edits |
|---|---|
| `npm --prefix backend run test:unit` | Passed: 38 tests across 7 suites |
| `npm --prefix backend run test:integration` | Passed: 65 tests across 5 suites |
| `npm --prefix backend run test:coverage` | Passed: 103 tests across 12 suites |
| `npm --prefix backend run lint` | Passed |
| `npm --prefix frontend test` | Passed: 8 tests |
| `npm --prefix frontend run lint` | Passed |
| `npm --prefix frontend run build` | Passed |
| `git diff --check` | Passed |

Coverage was unchanged: 99.30% statements, 93.77% branches, 100% functions, and 99.30% lines.

## Previous final-audit verification — 2026-12-12

Tests were run against a fresh disposable MongoDB instance on localhost. The final test database was `gather_final_test`, distinct from the configured development database. `MONGODB_TEST_URI` was set only in the test process; the development `.env` and `.env.test` files were not changed. The database safety preflight passed before database-backed tests ran.

| Command (run from repository root) | Result |
|---|---|
| `npm --prefix backend run test:unit` | Passed: 38 tests across 7 suites |
| `npm --prefix backend run test:integration` | Passed: 65 tests across 5 suites |
| `npm --prefix backend run test:coverage` | Passed: 103 tests across 12 suites |
| `npm --prefix backend run lint` | Passed |
| `npm --prefix frontend test` | Passed: 8 tests |
| `npm --prefix frontend run lint` | Passed |
| `npm --prefix frontend run build` | Passed |
| `git diff --check` | Passed before final commit preparation |

Coverage from the latest full backend run:

- Statements: **99.30%**
- Branches: **93.77%**
- Functions: **100%**
- Lines: **99.30%**

The generated coverage output is ignored by Git under `backend/coverage/`.

## Booking consistency review

The booking service uses atomic conditional MongoDB updates for seat reservation and one-time booking status transitions. If creating a booking record fails after inventory was decremented, the service compensates by restoring the seats. Cancellation changes the booking status conditionally and restores seats with guarded updates; if restoration fails, it attempts to restore the booking's confirmed status. There is no multi-document MongoDB transaction. The final integration run exercised mixed/concurrent booking, cancellation races, failed persistence/restoration, and inventory invariants. The approach is tested under the local MongoDB configuration used for this audit, but remains a compensation workflow rather than a transactionally atomic commit across Event and Booking collections.

## Final compliance regression

The assessment PDF groups event list and search operations under the heading “Events (Protected).” A focused test was added first and failed against the previous public routes (unauthenticated listing returned HTTP 200 instead of 401). The event list and search routes were then protected with the existing authentication middleware, the normal discovery integration requests were updated to use a user token, and the final 103-test coverage run passed. The frontend now redirects unauthenticated guests from both discovery routes to login.

## Earlier verification record

An earlier attempt during this audit could not reach the configured MongoDB service on port 27017. A subsequent attempt using a temporary server on port 27018 had transient integration setup timeouts in the events suite. The stable rerun above used a fresh data directory and database and passed all tests; the earlier failures are retained here for an honest record and are not the final result.

## Frontend test scope and limits

The eight frontend tests use Node's built-in test runner and cover helper behavior for booking totals, ticket quantity options, event-start boundaries, discovery loading/error state, and auth-session expiry. They do not render React components or exercise browser journeys.

The final audit attempted to inspect browser availability, but the browser-control service reported that local browser access was unavailable. Consequently, desktop/tablet/mobile interactions and genuine screenshots of registration, login, booking, cancellation, and admin flows were not verified or captured.
