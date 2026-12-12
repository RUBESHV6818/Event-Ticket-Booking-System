import { AppError } from "../utils/app-error.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function validateRegistrationInput(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AppError(400, "A JSON object is required.");
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = normalizeEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";

  if (!name || name.length > 120) {
    throw new AppError(400, "Name is required and must be 120 characters or fewer.");
  }
  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    throw new AppError(400, "A valid email address is required.");
  }
  if (password.length < 8 || password.length > 128 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw new AppError(400, "Password must be 8 to 128 characters and include at least one letter and one number.");
  }

  return { name, email, password };
}

export function validateLoginInput(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AppError(400, "A JSON object is required.");
  }

  const email = normalizeEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";
  const loginAs = body.loginAs === undefined ? "user" : body.loginAs;
  if (!EMAIL_PATTERN.test(email) || email.length > 254 || !password) {
    throw new AppError(400, "A valid email and password are required.");
  }
  if (!["user", "admin"].includes(loginAs)) throw new AppError(400, "Choose a valid login type.");

  return { email, password, loginAs };
}

