import { authenticateUser, registerUser, toPublicUser } from "../services/auth-service.js";
import { validateLoginInput, validateRegistrationInput } from "../validators/auth.js";
import { createAuthToken } from "../utils/jwt.js";

export async function register(req, res, next) {
  try {
    const input = validateRegistrationInput(req.body);
    const user = await registerUser(input);
    return res.status(201).json({ user: toPublicUser(user), token: createAuthToken(user.id) });
  } catch (error) {
    return next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = validateLoginInput(req.body);
    const user = await authenticateUser(email, password);
    return res.status(200).json({ user: toPublicUser(user), token: createAuthToken(user.id) });
  } catch (error) {
    return next(error);
  }
}

