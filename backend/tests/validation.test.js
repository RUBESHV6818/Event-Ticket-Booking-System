import { describe, expect, it } from "@jest/globals";
import { validateBookingCreate, validateSeatAddition } from "../src/validators/booking.js";
import { validateEventCreate, validateEventSearchQuery, validateEventUpdate } from "../src/validators/event.js";
import { createTestDates, utcDateOnly } from "./test-dates.js";

const dates = createTestDates();

function expectBadRequest(callback, message) {
  expect(callback).toThrow(expect.objectContaining({ status: 400, message }));
}

describe("booking request validation", () => {
  it("requires a booking object containing only a ticket quantity", () => {
    expectBadRequest(() => validateBookingCreate(null), "A JSON object is required.");
    expectBadRequest(() => validateBookingCreate([]), "A JSON object is required.");
    expectBadRequest(() => validateBookingCreate({ tickets: 1, user: "client-controlled" }), "Only the ticket count may be provided.");
    expect(validateBookingCreate({ tickets: 2 })).toEqual({ tickets: 2 });
  });

  it("requires seat additions to contain exactly one positive whole number", () => {
    expectBadRequest(() => validateSeatAddition(null), "A JSON object is required.");
    expectBadRequest(() => validateSeatAddition([]), "A JSON object is required.");
    expectBadRequest(() => validateSeatAddition({ seats: 1, totalSeats: 99 }), "Only the number of seats to add may be provided.");
    for (const seats of [undefined, 0, -1, 1.5, "2"]) {
      expectBadRequest(() => validateSeatAddition({ seats }), "Seats to add must be a positive whole number.");
    }
    expect(validateSeatAddition({ seats: 2 })).toBe(2);
  });
});

describe("event request validation", () => {
  const validEvent = {
    eventCode: "  jazz-101 ", name: " Jazz Night ", venue: " Hall A ", category: " Music ",
    date: dates.future().toISOString(), ticketPrice: "12.5", totalSeats: "10",
  };

  it("rejects non-object and unexpected event create fields", () => {
    expectBadRequest(() => validateEventCreate(null), "A JSON object is required.");
    expectBadRequest(() => validateEventCreate([]), "A JSON object is required.");
    expectBadRequest(() => validateEventCreate({ ...validEvent, availableSeats: 10 }), "Field 'availableSeats' cannot be set.");
  });

  it("normalizes valid event fields and rejects malformed dates, numbers, and text", () => {
    expect(validateEventCreate(validEvent)).toMatchObject({
      eventCode: "JAZZ-101", name: "Jazz Night", venue: "Hall A", category: "Music",
      ticketPrice: 12.5, totalSeats: 10,
    });
    expectBadRequest(() => validateEventCreate({ ...validEvent, name: "  " }), "Event name is required and must be 160 characters or fewer.");
    expectBadRequest(() => validateEventCreate({ ...validEvent, date: 123 }), "Event date must be a valid date and time.");
    expectBadRequest(() => validateEventCreate({ ...validEvent, date: "not-a-date" }), "Event date must be a valid date and time.");
    expectBadRequest(() => validateEventCreate({ ...validEvent, ticketPrice: "Infinity" }), "Ticket price must be a non-negative number.");
    expectBadRequest(() => validateEventCreate({ ...validEvent, totalSeats: 1.5 }), "Total seats must be a non-negative whole number.");
  });

  it("rejects empty or unsupported updates and validates supplied fields", () => {
    expectBadRequest(() => validateEventUpdate(null), "A JSON object is required.");
    expectBadRequest(() => validateEventUpdate({}), "At least one event field must be provided.");
    expectBadRequest(() => validateEventUpdate({ availableSeats: 4 }), "Field 'availableSeats' cannot be set.");
    expectBadRequest(() => validateEventUpdate({ venue: " " }), "Venue is required and must be 200 characters or fewer.");
    expect(validateEventUpdate({ eventCode: " new-code ", ticketPrice: "0" })).toEqual({ eventCode: "NEW-CODE", ticketPrice: 0 });
  });

  it("validates search query shape, date ranges, prices, and pagination", () => {
    expectBadRequest(() => validateEventSearchQuery(null), "A JSON object is required.");
    expectBadRequest(() => validateEventSearchQuery({ role: "admin" }), "Field 'role' cannot be set.");
    expectBadRequest(() => validateEventSearchQuery({ name: "  " }), "Name must be a non-empty string of at most 100 characters.");
    expectBadRequest(() => validateEventSearchQuery({ dateFrom: "not-a-date" }), "dateFrom must be a valid date.");
    expectBadRequest(() => validateEventSearchQuery({ minPrice: "-1" }), "minPrice must be a non-negative number.");
    expectBadRequest(() => validateEventSearchQuery({ page: "0" }), "page must be between 1 and 10000.");
    expectBadRequest(() => validateEventSearchQuery({ limit: "101" }), "limit must be between 1 and 100.");
    const earlierDay = utcDateOnly(dates.future(10));
    const laterDay = utcDateOnly(dates.future(11));
    expectBadRequest(() => validateEventSearchQuery({ dateFrom: laterDay, dateTo: earlierDay }), "dateFrom must be on or before dateTo.");
    expectBadRequest(() => validateEventSearchQuery({ minPrice: "10", maxPrice: "9" }), "minPrice must be less than or equal to maxPrice.");

    const endDay = utcDateOnly(dates.future(30));
    const valid = validateEventSearchQuery({ dateTo: endDay, page: "2", limit: "10" });
    expect(valid.page).toBe(2);
    expect(valid.limit).toBe(10);
    expect(valid.dateTo.toISOString()).toBe(`${endDay}T23:59:59.999Z`);
  });
});
