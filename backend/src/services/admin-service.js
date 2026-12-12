import mongoose from "mongoose";
import Booking from "../models/Booking.js";
import Event from "../models/Event.js";
import { AppError } from "../utils/app-error.js";

const EVENT_FIELDS = "eventCode name venue category date ticketPrice totalSeats availableSeats createdAt updatedAt";

function validPage(value, fallback, max) {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^\d+$/.test(value) || Number(value) < 1 || Number(value) > max) {
    throw new AppError(400, "Pagination values are invalid.");
  }
  return Number(value);
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function assertBookingId(id) {
  if (typeof id !== "string" || !mongoose.isValidObjectId(id)) throw new AppError(400, "A valid booking id is required.");
}

export async function getDashboardStats() {
  const now = new Date();
  const [totalEvents, upcomingEvents, seatStats, bookingStats] = await Promise.all([
    Event.countDocuments(),
    Event.countDocuments({ date: { $gt: now } }),
    Event.aggregate([{ $group: { _id: null, totalAvailableSeats: { $sum: "$availableSeats" } } }]),
    Booking.aggregate([{ $group: {
      _id: "$status",
      count: { $sum: 1 },
      tickets: { $sum: { $cond: [{ $eq: ["$status", "confirmed"] }, "$tickets", 0] } },
    } }]),
  ]);
  const stats = Object.fromEntries(bookingStats.map((item) => [item._id, item]));
  const totalBookings = (stats.confirmed?.count ?? 0) + (stats.cancelled?.count ?? 0);
  return {
    totalEvents,
    upcomingEvents,
    totalBookings,
    confirmedBookings: stats.confirmed?.count ?? 0,
    cancelledBookings: stats.cancelled?.count ?? 0,
    totalTicketsBooked: stats.confirmed?.tickets ?? 0,
    totalAvailableSeats: seatStats[0]?.totalAvailableSeats ?? 0,
  };
}

export async function listAdminEvents(query) {
  const page = validPage(query.page, 1, 100000);
  const limit = validPage(query.limit, 20, 100);
  const filter = {};
  if (query.search !== undefined) {
    if (typeof query.search !== "string" || query.search.trim().length > 100) throw new AppError(400, "Search must be at most 100 characters.");
    const term = escapeRegex(query.search.trim());
    if (term) filter.$or = ["name", "eventCode", "venue", "category"].map((key) => ({ [key]: { $regex: term, $options: "i" } }));
  }
  const [events, totalItems] = await Promise.all([
    Event.find(filter).select(EVENT_FIELDS).sort({ date: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Event.countDocuments(filter),
  ]);
  const bookingCounts = events.length ? await Booking.aggregate([
    { $match: { event: { $in: events.map((event) => event._id) } } },
    { $group: { _id: "$event", count: { $sum: 1 } } },
  ]) : [];
  const countByEvent = new Map(bookingCounts.map(({ _id, count }) => [String(_id), count]));
  return {
    events: events.map((event) => ({ ...event, bookingCount: countByEvent.get(String(event._id)) ?? 0 })),
    pagination: { page, limit, totalItems, totalPages: Math.ceil(totalItems / limit) },
  };
}

export async function listAdminBookings(query) {
  const allowed = new Set(["page", "limit", "search", "status", "dateFrom", "dateTo"]);
  const unexpected = Object.keys(query).find((key) => !allowed.has(key));
  if (unexpected) throw new AppError(400, `Query field '${unexpected}' is not supported.`);
  const page = validPage(query.page, 1, 100000);
  const limit = validPage(query.limit, 20, 100);
  const match = {};
  if (query.status !== undefined) {
    if (!["confirmed", "cancelled"].includes(query.status)) throw new AppError(400, "Booking status filter is invalid.");
    match.status = query.status;
  }
  const date = {};
  for (const [key, isEnd] of [["dateFrom", false], ["dateTo", true]]) {
    if (query[key] !== undefined) {
      if (typeof query[key] !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(query[key])) throw new AppError(400, `${key} must be a valid date.`);
      const parsed = new Date(`${query[key]}T${isEnd ? "23:59:59.999" : "00:00:00.000"}Z`);
      if (!Number.isFinite(parsed.getTime())) throw new AppError(400, `${key} must be a valid date.`);
      date[isEnd ? "$lte" : "$gte"] = parsed;
    }
  }
  if (Object.keys(date).length) match.bookingDate = date;
  if (query.search !== undefined && typeof query.search !== "string") throw new AppError(400, "Search must be text.");
  const search = query.search?.trim() ?? "";
  if (search.length > 100) throw new AppError(400, "Search must be at most 100 characters.");
  if (date.$gte && date.$lte && date.$gte > date.$lte) throw new AppError(400, "dateFrom must be on or before dateTo.");
  const pipeline = [
    { $match: match },
    { $lookup: { from: "users", localField: "user", foreignField: "_id", as: "userInfo" } },
    { $unwind: { path: "$userInfo", preserveNullAndEmptyArrays: true } },
    { $lookup: { from: "events", localField: "event", foreignField: "_id", as: "eventInfo" } },
    { $unwind: { path: "$eventInfo", preserveNullAndEmptyArrays: true } },
  ];
  if (search) {
    const regex = new RegExp(escapeRegex(search), "i");
    pipeline.push({ $match: { $or: [
      { "userInfo.name": regex }, { "userInfo.email": regex }, { "eventInfo.name": regex }, { "eventInfo.eventCode": regex },
    ] } });
  }
  pipeline.push({ $facet: {
    bookings: [
      { $sort: { bookingDate: -1, _id: -1 } }, { $skip: (page - 1) * limit }, { $limit: limit },
      { $project: {
        _id: 1, tickets: 1, totalPrice: 1, ticketPriceAtBooking: 1, bookingDate: 1, status: 1,
        user: { id: "$userInfo._id", name: "$userInfo.name", email: "$userInfo.email" },
        event: { id: "$eventInfo._id", eventCode: "$eventInfo.eventCode", name: "$eventInfo.name", venue: "$eventInfo.venue", date: "$eventInfo.date" },
      } },
    ],
    totals: [{ $count: "count" }],
  } });
  const [result] = await Booking.aggregate(pipeline);
  const totalItems = result?.totals[0]?.count ?? 0;
  return { bookings: result?.bookings ?? [], pagination: { page, limit, totalItems, totalPages: Math.ceil(totalItems / limit) } };
}

export async function getAdminBooking(id) {
  assertBookingId(id);
  const booking = await Booking.findById(id)
    .populate("user", "name email")
    .populate("event", EVENT_FIELDS)
    .lean();
  if (!booking) throw new AppError(404, "Booking not found.");
  return booking;
}
