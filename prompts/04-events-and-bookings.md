# 04 – Events and bookings

## Event management
Review event creation, updating, listing, searching, and deletion against the assessment. Check required fields, unique event codes, date validation, seat inventory, and handling of events with booking history. Make only necessary changes.

## Booking rules
Review ticket booking rules. Reject invalid quantities, quantities above available inventory, and events that have already started. A successful booking must preserve the ticket price at booking time and calculate the total correctly. Add boundary and invalid-input tests.

## Cancellation and inventory
Review cancellation ownership, event start-time restrictions, repeated cancellation, status updates, and seat restoration. Check concurrent requests cannot restore seats more than once. Explain whether the implementation uses transactions or compensating updates; do not claim transaction guarantees if none are used.

## Concurrency
Inspect seat reservation and tests. Verify inventory cannot become negative under concurrent requests and confirmed bookings reconcile with available seats. Assert database state, not only response codes.
