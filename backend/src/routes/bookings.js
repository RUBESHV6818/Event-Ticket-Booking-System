import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { cancel, mine } from "../controllers/booking-controller.js";

const router = Router();

router.use(authenticate);
router.get("/me", mine);
router.post("/:id/cancel", cancel);

export default router;
