import mongoose from "mongoose";
import Booking from "../models/Booking.js";
import Event from "../models/Event.js";
import { AppError } from "../utils/app-error.js";

const EVENT_FIELDS = "eventCode name venue category date ticketPrice totalSeats availableSeats";

function assertValidId(id, kind) {
  if (typeof id !== "string" || !/^[a-f\d]{24}$/i.test(id) || !mongoose.isValidObjectId(id)) {
    throw new AppError(400, `A valid ${kind} id is required.`);
  }
}

function withPublicId(document) {
  const result = document.toObject ? document.toObject({ versionKey: false }) : document;
  return { ...result, id: String(result._id) };
}

export async function createBooking(eventId, userId, tickets) {
  assertValidId(eventId, "event");
  const now = new Date();
  const event = await Event.findOneAndUpdate(
    { _id: eventId, date: { $gt: now }, availableSeats: { $gte: tickets } },
    { $inc: { availableSeats: -tickets } },
    { new: true, projection: "ticketPrice" },
  );

  if (!event) {
    const current = await Event.findById(eventId).select("date availableSeats");
    if (!current) throw new AppError(404, "Event not found.");
    if (current.date <= new Date()) throw new AppError(409, "Tickets cannot be booked after the event starts.");
    throw new AppError(409, "There are not enough seats available.");
  }

  const ticketPriceAtBooking = event.ticketPrice;
  try {
    const booking = await Booking.create({
      user: userId,
      event: eventId,
      tickets,
      ticketPriceAtBooking,
      totalPrice: ticketPriceAtBooking * tickets,
    });
    return withPublicId(booking);
  } catch (error) {
    await Event.updateOne({ _id: eventId }, { $inc: { availableSeats: tickets } });
    throw error;
  }
}

export async function listUserBookings(userId) {
  const bookings = await Booking.find({ user: userId })
    .sort({ bookingDate: -1, _id: -1 })
    .populate("event", EVENT_FIELDS)
    .lean();
  return bookings.map((booking) => ({
    ...booking,
    id: String(booking._id),
    event: booking.event ? { ...booking.event, id: String(booking.event._id) } : null,
  }));
}

export async function cancelBooking(bookingId, userId) {
  assertValidId(bookingId, "booking");
  const booking = await Booking.findById(bookingId);
  if (!booking) throw new AppError(404, "Booking not found.");
  if (String(booking.user) !== userId) throw new AppError(403, "Only the booking owner can cancel it.");
  if (booking.status !== "confirmed") throw new AppError(409, "This booking has already been cancelled.");

  const event = await Event.findById(booking.event).select("date");
  if (!event) throw new AppError(409, "The event is no longer available for cancellation.");
  if (event.date <= new Date()) throw new AppError(409, "A booking cannot be cancelled after the event starts.");

  const cancelled = await Booking.findOneAndUpdate(
    { _id: booking._id, user: userId, status: "confirmed" },
    { $set: { status: "cancelled" } },
    { new: true },
  );
  if (!cancelled) throw new AppError(409, "This booking has already been cancelled.");

  try {
    const restored = await Event.updateOne({
      _id: booking.event,
      $expr: { $lte: [{ $add: ["$availableSeats", booking.tickets] }, "$totalSeats"] },
    }, { $inc: { availableSeats: booking.tickets } });

    if (restored.modifiedCount !== 1) {
      throw new AppError(409, "Seats could not be restored. Refresh and try again.");
    }
  } catch (error) {
    await Booking.updateOne({ _id: cancelled._id, status: "cancelled" }, { $set: { status: "confirmed" } });
    throw error;
  }

  const response = await Booking.findById(cancelled._id).populate("event", EVENT_FIELDS);
  return withPublicId(response);
}

export async function addEventSeats(eventId, seats) {
  assertValidId(eventId, "event");
  const event = await Event.findOneAndUpdate(
    { _id: eventId },
    { $inc: { totalSeats: seats, availableSeats: seats } },
    { new: true, runValidators: true },
  );
  if (!event) throw new AppError(404, "Event not found.");
  return event;
}
