import mongoose from "mongoose";
import { env } from "./env.js";

let connectionPromise;
let connectionUri;
let connectionPending = false;

export async function connectDatabase(uri = env.mongoUri) {
  if (!uri) {
    throw new Error("MONGODB_URI is required to connect to the database.");
  }

  if (connectionPending) {
    if (connectionUri !== uri) {
      throw new Error("Mongoose is already connecting to a different database URI.");
    }
    return connectionPromise;
  }

  if (mongoose.connection.readyState === 1) {
    if (connectionUri !== uri) {
      throw new Error("Mongoose is already connected to a different database URI.");
    }
    return mongoose.connection;
  }

  if (mongoose.connection.readyState === 0) {
    connectionPromise = undefined;
    connectionUri = undefined;
  }

  connectionUri = uri;
  connectionPending = true;
  connectionPromise = mongoose.connect(uri)
    .then(() => {
      connectionPending = false;
      return mongoose.connection;
    })
    .catch((error) => {
      connectionPromise = undefined;
      connectionUri = undefined;
      connectionPending = false;
      throw error;
    });

  return connectionPromise;
}

