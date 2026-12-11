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

describeWithTestDatabase("booking and seat management API", () => {
  const app = createApp();
  let admin;
  let customer;
  let anotherCustomer;
  let adminToken;
  let customerToken;
  let anotherCustomerToken;

  const eventDetails = (overrides = {}) => ({
    eventCode: "BOOK-001",
    name: "Evening Concert",
    venue: "Riverside Hall",
    category: "concert",
    date: "2030-06-01T19:00:00.000Z",
    ticketPrice: 35.5,
    totalSeats: 8,
    availableSeats: 8,
    ...overrides,
  });

  async function createEvent(overrides = {}) {
    return Event.create(eventDetails(overrides));
  }

  beforeAll(async () => {
    if (process.env.MONGODB_TEST_URI === process.env.MONGODB_URI) {
      throw new Error("MONGODB_TEST_URI must point to a database separate from MONGODB_URI.");
    }
    await mongoose.connect(process.env.MONGODB_TEST_URI, { serverSelectionTimeoutMS: 10000 });
    await Promise.all([User.init(), Event.init(), Booking.init()]);
  }, 30000);

  beforeEach(async () => {
    await Promise.all([Booking.deleteMany({}), Event.deleteMany({}), User.deleteMany({})]);
    [admin, customer, anotherCustomer] = await User.create([
      { name: "Seat Admin", email: "seat-admin@example.com", password: "Craft@12345", role: "admin" },
      { name: "Booking Customer", email: "booking-customer@example.com", password: "Craft@12345" },
      { name: "Other Customer", email: "other-customer@example.com", password: "Craft@12345" },
    ]);
    adminToken = createAuthToken(admin.id);
    customerToken = createAuthToken(customer.id);
    anotherCustomerToken = createAuthToken(anotherCustomer.id);
  }, 30000);

  afterAll(async () => {
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  });

  it("requires login to book tickets", async () => {
    const event = await createEvent();
    const response = await request(app).post(`/api/events/${event.id}/book`).send({ tickets: 2 });
    expect(response.status).toBe(401);
  });

  it("books tickets, reduces availability, and snapshots the current price", async () => {
    const event = await createEvent();
    const response = await request(app).post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${customerToken}`).send({ tickets: 2 });

    expect(response.status).toBe(201);
    expect(response.body.booking).toMatchObject({ tickets: 2, ticketPriceAtBooking: 35.5, totalPrice: 71, status: "confirmed" });
    expect(response.body.booking.user).toBe(customer.id);
    expect(response.body.booking.event).toBe(event.id);
    expect(new Date(response.body.booking.bookingDate).getTime()).not.toBeNaN();
    expect((await Event.findById(event.id)).availableSeats).toBe(6);

    event.ticketPrice = 50;
    await event.save();
    const stored = await Booking.findById(response.body.booking.id);
    expect(stored.totalPrice).toBe(71);
  });

  it.each([
    ["zero", { tickets: 0 }],
    ["fractional", { tickets: 1.5 }],
    ["string", { tickets: "2" }],
  ])("rejects a %s ticket count without changing availability", async (_label, payload) => {
    const event = await createEvent();
    const response = await request(app).post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${customerToken}`).send(payload);
    expect(response.status).toBe(400);
    expect((await Event.findById(event.id)).availableSeats).toBe(8);
    expect(await Booking.countDocuments()).toBe(0);
  });

  it("rejects bookings larger than availability and events that have started", async () => {
    const event = await createEvent({ totalSeats: 2, availableSeats: 2 });
    const tooMany = await request(app).post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${customerToken}`).send({ tickets: 3 });
    const pastEvent = await createEvent({ eventCode: "BOOK-PAST", date: "2020-01-01T00:00:00.000Z" });
    const alreadyStarted = await request(app).post(`/api/events/${pastEvent.id}/book`)
      .set("Authorization", `Bearer ${customerToken}`).send({ tickets: 1 });

    expect(tooMany.status).toBe(409);
    expect(alreadyStarted.status).toBe(409);
    expect((await Event.findById(event.id)).availableSeats).toBe(2);
    expect(await Booking.countDocuments()).toBe(0);
  });

  it("does not oversell when concurrent requests compete for the last seats", async () => {
    const event = await createEvent({ totalSeats: 2, availableSeats: 2 });
    const [first, second] = await Promise.all([
      request(app).post(`/api/events/${event.id}/book`).set("Authorization", `Bearer ${customerToken}`).send({ tickets: 2 }),
      request(app).post(`/api/events/${event.id}/book`).set("Authorization", `Bearer ${anotherCustomerToken}`).send({ tickets: 2 }),
    ]);
    expect([first.status, second.status].filter((status) => status === 201)).toHaveLength(1);
    expect([first.status, second.status].filter((status) => status === 409)).toHaveLength(1);
    expect((await Event.findById(event.id)).availableSeats).toBe(0);
    expect(await Booking.countDocuments({ status: "confirmed" })).toBe(1);
  });

  it("shows only the signed-in user's booking history", async () => {
    const event = await createEvent();
    await request(app).post(`/api/events/${event.id}/book`).set("Authorization", `Bearer ${customerToken}`).send({ tickets: 1 });
    await request(app).post(`/api/events/${event.id}/book`).set("Authorization", `Bearer ${anotherCustomerToken}`).send({ tickets: 2 });
    const response = await request(app).get("/api/bookings/me").set("Authorization", `Bearer ${customerToken}`);

    expect(response.status).toBe(200);
    expect(response.body.bookings).toHaveLength(1);
    expect(response.body.bookings[0]).toMatchObject({ tickets: 1, event: { eventCode: "BOOK-001" } });
  });

  it("lets the owner cancel before the event, marks it once, and restores seats", async () => {
    const event = await createEvent();
    const bookingResponse = await request(app).post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${customerToken}`).send({ tickets: 3 });
    const bookingId = bookingResponse.body.booking?.id;
    const cancelled = await request(app).post(`/api/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${customerToken}`);
    const repeated = await request(app).post(`/api/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${customerToken}`);

    expect(cancelled.status).toBe(200);
    expect(cancelled.body.booking.status).toBe("cancelled");
    expect(repeated.status).toBe(409);
    expect((await Event.findById(event.id)).availableSeats).toBe(8);
  });

  it("prevents another user from cancelling a booking", async () => {
    const event = await createEvent();
    const created = await request(app).post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${customerToken}`).send({ tickets: 1 });
    const response = await request(app).post(`/api/bookings/${created.body.booking.id}/cancel`)
      .set("Authorization", `Bearer ${anotherCustomerToken}`);
    expect(response.status).toBe(403);
    expect((await Event.findById(event.id)).availableSeats).toBe(7);
  });

  it("does not allow cancellation after the event starts", async () => {
    const event = await createEvent({ date: "2020-01-01T00:00:00.000Z", totalSeats: 3, availableSeats: 2 });
    const booking = await Booking.create({ user: customer.id, event: event.id, tickets: 1, ticketPriceAtBooking: 35.5, totalPrice: 35.5 });
    const response = await request(app).post(`/api/bookings/${booking.id}/cancel`)
      .set("Authorization", `Bearer ${customerToken}`);
    expect(response.status).toBe(409);
    expect((await Booking.findById(booking.id)).status).toBe("confirmed");
    expect((await Event.findById(event.id)).availableSeats).toBe(2);
  });

  it("allows only administrators to add a positive whole number of seats", async () => {
    const event = await createEvent();
    const forbidden = await request(app).post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${customerToken}`).send({ seats: 4 });
    const invalid = await request(app).post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${adminToken}`).send({ seats: 1.25 });
    const added = await request(app).post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${adminToken}`).send({ seats: 4 });

    expect(forbidden.status).toBe(403);
    expect(invalid.status).toBe(400);
    expect(added.status).toBe(200);
    expect(added.body.event).toMatchObject({ totalSeats: 12, availableSeats: 12 });
  });
});
