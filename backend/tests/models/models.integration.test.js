import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import User from "../../src/models/User.js";
import Event from "../../src/models/Event.js";
import Booking from "../../src/models/Booking.js";
import { connectTestDatabase } from "../database-safety.js";
import { createTestDates } from "../test-dates.js";

describe("MongoDB model persistence", () => {
  const dates = createTestDates();
  beforeAll(async () => {
    await connectTestDatabase();
    await Promise.all([User.init(), Event.init(), Booking.init()]);
  }, 30000);

  beforeEach(async () => {
    await Promise.all([User.deleteMany({}), Event.deleteMany({}), Booking.deleteMany({})]);
  });

  afterAll(async () => {
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  });

  it("hashes a password and rejects duplicate normalized emails", async () => {
    const user = await User.create({ name: "Riya Sen", email: "RIYA@example.com", password: "Craft@12345" });
    expect(user.password).not.toBe("Craft@12345");
    expect(await user.comparePassword("Craft@12345")).toBe(true);

    await expect(User.create({ name: "Another User", email: "riya@example.com", password: "Craft@12345" }))
      .rejects.toMatchObject({ code: 11000 });
  });

  it("rejects duplicate event codes", async () => {
    const event = {
      eventCode: "EVT-200", name: "Poetry Night", venue: "Room 4", category: "theatre",
      date: dates.future(30), ticketPrice: 18, totalSeats: 20, availableSeats: 20,
    };
    await Event.create(event);
    await expect(Event.create({ ...event, name: "Another Poetry Night" })).rejects.toMatchObject({ code: 11000 });
  });

  it("persists booking references, purchase prices, timestamps, and statuses", async () => {
    const user = await User.create({ name: "Ari Rao", email: "ari@example.com", password: "Craft@12345" });
    const event = await Event.create({
      eventCode: "EVT-300", name: "Jazz Matinee", venue: "Studio Hall", category: "concert",
      date: dates.future(60, 18), ticketPrice: 22, totalSeats: 30, availableSeats: 30,
    });
    const booking = await Booking.create({
      user: user._id, event: event._id, tickets: 2, ticketPriceAtBooking: 20, totalPrice: 40,
    });
    const stored = await Booking.findById(booking._id).populate("user event");

    expect(stored.user.email).toBe("ari@example.com");
    expect(stored.event.eventCode).toBe("EVT-300");
    expect(stored.ticketPriceAtBooking).toBe(20);
    expect(stored.totalPrice).toBe(40);
    expect(stored.bookingDate).toBeInstanceOf(Date);
    expect(stored.status).toBe("confirmed");

    stored.status = "cancelled";
    await stored.save();
    expect((await Booking.findById(booking._id)).status).toBe("cancelled");
  });
});
