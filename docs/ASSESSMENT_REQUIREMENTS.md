# Assessment Requirements and Implementation Plan

## Source and scope

This document is based on the four-page official file **Event Ticket Booking System Incubyte Assessment.pdf**. The assessment PDF is the source of truth. The attached prompt pack is a user-provided development plan; its suggested stack details and expanded workflows are not assessment requirements unless they match the PDF. This matrix tracks implementation progress; the official PDF remains the source of truth, while the attached prompt pack is a user-provided development plan.

## Requirements matrix

| ID | Requirement from PDF | Interpretation | Planned implementation | Related files/tests | Status |
|---|---|---|---|---|---|
| R-01 | Build and test a full-stack Event Ticket Booking System covering API, database, frontend, testing, and modern workflows including AI tools. | Deliver a working integrated application and evidence, not only a design. | Deliver API, persistent storage, SPA, tests, and assessment artifacts in staged phases. | `backend/`, `frontend/`, `docs/`, `prompts/`, `screenshots/` | In progress |
| R-02 | Backend technology must be one of Node.js/TypeScript (Express/NestJS), Python (Django/FastAPI), or Ruby (Rails). | Any listed option is acceptable. | Recommend Node.js with Express and JavaScript; TypeScript is optional and not required. | `backend/`, backend package/config | Setup implemented |
| R-03 | Application must connect to a database such as PostgreSQL, MongoDB, or SQLite; an in-memory database is insufficient. | Persistent database must be used by the application. | Recommend MongoDB with Mongoose, also within the listed examples. Use a real database for integration testing. | `backend/src/config/`, models, integration tests, `.env.example` | MongoDB app connection smoke check passed; isolated MongoDB integration tests passed |
| R-04 | Users must register and log in. | Provide both account creation and login flows. | Registration and login API plus frontend forms. | Auth routes/controllers/services, auth tests, frontend pages | Backend flows implemented and integration-tested; frontend forms pending |
| R-05 | Token-based authentication (e.g. JWT) must secure certain endpoints. | Protected operations must require and validate a token. | Use JWT for protected routes; specify protected read/list behavior with the assessment ambiguity noted below. | Auth middleware and route tests | JWT authentication and current database role checks implemented and tested |
| R-06 | `POST /api/auth/register`, `POST /api/auth/login`. | These exact paths and methods are required. | Implement these paths and document actual request/response contracts. | `backend/src/routes/auth*`, auth integration tests | Both endpoints implemented and integration-tested |
| R-07 | `POST /api/events` adds an event; Admin only. | Event creation requires administrator authorization. | Admin-protected endpoint. | Event routes/service, authorization tests | Implemented and integration-tested |
| R-08 | `GET /api/events` lists all upcoming events. | Return events whose date/time is in the future. | Query upcoming events; define consistent date/time handling. | Event service/tests, event listing UI | API implemented and integration-tested; UI pending |
| R-09 | `GET /api/events/search` searches by name, venue, category, date range, or price range. | Search/filter supports each named field and the two ranges. | Query parameter design and validation to be documented before implementation. | Search validator/service tests, search UI | API implemented and integration-tested; UI pending |
| R-10 | `PUT /api/events/:id` updates event details; Admin only. | Admin can update an identified event. | Admin-protected update with unique event code enforcement. | Event routes/service/tests | Implemented and integration-tested |
| R-11 | `DELETE /api/events/:id` deletes an event; Admin only. | Admin can delete an identified event. | Admin-protected deletion; define related-booking behavior as an ambiguity. | Event routes/service/tests | Implemented and integration-tested |
| R-12 | `POST /api/events/:id/book` books tickets. Body carries ticket count, e.g. `{ "tickets": 2 }`; available seats decrease by that amount. | Booking is tied to an event and authenticated user, and inventory changes with booking. | Validate request and update booking plus inventory safely, including concurrent attempts. | Booking route/service, database integration tests | Implemented and integration-tested, including concurrent inventory protection |
| R-13 | `POST /api/events/:id/add-seats` adds seats; Admin only. | Administrator can increase event seating. | Validate positive integer seat addition and update inventory consistently. | Event/seat service and tests, admin UI | Implemented and integration-tested |
| R-14 | `GET /api/bookings/me` views logged-in user's bookings. | Authenticated user sees their own records. | Filter by authenticated identity, never a client-supplied user id. | Booking route/service/tests, My Bookings page | Implemented and integration-tested |
| R-15 | `POST /api/bookings/:id/cancel` cancels a booking; only its maker. | Ownership must be enforced. | Verify owner, eligibility, and current status before cancellation. | Booking service/tests, cancel UI | Implemented and integration-tested with owner, event-time, and repeat-cancel checks |
| R-16 | Every event has a unique ID, unique event code, name, venue, category, date/time, ticket price, and available seat count. | These are required event data; an ID may be database-generated. | Persist required fields and enforce event-code uniqueness. Track capacity as needed for seat returns, while preserving the stated available count. | Event model/schema tests | Event model creation, validation, and MongoDB persistence verified |
| R-17 | No two events share an event code; adding/updating duplicate code is rejected with clear error. | Uniqueness applies on create and update. | Database unique constraint plus handled conflict response. | Event model and API tests | MongoDB duplicate-code constraint verified; event API pending |
| R-18 | Ticket count is an integer >=1 and cannot exceed available seats. Invalid request gives clear error and does not change availability. | Validation failure must be atomic with respect to inventory. | Validate and perform conditional atomic inventory decrement; test no-change behavior. | Booking validator/service/integration tests | Implemented and integration-tested for invalid quantities and overselling |
| R-19 | Events already in the past cannot be booked. | Compare full event date and time to current instant. | Use a defined timezone/instant policy and test boundary cases. | Booking service tests | Implemented and integration-tested against event start time |
| R-20 | Every successful booking stores user, event, ticket count, total price at booking-time price, booking timestamp, and status confirmed/cancelled. | Preserve a historical purchase price and retain status. | Persist booking snapshot fields and status; use server time. | Booking model/API tests | Implemented and integration-tested with booking-time price snapshots |
| R-21 | Only booking owner may cancel, only before event starts. Cancellation marks cancelled and restores tickets; cannot cancel twice. | Cancellation and inventory restoration must happen once, with ownership and event-time checks. | Make status transition and seat restoration transactional/atomic to prevent double restoration or races. | Booking service/concurrency integration tests | Implemented and integration-tested for ownership, event time, and one-time restoration |
| R-22 | Frontend must be a modern SPA; HTML5, CSS3, Tailwind, and React are required. | React SPA with the named web technologies. | Recommend Vite, React Router, Axios, and Context API as implementation choices from the prompt pack, not assessment mandates. | `frontend/` | Setup implemented; feature workflows pending |
| R-23 | Provide registration and login forms. | Users can complete account access workflows in the SPA. | Implement responsive forms with validation and error/loading states. | Frontend auth pages/tests | Not started |
| R-24 | Homepage/dashboard displays all upcoming events. | Upcoming events are discoverable in the UI. | Event listing page backed by API. | Event page/components/tests | Not started |
| R-25 | Search and filter events. | UI exposes the supported search dimensions. | Search/filter controls for name, venue, category, date, and price. | Event search UI/tests | Not started |
| R-26 | Each event has a Book action to select ticket quantity; disabled when sold out or already started. | UI communicates availability and event-start restrictions. | Disable booking controls based on event state; backend remains authoritative. | Event card/detail and UI tests | Not started |
| R-27 | My Bookings lists logged-in user's bookings with Cancel for bookings that can still be cancelled. | Show user's booking history and only offer eligible actions. | Display status/history; cancellation action follows server eligibility. | My Bookings view/tests | Not started |
| R-28 | Admin UI forms to add, update, delete events, and add seats. | Required administrator workflows are available in the frontend. | Admin-protected screens/forms for each operation. | Admin pages/components/tests | Not started |
| R-29 | Design should be visually appealing, responsive, and provide a good experience. | Quality goal without prescribed visual system. | Create responsive layouts and useful loading, empty, success, and error feedback. | Frontend styles and UI review | Partial; initial responsive landing shell only |
| R-30 | Tests must be written before functionality; clear Red-Green-Refactor pattern expected in commit history, especially backend; aim for high meaningful coverage. | Evidence must come from genuine test-first development and commits. | Work in small test-first increments; do not fabricate commit/test history. | Test suites and Git history | Model, authentication, event, and booking test commits precede their implementation commits; continue this practice for frontend behavior |
| R-31 | Clean, readable, maintainable code; SOLID and best practices; documentation/comments and clear naming. | Maintainability and understandable code are assessed. | Separate transport, business logic, persistence, and validation without unnecessary abstraction. | Source structure and README | Initial structure configured; lint passes |
| R-32 | Use Git and commit frequently with clear descriptive messages narrating development. | Git history is a deliverable/evidence of process. | Create a fresh repository and use incremental truthful commits. | Git history | Fresh repository with incremental implementation commits |
| R-33 | AI is encouraged/expected but transparency is mandatory. Every commit using AI must add AI as co-author. Trailer is preceded by two empty lines. | AI-assisted commits must identify the actual AI tool using a valid identity; no made-up identity. | Record exact permitted co-author identity and apply required trailer to AI-assisted commits; verify format against actual Git behavior. | Git commits, README | Every AI-assisted commit currently includes `Co-authored-by: Codex <noreply@openai.com>` after two blank lines |
| R-34 | README section titled exactly `My AI Usage` must detail tools, how used, and reflection on impact. | Explain actual AI use and developer review honestly. | Add a detailed section after actual workflow is known. | `README.md` | Section drafted; update it as development continues |
| R-35 | Be prepared to discuss AI use during interview. | Developer should be able to explain tool use and decisions. | Keep truthful usage notes and ensure the developer understands implementation. | README and interview notes (optional) | Not started |
| R-36 | Deliver public Git repository link or Git bundle link. | Submission uses one of two repository formats. | Prepare one option; no submission will be made on the user's behalf. | Repository or `.bundle` | Not started |
| R-37 | Comprehensive README explains project and local setup for backend and frontend. | README needs overview and reproducible setup instructions. | Document actual prerequisites, configuration, commands, and structure. | `README.md` | Partial; setup README created, final content pending |
| R-38 | README includes screenshots of final application in action. | Screenshots must represent the real final application. | Capture genuine app screens after integration. | `screenshots/`, `README.md` | Not started |
| R-39 | Provide a test report showing suite results. | Report actual executed tests and results. | Record commands, outcomes, coverage if available, and limitations honestly. | `docs/TEST_REPORT.md` | Not started |
| R-40 | Put every AI chat history session in repository `prompts/`, exactly as exported/saved or via share links; do not summarize/edit/convert; may redact credentials, personal info, local paths. If no export capability, paste complete copy and name tool. | Complete unaltered history for all assessment sessions is required; the prompt pack itself is not a substitute for this chat's actual export. | Preserve actual exports or complete copies, redact only allowed sensitive data, and include all sessions. | `prompts/` | Not started |
| R-41 | Optional bonus: live deployment link. | Deployment is optional. | Consider only after required work, deployment is not required for readiness. | Deployment config (optional) | Not started |
| R-42 | Fresh kata repository; first commit dated after receipt of assessment; no reuse/adaptation of earlier Incubyte assessment repository. | New Git repository and truthful first commit date after receipt are mandatory. | Initialize a fresh repo; first commit follows the reported 2026-12-10 receipt date; do not backdate. | Git repository/history | Fresh repository; first commit dated 2026-12-11 |
| R-43 | Plagiarism forbidden; work must be the developer's own, augmented by modern tools. | Do not copy code from other repositories/developers. | Implement from requirements; review and understand generated suggestions. | Entire codebase and AI disclosure | Not started |
| R-44 | Submit by public GitHub link or Git bundle. For bundle: commit all work, create `<full-name>.bundle --all`, verify bundle, upload at supplied link. | Bundle must include all committed branches/tags; supplied upload link is a placeholder in this copy. | Select submission route; if bundle, verify locally. Resolve actual upload destination from assessment organizer. | Git and submission package | Not started |

## Ambiguities and decisions to confirm or document

These points are not specified by the PDF and must not be presented as official requirements:

1. **Admin provisioning and roles:** The PDF requires admin-only event operations and admin UI but does not define how administrator accounts are created or how roles are represented. Proposed choice: protected seed/provisioning process; public registration always creates a regular account.
2. **Protection scope:** The PDF labels event and booking sections “Protected,” while `GET /api/events` is a public-facing upcoming-event listing and the frontend presents it before booking. Confirm whether browsing/search requires login. Proposed choice: protect mutations and personal bookings; keep event listing/search public unless assessment clarification says otherwise.
3. **Search API contract:** Query parameter names, matching semantics, case sensitivity, inclusive date/price boundaries, sorting, pagination, and invalid-range behavior are unstated. Define and document a consistent contract before implementation.
4. **Event identifiers:** “Unique ID” is required, but generation/format is not specified. Proposed choice: database-generated identifier plus unique human-facing event code.
5. **Event category values:** Examples are given, but the list is not declared exhaustive. Proposed choice: accept non-empty category values, optionally present the examples in UI, unless clarification requires a fixed enum.
6. **Seat capacity model:** The PDF explicitly requires available seats and addition of seats, but does not require a separate total-seat capacity. Proposed choice: track `availableSeats` and, if useful for validation/UI, a capacity field updated when seats are added; do not assume the field itself is mandated.
7. **Event deletion with bookings:** No rule says whether to block deletion, cascade, soft-delete, or preserve event data referenced by bookings. Proposed choice: avoid destroying booking history; use a documented policy such as preventing deletion while confirmed bookings exist or soft deletion.
8. **Cancellation inventory races:** The PDF requires one-time restoration, but does not prescribe transactions, database technology, or concurrency semantics. Proposed choice: use database-supported atomic conditional updates or transactions and test races.
9. **Cancellation time boundary and timezone:** “Before the event starts” and “date and time have passed” do not define equality behavior or event timezone. Proposed choice: store an explicit timestamp/zone policy and allow action only when `now < startsAt`.
10. **Booking multiplicity:** The PDF does not say whether the same user may have multiple bookings for one event, or whether there is a per-booking/per-user ticket cap. Proposed choice: allow multiple bookings and impose no extra cap unless clarified.
11. **Money/currency and precision:** Ticket price is required but currency, decimal precision, tax/fees, and rounding are not specified. Proposed choice: use a documented currency and integer minor units/decimal-safe representation; no added taxes or fees.
12. **Registration/auth contract:** Password policy, token expiry/storage, response shape, duplicate-email behavior, and rate limiting are unspecified. Set secure, documented choices without claiming they came from the PDF.
13. **HTTP status/error schema:** “Clear error” is required for some business rules, but exact status codes and response format are unstated. Define consistent error semantics and test them.
14. **Test database:** A real persistent database is required for the application; exact integration-test database provisioning is unspecified. Use an isolated database instance/schema with the same database engine rather than substituting an in-memory datastore.
15. **AI co-author identity and history export:** The sample trailer contains placeholders (`AI Tool Name`, `AI@users.noreply.github.com`), not a valid identity to copy. The assessment also demands exact conversation exports, but export availability varies by tool. Use only a real, permitted identity and genuine exports; never invent an email or fabricate a transcript. Confirm any required export mechanism before submission.
16. **Assessment receipt date and upload destination:** The first-commit rule depends on when the assessment was received, and the bundle upload URL is shown only as `[upload link]`. Neither is resolved in the PDF copy provided. Verify receipt date from reliable records and obtain the real upload destination if bundle submission is selected.

## Proposed architecture (implementation recommendation, not assessment mandate)

### Frontend

- React SPA using Vite and JavaScript.
- React Router for routes; Axios for API calls; Context API for authentication/session state.
- Tailwind CSS for responsive styling.
- Pages/components for registration, login, upcoming events/search, event booking, My Bookings, and admin event management.
- Route guards for authenticated and admin-only experiences; server authorization remains authoritative.

### Backend

- Node.js and Express REST API, one of the assessment-approved options.
- Keep `app.js` importable without starting a listener; start listening from `server.js`.
- Layers: routes/controllers, validation, services/business rules, Mongoose models, middleware, configuration, and centralized error handling.
- MongoDB with Mongoose for persistent application data, unique database indexes, and atomic updates/transactions as supported by the deployment topology.
- Password hashing and JWT authentication are recommended security choices; JWT is consistent with the PDF's token-authentication example.
- Provision admins outside public registration.
- Booking price snapshot and booking status retained for history.

### Data model sketch

- **User:** identifier, name, normalized unique email, password hash, role.
- **Event:** identifier, unique event code, name, venue, category, start timestamp, ticket price, available seats; optional capacity metadata if justified.
- **Booking:** identifier, user reference, event reference (with enough event snapshot/history handling to survive event changes/deletion), ticket quantity, price per ticket at booking, total price, booking timestamp, confirmed/cancelled status.

The PDF mandates the booking facts and event fields; the schema details and additional metadata above are recommendations.

## Phased development plan

1. **Assessment baseline and repository:** resolve the receipt-date evidence; create a fresh repository with no inherited project code; record requirements and plan. Do not create a first commit until the date constraint can be met truthfully.
2. **Project setup:** establish frontend/backend structure, environment configuration, linting/scripts, database connection, and health check.
3. **Models and persistence:** implement user, event, and booking schemas and constraints, with tests first.
4. **Authentication and authorization:** register/login, token middleware, role enforcement, secure admin provisioning, and tests.
5. **Event API:** create/list/search/update/delete and add-seats endpoints, validation, duplicate-code handling, and tests. All endpoint behavior is implemented and verified.
6. **Booking and cancellation engine:** atomic inventory booking and one-time cancellation with price snapshots, time/ownership rules, and tests. Implemented and verified against the MongoDB test database.
7. **Frontend:** implement registration/login, event discovery/search, booking, booking history/cancellation, and admin workflows with responsive states.
8. **Integration and security review:** run full flows against the persistent database; review authorization, input handling, race conditions, and error responses.
9. **Documentation and evidence:** README, API documentation, test report, genuine screenshots, AI usage disclosure, and complete unaltered AI histories in `prompts/`.
10. **Final audit and packaging:** compare implementation against every matrix row; inspect genuine Git/TDD evidence; run final checks; produce public repository link or verified Git bundle. Deployment is optional.

## Development recommendations from the pasted prompt pack (not additional PDF requirements)

The prompt pack recommends a specific stack (MongoDB Atlas, Mongoose, JWT, bcryptjs, Jest, Supertest, React Testing Library), a broader service-oriented folder structure, security controls such as NoSQL-injection and mass-assignment protection, explicit concurrent booking/cancellation tests, more frontend states, and extra documents such as API documentation and a final audit. These are sound candidate implementation choices, but the PDF does not mandate those exact libraries, hosting provider, architecture layers, security checklist, or extra document names. The PDF does mandate a README, screenshots, test report, AI history, Git, and the specific API/business behaviors represented in the matrix.
