import mongoose from "mongoose";
import { describe, expect, it } from "@jest/globals";
import User from "../../src/models/User.js";
import Event from "../../src/models/Event.js";
import Booking from "../../src/models/Booking.js";
import { createTestDates } from "../test-dates.js";

const dates = createTestDates();

describe("User model schema", () => {
  it("validates a user and normalizes the email", () => {
    const user = new User({ name: " Riya Sen ", email: " RIYA@example.com ", password: "hash" });
    expect(user.validateSync()).toBeUndefined();
    expect(user.name).toBe("Riya Sen");
    expect(user.email).toBe("riya@example.com");
    expect(user.role).toBe("user");
  });

  it("requires name, email, and password", () => {
    const error = new User({}).validateSync();
    expect(error.errors.name).toBeDefined();
    expect(error.errors.email).toBeDefined();
    expect(error.errors.password).toBeDefined();
  });

  it("rejects malformed email and unsupported roles", () => {
    const user = new User({ name: "Riya Sen", email: "not-an-email", password: "hash", role: "owner" });
    const error = user.validateSync();
    expect(error.errors.email).toBeDefined();
    expect(error.errors.role).toBeDefined();
  });

  it("marks email unique and keeps passwords out of normal queries", () => {
    const indexes = User.schema.indexes();
    expect(indexes).toContainEqual([{ email: 1 }, { unique: true, background: true }]);
    expect(User.schema.path("password").options.select).toBe(false);
  });
});
describe("Event model schema", () => {
  const validEvent = {
    eventCode: "evt-100",
    name: "City Jazz Night",
    venue: "Civic Hall",
    category: "concert",
    date: dates.future(),
    ticketPrice: 24.5,
    totalSeats: 120,
    availableSeats: 120,
  };

  it("validates an event and normalizes its code", () => {
    const event = new Event(validEvent);
    expect(event.validateSync()).toBeUndefined();
    expect(event.eventCode).toBe("EVT-100");
  });

  it("requires the assessment event fields", () => {
    const error = new Event({}).validateSync();
    for (const field of Object.keys(validEvent)) expect(error.errors[field]).toBeDefined();
  });

  it("rejects negative, fractional, and over-capacity seat values", () => {
    for (const value of [-1, 1.5]) {
      const event = new Event({ ...validEvent, totalSeats: value, availableSeats: 0 });
      expect(event.validateSync().errors.totalSeats).toBeDefined();
    }

    const overCapacity = new Event({ ...validEvent, availableSeats: 121 });
    expect(overCapacity.validateSync().errors.availableSeats).toBeDefined();
  });

  it("rejects invalid ticket prices and dates", () => {
    const event = new Event({ ...validEvent, ticketPrice: -1, date: "not-a-date" });
    const error = event.validateSync();
    expect(error.errors.ticketPrice).toBeDefined();
    expect(error.errors.date).toBeDefined();
  });

  it("declares a unique event code index", () => {
    expect(Event.schema.indexes()).toContainEqual([{ eventCode: 1 }, { unique: true, background: true }]);
  });
});

describe("Booking model schema", () => {
  it("validates references and preserves the purchase price fields", () => {
    const userId = new mongoose.Types.ObjectId();
    const eventId = new mongoose.Types.ObjectId();
    const booking = new Booking({
      user: userId,
      event: eventId,
      tickets: 2,
      ticketPriceAtBooking: 18,
      totalPrice: 36,
      bookingDate: dates.past(180, 10),
    });

    expect(booking.validateSync()).toBeUndefined();
    expect(booking.user).toEqual(userId);
    expect(booking.event).toEqual(eventId);
    expect(booking.status).toBe("confirmed");
  });

  it("requires references and rejects invalid quantities, prices, and statuses", () => {
    const booking = new Booking({ tickets: 0, totalPrice: -1, ticketPriceAtBooking: -2, status: "pending" });
    const error = booking.validateSync();
    for (const field of ["user", "event", "tickets", "totalPrice", "ticketPriceAtBooking", "status"]) {
      expect(error.errors[field]).toBeDefined();
    }

    const fractional = new Booking({
      user: new mongoose.Types.ObjectId(), event: new mongoose.Types.ObjectId(),
      tickets: 1.2, totalPrice: 10, ticketPriceAtBooking: 10,
    });
    expect(fractional.validateSync().errors.tickets).toBeDefined();
  });

  it("preserves cancelled bookings as valid history", () => {
    const booking = new Booking({
      user: new mongoose.Types.ObjectId(), event: new mongoose.Types.ObjectId(),
      tickets: 1, totalPrice: 10, ticketPriceAtBooking: 10, status: "cancelled",
    });
    expect(booking.validateSync()).toBeUndefined();
  });
});
