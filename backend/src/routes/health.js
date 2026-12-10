import { Router } from "express";
import mongoose from "mongoose";

const router = Router();

router.get("/", (_req, res) => {
  const databaseStates = ["disconnected", "connected", "connecting", "disconnecting"];
  const database = databaseStates[mongoose.connection.readyState] ?? "unknown";
  res.status(200).json({ status: "ok", database });
});

export default router;

