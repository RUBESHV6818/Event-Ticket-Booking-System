import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { requireRoles } from "../middleware/authorize.js";
import { create, list, remove, search, update } from "../controllers/event-controller.js";

const router = Router();
const adminOnly = [authenticate, requireRoles("admin")];

router.post("/", ...adminOnly, create);
router.get("/search", search);
router.get("/", list);
router.put("/:id", ...adminOnly, update);
router.delete("/:id", ...adminOnly, remove);

export default router;

