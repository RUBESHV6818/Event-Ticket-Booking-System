import { getAdminBooking, getDashboardStats, listAdminBookings, listAdminEvents } from "../services/admin-service.js";

export async function dashboard(_req, res, next) {
  try { return res.status(200).json({ stats: await getDashboardStats() }); }
  catch (error) { return next(error); }
}

export async function events(req, res, next) {
  try { return res.status(200).json(await listAdminEvents(req.query)); }
  catch (error) { return next(error); }
}

export async function bookings(req, res, next) {
  try { return res.status(200).json(await listAdminBookings(req.query)); }
  catch (error) { return next(error); }
}

export async function bookingDetails(req, res, next) {
  try { return res.status(200).json({ booking: await getAdminBooking(req.params.id) }); }
  catch (error) { return next(error); }
}
