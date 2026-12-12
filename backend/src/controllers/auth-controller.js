import { authenticateUser, registerUser, toPublicUser } from "../services/auth-service.js";
import { validateLoginInput, validateRegistrationInput } from "../validators/auth.js";
import { createAuthToken } from "../utils/jwt.js";
import { AppError } from "../utils/app-error.js";

export async function register(req, res, next) {
  try {
    const input = validateRegistrationInput(req.body);
    const user = await registerUser(input);
    return res.status(201).json({ user: toPublicUser(user), token: createAuthToken(user.id, undefined, user.role) });
  } catch (error) {
    return next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password, loginAs } = validateLoginInput(req.body);
    const user = await authenticateUser(email, password);
    if (loginAs === "admin" && user.role !== "admin") throw new AppError(403, "This account does not have administrator access.");
    if (loginAs === "user" && user.role === "admin") throw new AppError(403, "This is an administrator account. Please choose Admin login.");
    return res.status(200).json({ user: toPublicUser(user), token: createAuthToken(user.id, undefined, user.role) });
  } catch (error) {
    return next(error);
  }
}

