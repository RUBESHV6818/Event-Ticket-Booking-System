export function notFoundHandler(req, res, next) {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.status = 404;
  next(error);
}

export function errorHandler(error, _req, res, _next) {
  const status = error.code === 11000
    ? 409
    : Number.isInteger(error.status) ? error.status : 500;
  const message = status >= 500 && process.env.NODE_ENV === "production"
    ? "Internal server error"
    : status === 409 && error.code === 11000
      ? "A record with that value already exists."
      : error.message;

  res.status(status).json({ error: { message } });
}

