import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { createApp } from "../../src/app.js";
import { createAuthToken } from "../../src/utils/jwt.js";
import User from "../../src/models/User.js";
import Event from "../../src/models/Event.js";
import Booking from "../../src/models/Booking.js";
import { connectTestDatabase } from "../database-safety.js";
import { createTestDates, utcDateOnly } from "../test-dates.js";

describe("event management API", () => {
  const app = createApp();
  const dates = createTestDates();
  const jazzDate = dates.future(40, 18);
  const playDate = dates.future(60, 18);
  const endDayDate = dates.future(70, 18);
  let adminToken;
  let userToken;

  const eventPayload = (overrides = {}) => ({
    eventCode: "EVT-500",
    name: "City Jazz Night",
    venue: "Civic Hall",
    category: "concert",
    date: dates.future(),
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
      eventRecord({ eventCode: "EVT-JAZZ", name: "Jazz Evening", venue: "Hall Alpha", date: jazzDate, ticketPrice: 20, totalSeats: 30 }),
      eventRecord({ eventCode: "EVT-PLAY", name: "Modern Play", venue: "Studio Beta", category: "theatre", date: playDate, ticketPrice: 80, totalSeats: 40 }),
      eventRecord({ eventCode: "EVT-PAST", name: "Past Concert", venue: "Hall Alpha", date: dates.past(), ticketPrice: 15, totalSeats: 20 }),
    ]);
  }

  beforeAll(async () => {
    await connectTestDatabase();
    await Promise.all([User.init(), Event.init(), Booking.init()]);
  }, 30000);

  beforeEach(async () => {
    jest.restoreAllMocks();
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

  it("forwards an unexpected event creation database error without creating an event", async () => {
    const createFailure = jest.spyOn(Event, "create").mockRejectedValueOnce(new Error("temporary event write failure"));
    const response = await request(app).post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`).send(eventPayload());

    expect(response.status).toBe(500);
    expect(response.body.error.message).toBe("temporary event write failure");
    expect(await Event.countDocuments()).toBe(0);
    createFailure.mockRestore();
  });

  it("forwards an unexpected event update database error and preserves stored fields", async () => {
    const event = await Event.create(eventRecord({ eventCode: "EVT-DB-ERROR" }));
    const updateFailure = jest.spyOn(Event, "findOneAndUpdate").mockReturnValueOnce({
      select: () => Promise.reject(new Error("temporary event update failure")),
    });
    const response = await request(app).put(`/api/events/${event.id}`)
      .set("Authorization", `Bearer ${adminToken}`).send({ name: "Must Not Persist" });

    expect(response.status).toBe(500);
    expect(response.body.error.message).toBe("temporary event update failure");
    expect(await Event.findById(event.id)).toMatchObject({ name: "City Jazz Night", availableSeats: 120 });
    updateFailure.mockRestore();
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

  it("requires authentication to list and search events", async () => {
    const listing = await request(app).get("/api/events");
    const search = await request(app).get("/api/events/search");

    expect(listing.status).toBe(401);
    expect(search.status).toBe(401);
  });

  it("lists only upcoming events in start-time order with pagination metadata", async () => {
    await addSearchFixtures();
    const response = await request(app).get("/api/events?page=1&limit=1")
      .set("Authorization", `Bearer ${userToken}`);
    expect(response.status).toBe(200);
    expect(response.body.events).toHaveLength(1);
    expect(response.body.events[0].eventCode).toBe("EVT-JAZZ");
    expect(response.body.pagination).toMatchObject({ page: 1, limit: 1, totalItems: 2, totalPages: 2 });
  });

  it.each([
    ["name", "name=Jazz", "EVT-JAZZ"],
    ["venue", "venue=Studio", "EVT-PLAY"],
    ["category", "category=theatre", "EVT-PLAY"],
    ["date range", `dateFrom=${utcDateOnly(playDate)}&dateTo=${utcDateOnly(playDate)}`, "EVT-PLAY"],
    ["price range", "minPrice=70&maxPrice=90", "EVT-PLAY"],
    ["combined filters", "venue=Studio&category=theatre&minPrice=70&maxPrice=90", "EVT-PLAY"],
  ])("searches upcoming events by %s", async (_label, query, expectedCode) => {
    await addSearchFixtures();
    const response = await request(app).get(`/api/events/search?${query}`)
      .set("Authorization", `Bearer ${userToken}`);
    expect(response.status).toBe(200);
    expect(response.body.events.map((event) => event.eventCode)).toEqual([expectedCode]);
  });

  it("includes events throughout the inclusive dateTo day", async () => {
    await Event.create(eventRecord({ eventCode: "EVT-ENDDAY", date: endDayDate }));
    const eventDay = utcDateOnly(endDayDate);
    const response = await request(app).get(`/api/events/search?dateFrom=${eventDay}&dateTo=${eventDay}`)
      .set("Authorization", `Bearer ${userToken}`);
    expect(response.status).toBe(200);
    expect(response.body.events.map((event) => event.eventCode)).toEqual(["EVT-ENDDAY"]);
  });

  it("rejects invalid search ranges and invalid pagination", async () => {
    const invalidRange = await request(app).get("/api/events/search?minPrice=100&maxPrice=20")
      .set("Authorization", `Bearer ${userToken}`);
    const invalidDate = await request(app).get("/api/events/search?dateFrom=bad-date")
      .set("Authorization", `Bearer ${userToken}`);
    const invalidPage = await request(app).get("/api/events?page=0")
      .set("Authorization", `Bearer ${userToken}`);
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
    const rescheduled = await request(app).put(`/api/events/${event.id}`).set("Authorization", `Bearer ${adminToken}`).send({ date: dates.future(90, 18).toISOString() });
    expect(invalidCapacity.status).toBe(409);
    expect(rescheduled.status).toBe(409);
    const unchanged = await Event.findById(event.id);
    expect(unchanged.totalSeats).toBe(5);
    expect(unchanged.availableSeats).toBe(2);
  });

  it("preserves sold seats when an administrator increases event capacity", async () => {
    const event = await Event.create(eventRecord({ eventCode: "EVT-CAPACITY", totalSeats: 10, availableSeats: 6 }));
    const user = await User.findOne({ email: "regular@example.com" });
    await Booking.create({ user: user.id, event: event.id, tickets: 4, ticketPriceAtBooking: 24.5, totalPrice: 98 });

    const response = await request(app).put(`/api/events/${event.id}`)
      .set("Authorization", `Bearer ${adminToken}`).send({ totalSeats: 12 });

    expect(response.status).toBe(200);
    expect(response.body.event).toMatchObject({ totalSeats: 12, availableSeats: 8 });
    expect((await Event.findById(event.id)).availableSeats).toBe(12 - 4);
  });

  it("rejects deleting an event with booking history", async () => {
    const event = await Event.create(eventRecord({ totalSeats: 1, availableSeats: 0 }));
    const user = await User.findOne({ email: "regular@example.com" });
    const booking = await Booking.create({ user: user.id, event: event.id, tickets: 1, ticketPriceAtBooking: 24.5, totalPrice: 24.5 });
    const response = await request(app).delete(`/api/events/${event.id}`).set("Authorization", `Bearer ${adminToken}`);
    expect(response.status).toBe(409);
    expect(await Event.exists({ _id: event.id })).toBeTruthy();
    expect((await Event.findById(event.id)).availableSeats).toBe(0);
    expect(await Booking.exists({ _id: booking.id, event: event.id })).toBeTruthy();
  });

  it("preserves an event and its inventory when the conditional delete detects a concurrent change", async () => {
    const event = await Event.create(eventRecord({ eventCode: "EVT-DELETE-RACE", totalSeats: 6, availableSeats: 6 }));
    const deleteConflict = jest.spyOn(Event, "deleteOne").mockResolvedValueOnce({ deletedCount: 0 });

    const response = await request(app).delete(`/api/events/${event.id}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(409);
    expect(response.body.error.message).toBe("Event inventory changed during deletion. Refresh and try again.");
    expect(await Event.findById(event.id)).toMatchObject({ totalSeats: 6, availableSeats: 6 });
    expect(await Booking.countDocuments({ event: event.id })).toBe(0);
    deleteConflict.mockRestore();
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

