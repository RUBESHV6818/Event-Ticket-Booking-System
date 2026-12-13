# 03 – Authentication and authorization

## Registration and login
Review registration validation, password hashing, login handling, JWT creation and verification, and error responses. Preserve the existing API contract unless a requirement demands a change. Add tests for valid and invalid cases.

## Role-based access
Review authorization for normal users and administrators. Confirm admin operations are protected on the server, not merely hidden in the frontend. Check that users cannot access another user's bookings or cancel another user's booking. Add forbidden-access tests.

## Session handling
Review token storage, API requests, expired-session handling, and protected routes. Explain security trade-offs. Do not redesign authentication or change storage strategy without explaining the impact first.
