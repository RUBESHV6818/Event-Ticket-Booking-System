# Event Ticket Booking System

Incubyte Software Craftsperson Apprenticeship assessment project.

## Project status

Backend phases 1 through 6 are complete: project setup, MongoDB models, authentication and roles, event management/search, booking and cancellation, and administrator seat additions. React application workflows are in progress.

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

## Quality commands

```powershell
npm --prefix backend run lint
npm --prefix backend test
npm --prefix frontend run lint
npm --prefix frontend run build
```

Test and build results will be recorded after the corresponding implementation phases.

Latest verification: all 56 backend tests passed against the isolated MongoDB test database, and backend ESLint passed. Coverage includes persistence, authentication and authorization, event management/search, ticket inventory, booking history, cancellation, and administrator seat additions. Frontend lint and production build passed during initial setup; the completed UI will receive a fresh verification.

## My AI Usage

I used OpenAI Codex to analyze the assessment PDF and prompt pack, scaffold the React and Express project, draft the Mongoose models, and write test-first model and authentication coverage. Codex also helped identify the assessment's commit-date and AI-attribution requirements.

I reviewed the requirements against the PDF, inspected the generated code and test output, and adjusted the implementation where verification exposed issues. I chose Node.js, Express, MongoDB, and React from the assessment's allowed options and supplied the local MongoDB configuration. AI assistance sped up the initial setup and test drafting; I remain responsible for understanding, reviewing, and explaining the implementation.

Every AI-assisted commit uses the Codex co-author trailer required by the assessment. Preserve the complete, unedited export of every Codex conversation used for this assessment in `prompts/`; do not replace it with this disclosure or a summary.

