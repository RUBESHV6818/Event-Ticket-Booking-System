import test from "node:test";
import assert from "node:assert/strict";
import { formatBookingTotal, getDiscoverState, getTicketOptions, isEventBookable } from "../src/lib/event-presentation.js";
import { shouldExpireSession } from "../src/lib/api.js";

test("selected ticket total uses the event price and selected quantity", () => {
  assert.equal(formatBookingTotal(12.5, 3), "37.50");
});

test("ticket quantity options extend to available inventory", () => {
  assert.deepEqual(getTicketOptions(10), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});

test("event is bookable before its start when seats remain", () => {
  const now = new Date("2026-12-12T10:00:00.000Z");
  const event = { date: "2026-12-12T10:00:01.000Z", availableSeats: 1 };

  assert.equal(isEventBookable(event, now), true);
});

test("event is not bookable at its start or when sold out", () => {
  const now = new Date("2026-12-12T10:00:00.000Z");

  assert.equal(isEventBookable({ date: now.toISOString(), availableSeats: 5 }, now), false);
  assert.equal(isEventBookable({ date: "2026-12-12T11:00:00.000Z", availableSeats: 0 }, now), false);
});

test("discovery API errors do not become misleading empty states", () => {
  assert.equal(getDiscoverState({ loading: false, eventCount: 0, error: "API unavailable" }), "error");
  assert.equal(getDiscoverState({ loading: false, eventCount: 0, error: "" }), "empty");
});

test("discovery preserves existing results during a refresh", () => {
  assert.equal(getDiscoverState({ loading: true, eventCount: 2, error: "" }), "events");
  assert.equal(getDiscoverState({ loading: true, eventCount: 0, error: "" }), "loading");
});

test("protected API 401 responses expire the cached session", () => {
  assert.equal(shouldExpireSession({ response: { status: 401 }, config: { url: "/bookings/me" } }), true);
});

test("login and registration 401 responses remain form errors", () => {
  assert.equal(shouldExpireSession({ response: { status: 401 }, config: { url: "/auth/login" } }), false);
  assert.equal(shouldExpireSession({ response: { status: 401 }, config: { url: "/auth/register" } }), false);
});
