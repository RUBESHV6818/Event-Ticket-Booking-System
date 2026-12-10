import { connectDatabase } from "../config/database.js";
import User from "../models/User.js";
import { validateRegistrationInput } from "../validators/auth.js";

async function seedAdmin() {
  const name = process.env.ADMIN_NAME;
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!name || !email || !password) {
    throw new Error("Set ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD in the protected environment before provisioning an administrator.");
  }

  const validated = validateRegistrationInput({ name, email, password });

  await connectDatabase();
  const existing = await User.findOne({ email: validated.email });
  if (existing) {
    existing.role = "admin";
    if (existing.name !== validated.name) existing.name = validated.name;
    await existing.save();
    console.log("Existing account was provisioned as an administrator.");
  } else {
    await User.create({ ...validated, role: "admin" });
    console.log("Administrator account created.");
  }
}

seedAdmin()
  .catch((error) => {
    console.error("Administrator provisioning failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    const mongoose = await import("mongoose");
    await mongoose.default.disconnect();
  });

