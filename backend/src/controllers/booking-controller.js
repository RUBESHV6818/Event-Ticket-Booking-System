import { addEventSeats, cancelBooking, createBooking, listUserBookings } from "../services/booking-service.js";
import { validateBookingCreate, validateSeatAddition } from "../validators/booking.js";

export async function book(req, res, next) {
  try {
    const { tickets } = validateBookingCreate(req.body);
    const booking = await createBooking(req.params.id, req.user.id, tickets);
    return res.status(201).json({ booking });
  } catch (error) {
    return next(error);
  }
}

export async function mine(req, res, next) {
  try {
    const bookings = await listUserBookings(req.user.id);
    return res.status(200).json({ bookings });
  } catch (error) {
    return next(error);
  }
}

export async function cancel(req, res, next) {
  try {
    const booking = await cancelBooking(req.params.id, req.user.id);
    return res.status(200).json({ booking });
  } catch (error) {
    return next(error);
  }
}

export async function addSeats(req, res, next) {
  try {
    const seats = validateSeatAddition(req.body);
    const event = await addEventSeats(req.params.id, seats);
    return res.status(200).json({ event });
  } catch (error) {
    return next(error);
  }
}
