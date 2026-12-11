import { AppError } from "../utils/app-error.js";

const CREATE_FIELDS = new Set(["eventCode", "name", "venue", "category", "date", "ticketPrice", "totalSeats"]);
const UPDATE_FIELDS = new Set(["eventCode", "name", "venue", "category", "date", "ticketPrice", "totalSeats"]);
const SEARCH_FIELDS = new Set(["name", "venue", "category", "dateFrom", "dateTo", "minPrice", "maxPrice", "page", "limit"]);

function assertObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new AppError(400, "A JSON object is required.");
  }
}

function assertKnownFields(value, allowed) {
  const unexpected = Object.keys(value).find((key) => !allowed.has(key));
  if (unexpected) {
    throw new AppError(400, `Field '${unexpected}' cannot be set.`);
  }
}

function requiredText(value, field, maxLength) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > maxLength) {
    throw new AppError(400, `${field} is required and must be ${maxLength} characters or fewer.`);
  }
  return value.trim();
}

function eventDate(value) {
  if (typeof value !== "string" && !(value instanceof Date)) {
    throw new AppError(400, "Event date must be a valid date and time.");
  }
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime())) {
    throw new AppError(400, "Event date must be a valid date and time.");
  }
  return parsed;
}

function nonNegativeNumber(value, field) {
  if ((typeof value !== "number" && typeof value !== "string") || (typeof value === "string" && !value.trim())) {
    throw new AppError(400, `${field} must be a non-negative number.`);
  }
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number) || number < 0) {
    throw new AppError(400, `${field} must be a non-negative number.`);
  }
  return number;
}

function nonNegativeInteger(value, field) {
  if ((typeof value !== "number" && typeof value !== "string") || (typeof value === "string" && !value.trim())) {
    throw new AppError(400, `${field} must be a non-negative whole number.`);
  }
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(number) || number < 0) {
    throw new AppError(400, `${field} must be a non-negative whole number.`);
  }
  return number;
}

export function validateEventCreate(body) {
  assertObject(body);
  assertKnownFields(body, CREATE_FIELDS);

  return {
    eventCode: requiredText(body.eventCode, "Event code", 40).toUpperCase(),
    name: requiredText(body.name, "Event name", 160),
    venue: requiredText(body.venue, "Venue", 200),
    category: requiredText(body.category, "Category", 80),
    date: eventDate(body.date),
    ticketPrice: nonNegativeNumber(body.ticketPrice, "Ticket price"),
    totalSeats: nonNegativeInteger(body.totalSeats, "Total seats"),
  };
}

export function validateEventUpdate(body) {
  assertObject(body);
  assertKnownFields(body, UPDATE_FIELDS);
  if (Object.keys(body).length === 0) {
    throw new AppError(400, "At least one event field must be provided.");
  }

  const update = {};
  if (Object.hasOwn(body, "eventCode")) update.eventCode = requiredText(body.eventCode, "Event code", 40).toUpperCase();
  if (Object.hasOwn(body, "name")) update.name = requiredText(body.name, "Event name", 160);
  if (Object.hasOwn(body, "venue")) update.venue = requiredText(body.venue, "Venue", 200);
  if (Object.hasOwn(body, "category")) update.category = requiredText(body.category, "Category", 80);
  if (Object.hasOwn(body, "date")) update.date = eventDate(body.date);
  if (Object.hasOwn(body, "ticketPrice")) update.ticketPrice = nonNegativeNumber(body.ticketPrice, "Ticket price");
  if (Object.hasOwn(body, "totalSeats")) update.totalSeats = nonNegativeInteger(body.totalSeats, "Total seats");
  return update;
}

function queryText(value, field) {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || value.trim().length === 0 || value.trim().length > 100) {
    throw new AppError(400, `${field} must be a non-empty string of at most 100 characters.`);
  }
  return value.trim();
}

function queryDate(value, field, endOfDay = false) {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || !value.trim()) throw new AppError(400, `${field} must be a valid date.`);
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime())) throw new AppError(400, `${field} must be a valid date.`);
  if (/^\d{4}-\d{2}-\d{2}$/.test(value) && endOfDay) parsed.setUTCHours(23, 59, 59, 999);
  return parsed;
}

function queryPrice(value, field) {
  if (value === undefined) return undefined;
  return nonNegativeNumber(value, field);
}

function positiveInteger(value, field, max) {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || !/^\d+$/.test(value)) throw new AppError(400, `${field} must be a whole number.`);
  const number = Number(value);
  if (number < 1 || number > max) throw new AppError(400, `${field} must be between 1 and ${max}.`);
  return number;
}

export function validateEventSearchQuery(query) {
  assertObject(query);
  assertKnownFields(query, SEARCH_FIELDS);

  const search = {
    name: queryText(query.name, "Name"),
    venue: queryText(query.venue, "Venue"),
    category: queryText(query.category, "Category"),
    dateFrom: queryDate(query.dateFrom, "dateFrom"),
    dateTo: queryDate(query.dateTo, "dateTo", true),
    minPrice: queryPrice(query.minPrice, "minPrice"),
    maxPrice: queryPrice(query.maxPrice, "maxPrice"),
    page: positiveInteger(query.page, "page", 10000) ?? 1,
    limit: positiveInteger(query.limit, "limit", 100) ?? 20,
  };

  if (search.dateFrom && search.dateTo && search.dateFrom > search.dateTo) {
    throw new AppError(400, "dateFrom must be on or before dateTo.");
  }
  if (search.minPrice !== undefined && search.maxPrice !== undefined && search.minPrice > search.maxPrice) {
    throw new AppError(400, "minPrice must be less than or equal to maxPrice.");
  }

  return search;
}

