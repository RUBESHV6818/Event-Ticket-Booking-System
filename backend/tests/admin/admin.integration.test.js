import dotenv from "dotenv";
import path from "node:path";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import { createApp } from "../../src/app.js";
import { createAuthToken } from "../../src/utils/jwt.js";
import User from "../../src/models/User.js";
import Event from "../../src/models/Event.js";
import Booking from "../../src/models/Booking.js";

dotenv.config({ path: path.resolve(process.cwd(), "../.env.test") });
const describeWithTestDatabase = process.env.MONGODB_TEST_URI ? describe : describe.skip;

describeWithTestDatabase("admin dashboard and booking management API", () => {
  const app = createApp();
  let adminToken;
  let userToken;
  let guest;

  beforeAll(async () => {
    if (process.env.MONGODB_TEST_URI === process.env.MONGODB_URI) throw new Error("MONGODB_TEST_URI must point to a separate database.");
    await mongoose.connect(process.env.MONGODB_TEST_URI, { serverSelectionTimeoutMS: 10000 });
    await Promise.all([User.init(), Event.init(), Booking.init()]);
  }, 30000);

  beforeEach(async () => {
    await Promise.all([Booking.deleteMany({}), Event.deleteMany({}), User.deleteMany({})]);
    const [admin, user] = await User.create([
      { name: "Panel Admin", email: "panel-admin@example.com", password: "Craft@12345", role: "admin" },
      { name: "Panel Guest", email: "panel-guest@example.com", password: "Craft@12345" },
    ]);
    guest = user;
    adminToken = createAuthToken(admin.id);
    userToken = createAuthToken(user.id);
  }, 30000);

  afterAll(async () => { if (mongoose.connection.readyState !== 0) await mongoose.disconnect(); });

  it("returns dashboard statistics from persisted events and bookings", async () => {
    const upcoming = await Event.create({ eventCode: "ADM-UP", name: "Admin Night", venue: "Main Hall", category: "Music", date: "2030-04-20T19:00:00Z", ticketPrice: 20, totalSeats: 12, availableSeats: 9 });
    await Event.create({ eventCode: "ADM-PAST", name: "Past Night", venue: "Old Hall", category: "Music", date: "2020-04-20T19:00:00Z", ticketPrice: 10, totalSeats: 5, availableSeats: 5 });
    await Booking.create([
      { user: guest.id, event: upcoming.id, tickets: 3, ticketPriceAtBooking: 20, totalPrice: 60, status: "confirmed" },
      { user: guest.id, event: upcoming.id, tickets: 2, ticketPriceAtBooking: 20, totalPrice: 40, status: "cancelled" },
    ]);
    const response = await request(app).get("/api/admin/dashboard").set("Authorization", `Bearer ${adminToken}`);
    expect(response.status).toBe(200);
    expect(response.body.stats).toMatchObject({ totalEvents: 2, upcomingEvents: 1, totalBookings: 2, confirmedBookings: 1, cancelledBookings: 1, totalTicketsBooked: 3, totalAvailableSeats: 14 });
  });

  it("lists and filters all user bookings for admins and returns full booking details", async () => {
    const event = await Event.create({ eventCode: "ADM-BOOK", name: "Admin Booking Show", venue: "Studio", category: "Music", date: "2030-04-20T19:00:00Z", ticketPrice: 20, totalSeats: 12, availableSeats: 9 });
    const booking = await Booking.create({ user: guest.id, event: event.id, tickets: 3, ticketPriceAtBooking: 20, totalPrice: 60 });
    const list = await request(app).get("/api/admin/bookings?search=panel-guest&status=confirmed").set("Authorization", `Bearer ${adminToken}`);
    expect(list.status).toBe(200);
    expect(list.body.bookings).toHaveLength(1);
    expect(list.body.bookings[0]).toMatchObject({ tickets: 3, user: { email: guest.email }, event: { eventCode: "ADM-BOOK" } });
    const details = await request(app).get(`/api/admin/bookings/${booking.id}`).set("Authorization", `Bearer ${adminToken}`);
    expect(details.status).toBe(200);
    expect(details.body.booking.user).toMatchObject({ name: guest.name, email: guest.email });
    expect(details.body.booking.user.password).toBeUndefined();
    expect(details.body.booking).toMatchObject({ ticketPriceAtBooking: 20, totalPrice: 60, status: "confirmed" });
  });

  it("lists past and upcoming events for administrators with pagination", async () => {
    const [upcoming] = await Event.create([
      { eventCode: "ADM-FUTURE", name: "Future Show", venue: "Hall", category: "Music", date: "2030-04-20T19:00:00Z", ticketPrice: 20, totalSeats: 12, availableSeats: 12 },
      { eventCode: "ADM-OLD", name: "Old Show", venue: "Hall", category: "Music", date: "2020-04-20T19:00:00Z", ticketPrice: 20, totalSeats: 12, availableSeats: 12 },
    ]);
    await Booking.create({ user: guest.id, event: upcoming.id, tickets: 1, ticketPriceAtBooking: 20, totalPrice: 20 });
    const response = await request(app).get("/api/admin/events?page=1&limit=1").set("Authorization", `Bearer ${adminToken}`);
    expect(response.status).toBe(200);
    expect(response.body.events).toHaveLength(1);
    expect(response.body.events[0].bookingCount).toBe(1);
    expect(response.body.pagination).toMatchObject({ page: 1, limit: 1, totalItems: 2, totalPages: 2 });
  });

  it("restricts dashboard, event management, and booking administration to admins", async () => {
    for (const route of ["/api/admin/dashboard", "/api/admin/events", "/api/admin/bookings"]) {
      expect((await request(app).get(route)).status).toBe(401);
      expect((await request(app).get(route).set("Authorization", `Bearer ${userToken}`)).status).toBe(403);
    }
  });

  it("validates booking ids, filters, and pagination", async () => {
    expect((await request(app).get("/api/admin/bookings?status=other").set("Authorization", `Bearer ${adminToken}`)).status).toBe(400);
    expect((await request(app).get("/api/admin/bookings?page=0").set("Authorization", `Bearer ${adminToken}`)).status).toBe(400);
    expect((await request(app).get("/api/admin/bookings/not-an-id").set("Authorization", `Bearer ${adminToken}`)).status).toBe(400);
  });
});
