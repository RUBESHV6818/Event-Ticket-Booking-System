import User from "../models/User.js";
import { verifyAuthToken } from "../utils/jwt.js";

export async function authenticate(req, res, next) {
  const authorization = req.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(authorization);

  if (!match) {
    return res.status(401).json({ error: { message: "Authentication is required." } });
  }

  try {
    const payload = verifyAuthToken(match[1]);
    if (typeof payload.sub !== "string") {
      return res.status(401).json({ error: { message: "Invalid or expired authentication token." } });
    }

    const user = await User.findById(payload.sub);
    if (!user) {
      return res.status(401).json({ error: { message: "Invalid or expired authentication token." } });
    }

    req.user = { id: user.id, name: user.name, email: user.email, role: user.role };
    return next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError" || error.name === "CastError") {
      return res.status(401).json({ error: { message: "Invalid or expired authentication token." } });
    }
    return next(error);
  }
}

