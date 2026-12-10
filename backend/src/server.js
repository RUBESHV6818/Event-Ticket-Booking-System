import { createApp } from "./app.js";
import { connectDatabase } from "./config/database.js";
import { env } from "./config/env.js";

async function startServer() {
  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`API listening on port ${env.port}`);
  });

  try {
    await connectDatabase();
    console.log("MongoDB connected");
  } catch (error) {
    console.error("MongoDB connection failed; API is running without database access:", error.message);
  }

  const shutdown = async () => {
    server.close(async () => {
      const mongoose = await import("mongoose");
      await mongoose.default.disconnect();
      process.exit(0);
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

startServer().catch((error) => {
  console.error("Failed to start API:", error.message);
  process.exitCode = 1;
});

