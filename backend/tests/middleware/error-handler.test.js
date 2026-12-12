import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { errorHandler, notFoundHandler } from "../../src/middleware/error-handler.js";

function responseDouble() {
  return {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

describe("error handling middleware", () => {
  afterEach(() => {
    jest.restoreAllMocks();
    process.env.NODE_ENV = "test";
  });

  it("passes a descriptive not-found error to the next handler", () => {
    const next = jest.fn();
    notFoundHandler({ method: "GET", originalUrl: "/missing" }, {}, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({
      status: 404,
      message: "Route not found: GET /missing",
    }));
  });

  it("maps duplicate-key errors to a conflict with a safe message", () => {
    const response = responseDouble();
    errorHandler({ code: 11000, message: "private database details" }, {}, response, jest.fn());

    expect(response.statusCode).toBe(409);
    expect(response.body).toEqual({ error: { message: "A record with that value already exists." } });
  });

  it("preserves application error status and message", () => {
    const response = responseDouble();
    errorHandler({ status: 409, message: "Seats could not be restored." }, {}, response, jest.fn());

    expect(response.statusCode).toBe(409);
    expect(response.body).toEqual({ error: { message: "Seats could not be restored." } });
  });

  it("hides internal server errors in production", () => {
    process.env.NODE_ENV = "production";
    const response = responseDouble();
    errorHandler(new Error("database credentials leaked"), {}, response, jest.fn());

    expect(response.statusCode).toBe(500);
    expect(response.body).toEqual({ error: { message: "Internal server error" } });
  });
});
