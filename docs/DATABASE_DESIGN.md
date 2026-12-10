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

Schema validation tests run without a database. Persistence tests use the explicit `MONGODB_TEST_URI` configured in `.env.test`; they are skipped when that variable is absent. The test URI must point to a dedicated database that is separate from the application `MONGODB_URI`, because persistence tests clear model collections before each case. No in-memory database substitutes for the application's MongoDB connection.

The complete database-backed suite currently passes. It verifies password hashing and comparison, normalized unique emails, unique event codes, booking references, purchase-price preservation, timestamps, and confirmed/cancelled status persistence in the separate test database.
