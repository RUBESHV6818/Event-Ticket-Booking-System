import mongoose from "mongoose";
import Booking from "../models/Booking.js";
import Event from "../models/Event.js";
import { AppError } from "../utils/app-error.js";

const PUBLIC_EVENT_FIELDS = "eventCode name venue category date ticketPrice totalSeats availableSeats createdAt updatedAt";

function assertValidId(id) {
  if (typeof id !== "string" || !/^[a-f\d]{24}$/i.test(id)) {
    throw new AppError(400, "A valid event id is required.");
  }
  if (!mongoose.isValidObjectId(id)) throw new AppError(400, "A valid event id is required.");
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildUpcomingFilter(search = {}) {
  const filter = { date: { $gt: new Date() } };
  for (const field of ["name", "venue", "category"]) {
    if (search[field]) filter[field] = { $regex: escapeRegex(search[field]), $options: "i" };
  }

  if (search.dateFrom || search.dateTo) {
    if (search.dateFrom) filter.date.$gte = search.dateFrom;
    if (search.dateTo) filter.date.$lte = search.dateTo;
  }
  if (search.minPrice !== undefined || search.maxPrice !== undefined) {
    filter.ticketPrice = {};
    if (search.minPrice !== undefined) filter.ticketPrice.$gte = search.minPrice;
    if (search.maxPrice !== undefined) filter.ticketPrice.$lte = search.maxPrice;
  }
  return filter;
}

async function queryUpcomingEvents(search) {
  const filter = buildUpcomingFilter(search);
  const page = search.page;
  const limit = search.limit;
  const [events, totalItems] = await Promise.all([
    Event.find(filter)
      .select(PUBLIC_EVENT_FIELDS)
      .sort({ date: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Event.countDocuments(filter),
  ]);

  return {
    events,
    pagination: { page, limit, totalItems, totalPages: Math.ceil(totalItems / limit) },
  };
}

export async function createEvent(input) {
  try {
    const event = await Event.create({ ...input, availableSeats: input.totalSeats });
    return event.toObject({ versionKey: false });
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.eventCode) {
      throw new AppError(409, "An event with this event code already exists.");
    }
    throw error;
  }
}

export function listUpcomingEvents(search) {
  return queryUpcomingEvents(search);
}

export function searchUpcomingEvents(search) {
  return queryUpcomingEvents(search);
}

export async function updateEvent(id, updates) {
  assertValidId(id);
  const event = await Event.findById(id);
  if (!event) throw new AppError(404, "Event not found.");

  const hasBookingHistory = Boolean(await Booking.exists({ event: event._id }));
  if (hasBookingHistory && updates.date && updates.date.getTime() !== event.date.getTime()) {
    throw new AppError(409, "An event with booking history cannot be rescheduled.");
  }

  const originalTotalSeats = event.totalSeats;
  const originalAvailableSeats = event.availableSeats;
  const soldSeats = originalTotalSeats - originalAvailableSeats;
  if (updates.totalSeats !== undefined) {
    if (updates.totalSeats < soldSeats) {
      throw new AppError(409, "Total seats cannot be reduced below tickets already booked.");
    }
    updates.availableSeats = updates.totalSeats - soldSeats;
  }

  event.set(updates);
  await event.validate();

  try {
    const result = await Event.findOneAndUpdate(
      { _id: event._id, totalSeats: originalTotalSeats, availableSeats: originalAvailableSeats },
      { $set: updates },
      { new: true, timestamps: true },
    ).select(PUBLIC_EVENT_FIELDS);
    if (!result) throw new AppError(409, "Event inventory changed during the update. Refresh and try again.");
    return result;
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.eventCode) {
      throw new AppError(409, "An event with this event code already exists.");
    }
    throw error;
  }
}

export async function deleteEvent(id) {
  assertValidId(id);
  const event = await Event.findById(id).select("totalSeats availableSeats");
  if (!event) throw new AppError(404, "Event not found.");

  if (await Booking.exists({ event: event._id })) {
    throw new AppError(409, "Events with booking history cannot be deleted.");
  }

  const result = await Event.deleteOne({
    _id: event._id,
    totalSeats: event.totalSeats,
    availableSeats: event.totalSeats,
  });
  if (result.deletedCount === 0) {
    throw new AppError(409, "Event inventory changed during deletion. Refresh and try again.");
  }
}

