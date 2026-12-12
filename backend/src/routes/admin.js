import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { requireRoles } from "../middleware/authorize.js";
import { bookingDetails, bookings, dashboard, events } from "../controllers/admin-controller.js";

const router = Router();
router.use(authenticate, requireRoles("admin"));
router.get("/dashboard", dashboard);
router.get("/events", events);
router.get("/bookings", bookings);
router.get("/bookings/:id", bookingDetails);

export default router;
