import { AppError } from "../utils/app-error.js";

export function validateBookingCreate(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AppError(400, "A JSON object is required.");
  }
  const fields = Object.keys(body);
  if (fields.some((field) => field !== "tickets")) {
    throw new AppError(400, "Only the ticket count may be provided.");
  }
  if (typeof body.tickets !== "number" || !Number.isInteger(body.tickets) || body.tickets < 1) {
    throw new AppError(400, "Ticket count must be a whole number of at least one.");
  }
  return { tickets: body.tickets };
}

export function validateSeatAddition(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AppError(400, "A JSON object is required.");
  }
  const fields = Object.keys(body);
  if (fields.length !== 1 || fields[0] !== "seats") {
    throw new AppError(400, "Only the number of seats to add may be provided.");
  }
  if (typeof body.seats !== "number" || !Number.isInteger(body.seats) || body.seats < 1) {
    throw new AppError(400, "Seats to add must be a positive whole number.");
  }
  return body.seats;
}
