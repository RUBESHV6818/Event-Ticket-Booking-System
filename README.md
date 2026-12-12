# Event Ticket Booking System

Incubyte Software Craftsperson Apprenticeship assessment project.

## Project status

Backend phases 1 through 6 are complete: project setup, MongoDB models, authentication and roles, event management/search, booking and cancellation, and administrator seat additions. The React app implements discovery/search, account forms, booking history, cancellation, and admin event/seat management. Three clearly labeled demo events are seeded locally; the filter combination shown in the screenshot now returns a sample listing. Final browser review and assessment evidence remain.

## Technology

- Frontend: React, Vite, JavaScript, Tailwind CSS, React Router, Axios
- Backend: Node.js, Express, MongoDB, Mongoose
- Quality: ESLint, Jest, and Supertest

## Requirements and decisions

See [the assessment requirements matrix](docs/ASSESSMENT_REQUIREMENTS.md) for the requirements extracted from the official PDF, proposed implementation, and unresolved ambiguities.

## Prerequisites

- Node.js 20.19+ or 22.12+
- npm
- MongoDB running locally or a MongoDB connection URI

## Setup

1. Copy `.env.example` to `.env` and set a strong local `JWT_SECRET` and valid `MONGODB_URI`.
2. For test runs, copy `.env.test.example` to `.env.test` and use a separate MongoDB database.
3. Install dependencies:

   ```powershell
   npm --prefix backend install
   npm --prefix frontend install
   ```

## Run locally

Start the backend in one terminal:

```powershell
npm --prefix backend run dev
```

Start the frontend in another terminal:

```powershell
npm --prefix frontend run dev
```

The backend health endpoint is `GET http://localhost:5000/api/health`. The Vite development server is available at `http://localhost:5173`.

## Provision an administrator

Public registration always creates a regular user. To create or promote an administrator, set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in the current shell, then run:

```powershell
npm --prefix backend run admin:seed
```

The script validates the supplied account details and stores the password as a bcrypt hash. It does not expose an administrator registration endpoint.

## Add sample events for a local demo

To populate an empty local database with three clearly marked sample listings, run:

```powershell
npm --prefix backend run seed:demo
```

The seeder is safe to run more than once; existing sample event codes are left unchanged. These listings are examples for local demos, not real event announcements.

## Quality commands

```powershell
npm --prefix backend run test:unit
npm --prefix backend run test:integration
npm --prefix backend run lint
npm --prefix backend test
npm --prefix frontend run lint
npm --prefix frontend run build
```

`test:unit` runs without MongoDB. `test:integration` and the full `test` command require `MONGODB_TEST_URI`; the test setup compares the database name in that URI with `MONGODB_URI` and aborts before connecting or clearing data if they match. The test URI must include an explicit database name.

Latest verification: all 68 backend tests passed against a fresh, isolated local MongoDB test database. The 25 unit tests also pass with `MONGODB_TEST_URI` unset and no MongoDB instance. The integration command was verified to stop at preflight with a clear error when the URI is missing, and to reject a URI selecting the development database even when query parameters differ. Backend and frontend ESLint and the frontend production build pass. Browser review of the new admin screens is still pending.

## My AI Usage

I used OpenAI Codex to analyze the assessment PDF and prompt pack, scaffold the React and Express project, implement the event discovery and booking UI, and write backend tests for models, authentication, event management, booking, and seat inventory. For the admin panel, I used Codex to extend the existing authentication flow with an admin login intent, add protected statistics and booking-management APIs, build dashboard and management screens, and draft integration tests for the new behavior.

I reviewed the requirements against the PDF, inspected the generated code and test output, and adjusted the implementation where verification exposed issues. I chose Node.js, Express, MongoDB, and React from the assessment's allowed options and supplied the local MongoDB configuration. AI assistance sped up implementation and test drafting, while also making it important to check every generated change against the existing code and actual test results. I remain responsible for understanding, reviewing, and explaining the implementation.

Every AI-assisted commit uses the Codex co-author trailer required by the assessment. Preserve the complete, unedited export of every Codex conversation used for this assessment in `prompts/`; do not replace it with this disclosure or a summary.

