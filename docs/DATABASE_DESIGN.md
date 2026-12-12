# Database Design

This document describes the Mongoose schemas currently implemented. The assessment mandates the data and business facts; schema structure, indexes, normalization, and password hashing are implementation choices.

## User

`User` stores `name`, normalized lower-case unique `email`, `password` hash, and `role` (`user` or `admin`) with Mongoose timestamps. The password field is excluded from ordinary queries. A pre-save hook hashes changed passwords with bcryptjs, and `comparePassword` verifies a candidate. Public registration must still explicitly whitelist fields and assign the regular-user role in the authentication service; the schema supports admin records for protected provisioning.

The unique email index enforces uniqueness in MongoDB. The model tests verify the index declaration; duplicate enforcement is tested in the database integration section below.

## Event

`Event` stores a MongoDB-generated `_id`, normalized upper-case unique `eventCode`, `name`, `venue`, free-form `category`, `date`, non-negative finite `ticketPrice`, integer `totalSeats`, and integer `availableSeats`. Mongoose timestamps provide `createdAt` and `updatedAt`.

Validators require all assessment fields, reject invalid dates/prices/seat counts, and prevent available seats from exceeding total seats on document validation. `totalSeats` is included to express capacity and support the prompt pack's seat-management workflow; the assessment itself explicitly requires available seats and the ability to add seats.

Indexes: unique event code; event date; category plus date; ticket price; and a text index across name, venue, and category.

## Booking

`Booking` stores ObjectId references to `User` and `Event`, integer `tickets >= 1`, `totalPrice`, `ticketPriceAtBooking`, `bookingDate` (default server time), and status (`confirmed` or `cancelled`), with timestamps. The price snapshot preserves the price charged even if the event price later changes. Cancelled records remain for history.

Indexes support user booking history sorted by date and event/status lookup. MongoDB references are application-managed; they are not foreign keys.

## Tests and database configuration

Schema and other unit tests run without MongoDB. Integration tests require the explicit `MONGODB_TEST_URI` from `.env.test`; they fail with a clear error if it is missing or resolves to the development database. The safety check compares database names before tests clear any collections. No in-memory database is used in place of MongoDB.

The integration suite covers password hashing, normalized unique emails, event-code uniqueness, booking references, purchase-price snapshots, timestamps, and booking status persistence in the separate test database. See [the test report](TEST_REPORT.md) for the latest run results.
