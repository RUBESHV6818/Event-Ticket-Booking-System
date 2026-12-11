import mongoose from "mongoose";
import Event from "../models/Event.js";
import { connectDatabase } from "../config/database.js";

const demoEvents = [
  {
    eventCode: "DEMO-CHN-001",
    name: "Aniruth Live Sessions (Sample)",
    venue: "Chennai Arts Hall",
    category: "Music",
    date: new Date("2026-12-22T19:30:00+05:30"),
    ticketPrice: 1500,
    totalSeats: 120,
    availableSeats: 120,
  },
  {
    eventCode: "DEMO-CHN-002",
    name: "Blue Room Jazz (Sample)",
    venue: "Mylapore Social Club",
    category: "Music",
    date: new Date("2026-12-18T20:00:00+05:30"),
    ticketPrice: 900,
    totalSeats: 60,
    availableSeats: 60,
  },
  {
    eventCode: "DEMO-CHN-003",
    name: "Marina Night Market (Sample)",
    venue: "Marina Arts Walk, Chennai",
    category: "Community",
    date: new Date("2026-12-27T17:00:00+05:30"),
    ticketPrice: 250,
    totalSeats: 240,
    availableSeats: 240,
  },
];

try {
  await connectDatabase();
  let inserted = 0;

  for (const event of demoEvents) {
    const result = await Event.updateOne(
      { eventCode: event.eventCode },
      { $setOnInsert: event },
      { upsert: true },
    );
    inserted += result.upsertedCount;
  }

  console.log(`${inserted} demo event${inserted === 1 ? "" : "s"} added. Existing demo events were left unchanged.`);
} catch (error) {
  console.error("Demo events could not be added:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
