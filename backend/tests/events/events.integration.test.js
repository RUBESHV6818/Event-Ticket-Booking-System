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

describeWithTestDatabase("event management API", () => {
  const app = createApp();
  let adminToken;
  let userToken;

  const eventPayload = (overrides = {}) => ({
    eventCode: "EVT-500",
    name: "City Jazz Night",
    venue: "Civic Hall",
    category: "concert",
    date: "2030-06-01T19:00:00.000Z",
    ticketPrice: 24.5,
    totalSeats: 120,
    ...overrides,
  });

  const eventRecord = (overrides = {}) => {
    const record = eventPayload(overrides);
    return { ...record, availableSeats: overrides.availableSeats ?? record.totalSeats };
  };

  async function addSearchFixtures() {
    await Event.create([
      eventRecord({ eventCode: "EVT-JAZZ", name: "Jazz Evening", venue: "Hall Alpha", date: "2030-06-20T18:00:00.000Z", ticketPrice: 20, totalSeats: 30 }),
      eventRecord({ eventCode: "EVT-PLAY", name: "Modern Play", venue: "Studio Beta", category: "theatre", date: "2030-07-10T18:00:00.000Z", ticketPrice: 80, totalSeats: 40 }),
      eventRecord({ eventCode: "EVT-PAST", name: "Past Concert", venue: "Hall Alpha", date: "2020-01-01T18:00:00.000Z", ticketPrice: 15, totalSeats: 20 }),
    ]);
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
    const admin = await User.create({ name: "Event Admin", email: "event-admin@example.com", password: "Craft@12345", role: "admin" });
    const user = await User.create({ name: "Regular User", email: "regular@example.com", password: "Craft@12345" });
    adminToken = createAuthToken(admin.id);
    userToken = createAuthToken(user.id);
  });

  afterAll(async () => {
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  });

  it("allows an administrator to create an event with all seats available", async () => {
    const response = await request(app).post("/api/events").set("Authorization", `Bearer ${adminToken}`).send(eventPayload());

    expect(response.status).toBe(201);
    expect(response.body.event).toMatchObject({ eventCode: "EVT-500", totalSeats: 120, availableSeats: 120 });
    const stored = await Event.findOne({ eventCode: "EVT-500" });
    expect(stored.availableSeats).toBe(120);
  });

  it("rejects duplicate event codes with a conflict", async () => {
    await Event.create(eventRecord());
    const response = await request(app).post("/api/events").set("Authorization", `Bearer ${adminToken}`).send(eventPayload({ name: "Another Event" }));
    expect(response.status).toBe(409);
  });

  it("rejects invalid event fields and does not accept client-controlled availability", async () => {
    const invalid = await request(app).post("/api/events").set("Authorization", `Bearer ${adminToken}`)
      .send(eventPayload({ date: "not-a-date", ticketPrice: -4 }));
    const massAssigned = await request(app).post("/api/events").set("Authorization", `Bearer ${adminToken}`)
      .send(eventPayload({ availableSeats: 999 }));
    const nullPrice = await request(app).post("/api/events").set("Authorization", `Bearer ${adminToken}`)
      .send(eventPayload({ ticketPrice: null }));
    expect(invalid.status).toBe(400);
    expect(massAssigned.status).toBe(400);
    expect(nullPrice.status).toBe(400);
  });

  it("lists only upcoming events in start-time order with pagination metadata", async () => {
    await addSearchFixtures();
    const response = await request(app).get("/api/events?page=1&limit=1");
    expect(response.status).toBe(200);
    expect(response.body.events).toHaveLength(1);
    expect(response.body.events[0].eventCode).toBe("EVT-JAZZ");
    expect(response.body.pagination).toMatchObject({ page: 1, limit: 1, totalItems: 2, totalPages: 2 });
  });

  it.each([
    ["name", "name=Jazz", "EVT-JAZZ"],
    ["venue", "venue=Studio", "EVT-PLAY"],
    ["category", "category=theatre", "EVT-PLAY"],
    ["date range", "dateFrom=2030-07-01&dateTo=2030-07-31", "EVT-PLAY"],
    ["price range", "minPrice=70&maxPrice=90", "EVT-PLAY"],
    ["combined filters", "venue=Studio&category=theatre&minPrice=70&maxPrice=90", "EVT-PLAY"],
  ])("searches upcoming events by %s", async (_label, query, expectedCode) => {
    await addSearchFixtures();
    const response = await request(app).get(`/api/events/search?${query}`);
    expect(response.status).toBe(200);
    expect(response.body.events.map((event) => event.eventCode)).toEqual([expectedCode]);
  });

  it("includes events throughout the inclusive dateTo day", async () => {
    await Event.create(eventRecord({ eventCode: "EVT-ENDDAY", date: "2030-07-31T18:00:00.000Z" }));
    const response = await request(app).get("/api/events/search?dateFrom=2030-07-31&dateTo=2030-07-31");
    expect(response.status).toBe(200);
    expect(response.body.events.map((event) => event.eventCode)).toEqual(["EVT-ENDDAY"]);
  });

  it("rejects invalid search ranges and invalid pagination", async () => {
    const invalidRange = await request(app).get("/api/events/search?minPrice=100&maxPrice=20");
    const invalidDate = await request(app).get("/api/events/search?dateFrom=bad-date");
    const invalidPage = await request(app).get("/api/events?page=0");
    expect(invalidRange.status).toBe(400);
    expect(invalidDate.status).toBe(400);
    expect(invalidPage.status).toBe(400);
  });

  it("requires an administrator for create, update, and delete", async () => {
    const noToken = await request(app).post("/api/events").send(eventPayload());
    const userCreate = await request(app).post("/api/events").set("Authorization", `Bearer ${userToken}`).send(eventPayload());
    const event = await Event.create(eventRecord());
    const userUpdate = await request(app).put(`/api/events/${event.id}`).set("Authorization", `Bearer ${userToken}`).send({ name: "Changed" });
    const userDelete = await request(app).delete(`/api/events/${event.id}`).set("Authorization", `Bearer ${userToken}`);
    expect(noToken.status).toBe(401);
    expect(userCreate.status).toBe(403);
    expect(userUpdate.status).toBe(403);
    expect(userDelete.status).toBe(403);
  });

  it("updates permitted event details and rejects duplicate codes", async () => {
    const first = await Event.create(eventRecord({ eventCode: "EVT-510" }));
    const second = await Event.create(eventRecord({ eventCode: "EVT-511" }));

    const updated = await request(app).put(`/api/events/${first.id}`).set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "New Show Name", ticketPrice: 30 });
    const duplicateCode = await request(app).put(`/api/events/${second.id}`).set("Authorization", `Bearer ${adminToken}`)
      .send({ eventCode: "EVT-510" });

    expect(updated.status).toBe(200);
    expect(updated.body.event).toMatchObject({ name: "New Show Name", ticketPrice: 30 });
    expect(duplicateCode.status).toBe(409);
  });

  it("updates events and rejects malformed ids or invalid seat reductions", async () => {
    const event = await Event.create(eventRecord({ totalSeats: 5, availableSeats: 5 }));
    const invalidId = await request(app).put("/api/events/not-an-id").set("Authorization", `Bearer ${adminToken}`).send({ name: "Changed" });
    const clientAvailability = await request(app).put(`/api/events/${event.id}`).set("Authorization", `Bearer ${adminToken}`).send({ availableSeats: 999 });
    expect(invalidId.status).toBe(400);
    expect(clientAvailability.status).toBe(400);

    await Booking.create({ user: (await User.findOne({ email: "regular@example.com" })).id, event: event.id, tickets: 3, ticketPriceAtBooking: 24.5, totalPrice: 73.5 });
    event.availableSeats = 2;
    await event.save();

    const invalidCapacity = await request(app).put(`/api/events/${event.id}`).set("Authorization", `Bearer ${adminToken}`).send({ totalSeats: 2 });
    const rescheduled = await request(app).put(`/api/events/${event.id}`).set("Authorization", `Bearer ${adminToken}`).send({ date: "2031-01-01T18:00:00.000Z" });
    expect(invalidCapacity.status).toBe(409);
    expect(rescheduled.status).toBe(409);
    const unchanged = await Event.findById(event.id);
    expect(unchanged.totalSeats).toBe(5);
    expect(unchanged.availableSeats).toBe(2);
  });

  it("rejects deleting an event with booking history", async () => {
    const event = await Event.create(eventRecord());
    const user = await User.findOne({ email: "regular@example.com" });
    await Booking.create({ user: user.id, event: event.id, tickets: 1, ticketPriceAtBooking: 24.5, totalPrice: 24.5 });
    const response = await request(app).delete(`/api/events/${event.id}`).set("Authorization", `Bearer ${adminToken}`);
    expect(response.status).toBe(409);
    expect(await Event.exists({ _id: event.id })).toBeTruthy();
  });

  it("deletes an event without booking history and rejects malformed delete ids", async () => {
    const event = await Event.create(eventRecord());
    const invalidId = await request(app).delete("/api/events/not-an-id").set("Authorization", `Bearer ${adminToken}`);
    const response = await request(app).delete(`/api/events/${event.id}`).set("Authorization", `Bearer ${adminToken}`);
    expect(invalidId.status).toBe(400);
    expect(response.status).toBe(204);
    expect(await Event.exists({ _id: event.id })).toBeFalsy();
  });
});

