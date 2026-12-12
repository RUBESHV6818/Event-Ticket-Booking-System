import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

function getSecret() {
  if (!env.jwtSecret) {
    throw new Error("JWT_SECRET is required for authentication.");
  }
  return env.jwtSecret;
}

export function createAuthToken(subject, expiresIn = env.jwtExpiresIn, role) {
  return jwt.sign(role ? { role } : {}, getSecret(), { subject: String(subject), expiresIn });
}

export function verifyAuthToken(token) {
  return jwt.verify(token, getSecret());
}

