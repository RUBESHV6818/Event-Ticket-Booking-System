import serverless from "serverless-http";
import { createApp } from "../../src/app.js";
import { connectDatabase } from "../../src/config/database.js";

const expressHandler = serverless(createApp());

export async function handler(event, context) {
  context.callbackWaitsForEmptyEventLoop = false;

  try {
    await connectDatabase();
  } catch {
    console.error("MongoDB connection unavailable for this API request.");
    return {
      statusCode: 503,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ error: { message: "The service is temporarily unavailable. Please try again." } }),
    };
  }

  return expressHandler(event, context);
}
