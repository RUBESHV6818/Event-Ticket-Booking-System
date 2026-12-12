import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { requireRoles } from "../middleware/authorize.js";
import { create, list, remove, search, update } from "../controllers/event-controller.js";
import { addSeats, book } from "../controllers/booking-controller.js";

const router = Router();
const adminOnly = [authenticate, requireRoles("admin")];

router.post("/", ...adminOnly, create);
router.get("/search", authenticate, search);
router.get("/", authenticate, list);
router.post("/:id/book", authenticate, book);
router.post("/:id/add-seats", ...adminOnly, addSeats);
router.put("/:id", ...adminOnly, update);
router.delete("/:id", ...adminOnly, remove);

export default router;

