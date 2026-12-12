import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { createApp } from "../../src/app.js";
import { createAuthToken } from "../../src/utils/jwt.js";
import User from "../../src/models/User.js";
import Event from "../../src/models/Event.js";
import Booking from "../../src/models/Booking.js";
import { connectTestDatabase } from "../database-safety.js";
import { createTestDates } from "../test-dates.js";

describe("booking and seat management API", () => {
  const dates = createTestDates();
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
    date: dates.future(),
    ticketPrice: 35.5,
    totalSeats: 8,
    availableSeats: 8,
    ...overrides,
  });

  async function createEvent(overrides = {}) {
    return Event.create(eventDetails(overrides));
  }

  async function expectInventoryConsistent(eventId) {
    const [event, bookings] = await Promise.all([
      Event.findById(eventId),
      Booking.find({ event: eventId }),
    ]);
    const confirmedBookings = bookings.filter((booking) => booking.status === "confirmed");
    const cancelledBookings = bookings.filter((booking) => booking.status === "cancelled");
    const confirmedTickets = confirmedBookings.reduce((sum, booking) => sum + booking.tickets, 0);

    expect(event).not.toBeNull();
    expect(event.availableSeats).toBe(event.totalSeats - confirmedTickets);
    expect(event.availableSeats).toBeGreaterThanOrEqual(0);
    for (const booking of confirmedBookings) {
      expect(Number.isInteger(booking.tickets)).toBe(true);
      expect(booking.tickets).toBeGreaterThanOrEqual(1);
    }

    return { event, bookings, confirmedBookings, cancelledBookings, confirmedTickets };
  }

  beforeAll(async () => {
    await connectTestDatabase();
    await Promise.all([User.init(), Event.init(), Booking.init()]);
  }, 30000);

  beforeEach(async () => {
    jest.restoreAllMocks();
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

  it("rejects malformed and missing event ids before creating bookings", async () => {
    const malformed = await request(app).post("/api/events/not-an-id/book")
      .set("Authorization", `Bearer ${customerToken}`).send({ tickets: 1 });
    const missing = await request(app).post(`/api/events/${new mongoose.Types.ObjectId()}/book`)
      .set("Authorization", `Bearer ${customerToken}`).send({ tickets: 1 });

    expect(malformed.status).toBe(400);
    expect(missing.status).toBe(404);
    expect(await Booking.countDocuments()).toBe(0);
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
    ["negative", { tickets: -1 }],
    ["zero", { tickets: 0 }],
    ["fractional", { tickets: 1.5 }],
    ["string", { tickets: "2" }],
    ["missing", {}],
  ])("rejects a %s ticket count without changing availability", async (_label, payload) => {
    const event = await createEvent();
    const response = await request(app).post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${customerToken}`).send(payload);
    expect(response.status).toBe(400);
    expect(response.body.error.message).toBe("Ticket count must be a whole number of at least one.");
    expect((await Event.findById(event.id)).availableSeats).toBe(8);
    expect(await Booking.countDocuments()).toBe(0);
  });

  it("restores inventory when booking persistence fails after seats are reserved", async () => {
    const event = await createEvent({ totalSeats: 3, availableSeats: 3 });
    const createFailure = jest.spyOn(Booking, "create").mockRejectedValueOnce(new Error("Simulated booking write failure"));

    const response = await request(app).post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${customerToken}`).send({ tickets: 2 });

    expect(response.status).toBe(500);
    expect(response.body.error.message).toBe("Simulated booking write failure");
    expect(createFailure).toHaveBeenCalledTimes(1);
    expect((await Event.findById(event.id)).availableSeats).toBe(3);
    expect(await Booking.countDocuments({ event: event.id })).toBe(0);
    await expectInventoryConsistent(event.id);
    createFailure.mockRestore();
  });

  it("rejects bookings larger than availability and events that have started", async () => {
    const event = await createEvent({ totalSeats: 2, availableSeats: 2 });
    const tooMany = await request(app).post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${customerToken}`).send({ tickets: 3 });
    const pastEvent = await createEvent({ eventCode: "BOOK-PAST", date: dates.past() });
    const alreadyStarted = await request(app).post(`/api/events/${pastEvent.id}/book`)
      .set("Authorization", `Bearer ${customerToken}`).send({ tickets: 1 });

    expect(tooMany.status).toBe(409);
    expect(alreadyStarted.status).toBe(409);
    expect((await Event.findById(event.id)).availableSeats).toBe(2);
    expect(await Booking.countDocuments()).toBe(0);
  });

  it("allows booking immediately before an event starts and rejects it immediately after", async () => {
    const eventStart = dates.future(2, 19);
    const event = await createEvent({ date: eventStart, totalSeats: 2, availableSeats: 2 });
    const bookingUrl = `/api/events/${event.id}/book`;
    const realTimers = jest.useRealTimers;

    try {
      jest.useFakeTimers({ doNotFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "setImmediate", "clearImmediate", "nextTick", "queueMicrotask", "performance", "hrtime"] });
      jest.setSystemTime(new Date(eventStart.getTime() - 1));
      const beforeStart = await request(app).post(bookingUrl)
        .set("Authorization", `Bearer ${createAuthToken(customer.id)}`).send({ tickets: 1 });
      expect(beforeStart.status).toBe(201);
      expect((await Event.findById(event.id)).availableSeats).toBe(1);
      expect(await Booking.countDocuments({ status: "confirmed" })).toBe(1);

      jest.setSystemTime(new Date(eventStart.getTime() + 1));
      const afterStart = await request(app).post(bookingUrl)
        .set("Authorization", `Bearer ${createAuthToken(anotherCustomer.id)}`).send({ tickets: 1 });
      expect(afterStart.status).toBe(409);
      expect((await Event.findById(event.id)).availableSeats).toBe(1);
      expect(await Booking.countDocuments({ status: "confirmed" })).toBe(1);
    } finally {
      realTimers();
    }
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
    await expectInventoryConsistent(event.id);
  });

  it("keeps inventory consistent when mixed ticket quantities race for ten seats", async () => {
    const event = await createEvent({ totalSeats: 10, availableSeats: 10 });
    const contenders = await User.create([
      { name: "Mixed A", email: "mixed-a@example.com", password: "Craft@12345" },
      { name: "Mixed B", email: "mixed-b@example.com", password: "Craft@12345" },
      { name: "Mixed C", email: "mixed-c@example.com", password: "Craft@12345" },
    ]);
    const requests = contenders.map((user, index) => ({
      user,
      tickets: [4, 5, 3][index],
      response: request(app).post(`/api/events/${event.id}/book`)
        .set("Authorization", `Bearer ${createAuthToken(user.id)}`).send({ tickets: [4, 5, 3][index] }),
    }));
    const responses = await Promise.all(requests.map(({ response }) => response));
    const successful = requests.filter((_entry, index) => responses[index].status === 201);
    const rejected = requests.filter((_entry, index) => responses[index].status === 409);

    expect(successful).toHaveLength(2);
    expect(rejected).toHaveLength(1);
    expect(responses.every((response) => [201, 409].includes(response.status))).toBe(true);
    const persisted = await expectInventoryConsistent(event.id);
    expect(persisted.confirmedBookings).toHaveLength(2);
    expect(persisted.confirmedTickets).toBeLessThanOrEqual(10);
    expect(persisted.bookings).toHaveLength(successful.length);
    for (const entry of rejected) {
      expect(await Booking.exists({ event: event.id, user: entry.user.id })).toBeFalsy();
    }
  });

  it("keeps inventory consistent under ten simultaneous three-ticket requests", async () => {
    const event = await createEvent({ totalSeats: 20, availableSeats: 20 });
    const contenders = await User.create(Array.from({ length: 10 }, (_value, index) => ({
      name: `High Contention ${index + 1}`,
      email: `high-contention-${index + 1}@example.com`,
      password: "Craft@12345",
    })));
    const requests = contenders.map((user) => request(app).post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${createAuthToken(user.id)}`).send({ tickets: 3 }));
    const responses = await Promise.all(requests);
    const successfulUsers = contenders.filter((_user, index) => responses[index].status === 201);
    const rejectedUsers = contenders.filter((_user, index) => responses[index].status === 409);

    expect(successfulUsers).toHaveLength(6);
    expect(rejectedUsers).toHaveLength(4);
    expect(responses.every((response) => [201, 409].includes(response.status))).toBe(true);
    const persisted = await expectInventoryConsistent(event.id);
    expect(persisted.confirmedTickets).toBe(18);
    expect(persisted.event.availableSeats).toBe(2);
    expect(persisted.confirmedBookings).toHaveLength(successfulUsers.length);
    expect(persisted.bookings).toHaveLength(successfulUsers.length);
    expect(persisted.confirmedBookings.every((booking) => booking.tickets === 3)).toBe(true);
    for (const user of rejectedUsers) {
      expect(await Booking.exists({ event: event.id, user: user.id })).toBeFalsy();
    }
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
    const inventory = await expectInventoryConsistent(event.id);
    expect(inventory.event.availableSeats).toBe(8);
    expect(inventory.confirmedTickets).toBe(0);
    expect(inventory.cancelledBookings).toHaveLength(1);
  });

  it("leaves a confirmed booking and seats unchanged when the cancellation status write fails", async () => {
    const event = await createEvent();
    const booked = await request(app).post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${customerToken}`).send({ tickets: 1 });
    const bookingId = booked.body.booking.id;
    const statusWrite = jest.spyOn(Booking, "findOneAndUpdate").mockRejectedValueOnce(new Error("Simulated status write failure"));

    const response = await request(app).post(`/api/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${customerToken}`);

    expect(response.status).toBe(500);
    expect(response.body.error.message).toBe("Simulated status write failure");
    expect(statusWrite).toHaveBeenCalledTimes(1);
    expect((await Booking.findById(bookingId)).status).toBe("confirmed");
    expect((await Event.findById(event.id)).availableSeats).toBe(7);
    statusWrite.mockRestore();
  });

  it("reverts cancellation status if seat restoration fails", async () => {
    const event = await createEvent();
    const booked = await request(app).post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${customerToken}`).send({ tickets: 1 });
    const bookingId = booked.body.booking.id;
    const seatRestore = jest.spyOn(Event, "updateOne").mockRejectedValueOnce(new Error("Simulated seat restoration failure"));

    const response = await request(app).post(`/api/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${customerToken}`);

    expect(response.status).toBe(500);
    expect(response.body.error.message).toBe("Simulated seat restoration failure");
    expect(seatRestore).toHaveBeenCalledTimes(1);
    expect((await Booking.findById(bookingId)).status).toBe("confirmed");
    expect((await Event.findById(event.id)).availableSeats).toBe(7);
    expect(await Booking.countDocuments({ event: event.id, status: "confirmed" })).toBe(1);
    seatRestore.mockRestore();
  });

  it("reverts cancellation when the conditional seat restoration matches no event", async () => {
    const event = await createEvent();
    const booked = await request(app).post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${customerToken}`).send({ tickets: 1 });
    const bookingId = booked.body.booking.id;
    const seatRestore = jest.spyOn(Event, "updateOne").mockResolvedValueOnce({ modifiedCount: 0 });

    const response = await request(app).post(`/api/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${customerToken}`);

    expect(response.status).toBe(409);
    expect(response.body.error.message).toBe("Seats could not be restored. Refresh and try again.");
    expect((await Booking.findById(bookingId)).status).toBe("confirmed");
    expect((await Event.findById(event.id)).availableSeats).toBe(7);
    expect(await Booking.countDocuments({ event: event.id, status: "confirmed" })).toBe(1);
    seatRestore.mockRestore();
  });

  it("restores seats only once when two cancellation requests race", async () => {
    const event = await createEvent();
    const booked = await request(app).post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${customerToken}`).send({ tickets: 2 });
    const bookingId = booked.body.booking.id;
    const [first, second] = await Promise.all([
      request(app).post(`/api/bookings/${bookingId}/cancel`).set("Authorization", `Bearer ${customerToken}`),
      request(app).post(`/api/bookings/${bookingId}/cancel`).set("Authorization", `Bearer ${customerToken}`),
    ]);

    expect([first.status, second.status].sort()).toEqual([200, 409]);
    expect((await Booking.findById(bookingId)).status).toBe("cancelled");
    expect((await Event.findById(event.id)).availableSeats).toBe(8);
    expect((await Event.findById(event.id)).availableSeats).toBeLessThanOrEqual(event.totalSeats);
    expect(await Booking.countDocuments({ event: event.id })).toBe(1);
    const inventory = await expectInventoryConsistent(event.id);
    expect(inventory.confirmedTickets).toBe(0);
    expect(inventory.cancelledBookings).toHaveLength(1);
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
    const event = await createEvent({ date: dates.past(), totalSeats: 3, availableSeats: 2 });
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
