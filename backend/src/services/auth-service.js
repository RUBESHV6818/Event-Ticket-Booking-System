import User from "../models/User.js";
import { AppError } from "../utils/app-error.js";

export async function registerUser(input) {
  try {
    return await User.create({
      name: input.name,
      email: input.email,
      password: input.password,
      role: "user",
    });
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.email) {
      throw new AppError(409, "An account with this email already exists.");
    }
    throw error;
  }
}

export async function authenticateUser(email, password) {
  const user = await User.findOne({ email }).select("+password");
  const passwordMatches = user ? await user.comparePassword(password) : false;

  if (!passwordMatches) {
    throw new AppError(401, "Invalid email or password.");
  }

  return user;
}

export function toPublicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

