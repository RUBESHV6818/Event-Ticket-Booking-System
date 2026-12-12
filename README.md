# Gather — Event Ticket Booking System

Gather is a full-stack event discovery and ticket booking application built for the Incubyte Software Craftsperson Apprenticeship assessment. Visitors can discover and filter upcoming events; registered users can book tickets and manage their bookings; administrators can manage events, seats, and booking records.

## Features

- Register and sign in with token-based authentication.
- Browse upcoming events and filter by name, venue, category, dates, and ticket price.
- Select a ticket quantity, see the calculated total, and book available seats.
- Review personal booking history and cancel an eligible booking.
- Admin dashboard with event creation, editing, safe deletion, seat additions, and booking search/details.
- MongoDB persistence, server-side authorization, input validation, and automated backend tests.

## Technology

- Frontend: React, Vite, JavaScript, HTML5, CSS3, Tailwind CSS, React Router, Axios.
- Backend: Node.js, Express, MongoDB, Mongoose, JWT, bcryptjs.
- Quality: ESLint, Jest, Supertest, and Node's built-in test runner for frontend helper tests.

## Architecture and folders

```text
backend/
  src/
    config/         environment and MongoDB connection
    controllers/    HTTP request handlers
    middleware/     authentication, authorization, and error handling
    models/         User, Event, and Booking schemas
    routes/         auth, events, bookings, admin, and health endpoints
    scripts/        admin and demo-event seed commands
    services/       application and business logic
    validators/     request validation
  tests/            unit and MongoDB integration tests
frontend/
  src/
    context/        authentication state
    lib/            API client and presentation helpers
    App.jsx         routes and page workflows
    styles.css      responsive application styles
  tests/            Node test-runner tests for frontend helpers
docs/               assessment matrix and database design
prompts/            required full AI conversation exports (currently missing)
screenshots/        required final application screenshots (currently missing)
```

The backend separates routes, controllers, services, models, validation, and middleware. The React app uses React Router for navigation and an authentication context for client-side session state. The server remains authoritative for access control and booking rules.

## Prerequisites

- Node.js 20.19+ or 22.12+ and npm.
- A reachable MongoDB database for application use.
- A separate disposable MongoDB database for integration tests.

## Installation and configuration

From the repository root, copy the safe examples and install the locked dependencies:

```powershell
Copy-Item .env.example .env
Copy-Item .env.test.example .env.test
npm --prefix backend ci
npm --prefix frontend ci
```

Edit `.env` for local development. The checked-in values are examples only:

| Variable | Purpose | Safe local example |
|---|---|---|
| `NODE_ENV` | Backend environment | `development` |
| `PORT` | Backend HTTP port | `5000` |
| `MONGODB_URI` | Development MongoDB connection | `mongodb://127.0.0.1:27017/event_ticket_booking` |
| `JWT_SECRET` | Secret used to sign tokens | Replace the placeholder with a long random secret; never commit it |
| `JWT_EXPIRES_IN` | Token lifetime | `1d` |
| `CLIENT_ORIGIN` | Allowed frontend origin | `http://localhost:5173` |

For tests, edit `.env.test` and set `MONGODB_TEST_URI` to a **different database name** from `MONGODB_URI`. The example is `mongodb://127.0.0.1:27017/event_ticket_booking_test`. The integration-test safety check rejects a missing test URI, a missing explicit database name, or a test URI that resolves to the development database before collection cleanup. Never point the test URI at data you need to keep.

The `.env` and `.env.test` files are ignored by Git. The example files contain no credentials. Do not put real credentials in screenshots, logs, or committed files.

## Run locally

Start MongoDB, then run the backend and frontend in separate terminals from the repository root:

```powershell
npm --prefix backend run dev
npm --prefix frontend run dev
```

The backend health check is `http://localhost:5000/api/health`; Vite serves the frontend at `http://localhost:5173` and proxies `/api` to the backend.

## Provision an administrator

Public registration creates regular user accounts. To create or promote an administrator, set these variables only in the current PowerShell session, then run the seeder. Use a strong local password and do not commit it:

```powershell
$env:ADMIN_NAME = "Gather Admin"
$env:ADMIN_EMAIL = "admin@example.test"
$env:ADMIN_PASSWORD = "replace-with-a-strong-local-password"
npm --prefix backend run admin:seed
```

The seed script validates the values and hashes the password. If the email already exists, it promotes that account to admin. Remove the temporary variables when finished:

```powershell
Remove-Item Env:ADMIN_NAME, Env:ADMIN_EMAIL, Env:ADMIN_PASSWORD
```

To add clearly labeled sample listings to a local database, run `npm --prefix backend run seed:demo`. It leaves existing demo event codes unchanged.

## API overview

All routes below are under `/api`. “Admin” means an authenticated administrator bearer token; “User” means any authenticated account. Event discovery and health are public in this implementation so visitors can browse before signing in.

| Method and path | Access | Purpose |
|---|---|---|
| `GET /health` | Public | Health and database status |
| `POST /auth/register` | Public | Create a regular user account |
| `POST /auth/login` | Public | Authenticate and receive a token |
| `GET /events` | User | List upcoming events |
| `GET /events/search` | User | Search/filter events |
| `POST /events` | Admin | Create an event |
| `PUT /events/:id` | Admin | Update event details |
| `DELETE /events/:id` | Admin | Delete an event when booking history permits |
| `POST /events/:id/add-seats` | Admin | Increase event capacity |
| `POST /events/:id/book` | User | Book tickets; body includes `{ "tickets": 2 }` |
| `GET /bookings/me` | User | List the signed-in user's bookings |
| `POST /bookings/:id/cancel` | Booking owner | Cancel an eligible booking |
| `GET /admin/dashboard` | Admin | View dashboard statistics |
| `GET /admin/events` | Admin | Search/list events for administration |
| `GET /admin/bookings` | Admin | Search and filter bookings |
| `GET /admin/bookings/:id` | Admin | View booking details |

For protected requests, send `Authorization: Bearer <token>`. The backend checks current account identity and role; client-side route guards are only a navigation aid. See `backend/src/routes/` and `backend/src/validators/` for the implementation and request details.

## Tests and verification

Run commands from the repository root:

```powershell
npm --prefix backend run test:unit
npm --prefix backend run test:integration
npm --prefix backend test
npm --prefix backend run test:coverage
npm --prefix backend run lint
npm --prefix frontend test
npm --prefix frontend run lint
npm --prefix frontend run build
git diff --check
```

Backend unit tests run without MongoDB. Backend integration and full-suite commands require `MONGODB_TEST_URI` and are guarded against using the development database. Frontend tests use Node's built-in runner and currently test pure presentation/session helpers; they do not replace browser-based journey testing.

### Latest reproduced results (2026-12-12)

- Backend unit tests: **38 passed across 7 suites**.
- Backend integration tests: **65 passed across 5 suites**, using a fresh local disposable MongoDB instance and database name `gather_final_test`; `MONGODB_TEST_URI` was process-scoped. The test database name was distinct from the development database. No application or development data was used.
- Backend full coverage run: **103 passed across 12 suites**. Coverage: **99.30% statements, 93.77% branches, 100% functions, and 99.30% lines**. The ignored report is at `backend/coverage/coverage-summary.json`.
- Backend lint passed. Frontend helper tests: **8 passed**; frontend lint and production build passed.
- See [the test report](docs/TEST_REPORT.md) for exact commands and the browser-verification limitation.

## Screenshots

The assessment requires screenshots of the final user and admin interfaces. The `screenshots/` directory currently contains only `.gitkeep`; no final screenshots are included yet. Browser access was unavailable in the final audit, so no screenshots were fabricated. Capture genuine screens from the running application and add them here before submission. Do not use mockups or screenshots that expose credentials or personal data.

## Known limitations

- Full browser verification at desktop, tablet, and mobile widths remains to be completed.
- The frontend test suite covers helper behavior, not complete React workflows.
- The frontend stores the JWT in `localStorage`; JavaScript running through an XSS vulnerability could read it. Production deployment should consider an HttpOnly, Secure, SameSite cookie design.
- The PDF places event listing and search under “Events (Protected).” The safest reading is that these endpoints require a valid user token; the API and discovery routes now enforce that. Guests must register or sign in before discovery.
- A complete desktop/tablet/mobile browser journey was not performed because the browser-control service reported that local browser access was unavailable. Automated frontend checks exercise helper functions, not rendered React workflows.
- The assessment's full AI conversation-history requirement is not met yet; see `prompts/` status below.

## My AI Usage

**Tool used:** OpenAI Codex, an AI coding assistant.

I used Codex to analyze the assessment and development prompts, scaffold and extend the React and Express application, draft backend and frontend tests, investigate defects, and improve documentation. I also used it to inspect test output, reason about MongoDB safety and concurrency, and review the application against the stated requirements. No other AI tool is claimed for this project.

**Developer contribution and validation:** I selected the project stack, supplied the local MongoDB configuration, ran the application, reviewed its visible screens, and gave specific corrections based on what I observed. During development, automated checks were run and changes were adjusted when they exposed problems. In this final documentation audit, the 38 database-independent backend unit tests passed, but a fresh integration/full-coverage run could not connect because MongoDB was not running. The UI has not received a complete desktop/tablet/mobile browser test, and the frontend tests are helper tests rather than full user-journey tests. I have not independently reviewed every generated line of code, so I will review and understand the final implementation before submission or interview.

**Reflection:** Codex helped move through implementation and test drafting faster and made it easier to investigate edge cases. Its suggestions still needed checking against the assessment, the existing code, and actual command results. The project owner remains responsible for the design decisions, final review, and explaining the code.

All 22 commits include the Codex co-author identity. Six have two blank lines before the trailer; 16 have one, while the assessment example requests two. The repository history has not been rewritten; the latest documentation correction commit uses the requested spacing. The complete, unmodified AI conversation exports are also not present: `prompts/` currently contains only `.gitkeep`. Export the relevant complete Codex conversations without summarizing or altering their content and place those original exports in `prompts/` before submission; do not replace them with this summary.
