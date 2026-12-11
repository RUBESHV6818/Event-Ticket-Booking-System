import { deleteEvent, createEvent, listUpcomingEvents, searchUpcomingEvents, updateEvent } from "../services/event-service.js";
import { validateEventCreate, validateEventSearchQuery, validateEventUpdate } from "../validators/event.js";

export async function create(req, res, next) {
  try {
    const input = validateEventCreate(req.body);
    const event = await createEvent(input);
    return res.status(201).json({ event });
  } catch (error) {
    return next(error);
  }
}

export async function list(req, res, next) {
  try {
    const search = validateEventSearchQuery(req.query);
    return res.status(200).json(await listUpcomingEvents(search));
  } catch (error) {
    return next(error);
  }
}

export async function search(req, res, next) {
  try {
    const query = validateEventSearchQuery(req.query);
    return res.status(200).json(await searchUpcomingEvents(query));
  } catch (error) {
    return next(error);
  }
}

export async function update(req, res, next) {
  try {
    const updates = validateEventUpdate(req.body);
    const event = await updateEvent(req.params.id, updates);
    return res.status(200).json({ event });
  } catch (error) {
    return next(error);
  }
}

export async function remove(req, res, next) {
  try {
    await deleteEvent(req.params.id);
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
}

