# Event Ticket Booking System

Incubyte Software Craftsperson Apprenticeship assessment project.

## Project status

Phase 1 is in progress. This phase establishes the frontend and backend foundations only; authentication, event management, and bookings have not been implemented.

## Technology

- Frontend: React, Vite, JavaScript, Tailwind CSS, React Router, Axios
- Backend: Node.js, Express, MongoDB, Mongoose
- Quality: ESLint and Node's built-in test runner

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

## Quality commands

```powershell
npm --prefix backend run lint
npm --prefix backend test
npm --prefix frontend run lint
npm --prefix frontend run build
```

Test and build results will be recorded after the corresponding implementation phases.

## AI usage

AI assistance is being used to analyze the assessment and scaffold project setup. The developer should review and understand all generated changes. Complete, unedited conversation exports for every AI session used on the assessment must be preserved in `prompts/` as required by the assessment. This section will be updated with the actual tools and workflow before submission.

