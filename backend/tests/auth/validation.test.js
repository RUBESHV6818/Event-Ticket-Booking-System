import { describe, expect, it } from "@jest/globals";
import { validateLoginInput, validateRegistrationInput } from "../../src/validators/auth.js";

function captureError(callback) {
  try {
    callback();
  } catch (error) {
    return error;
  }
  throw new Error("Expected validation to fail.");
}

describe("authentication input validation", () => {
  it("normalizes name and email and strips any client-supplied role", () => {
    const result = validateRegistrationInput({
      name: "  Riya Sen ",
      email: " RIYA@Example.com ",
      password: "Craft@12345",
      role: "admin",
    });

    expect(result).toEqual({ name: "Riya Sen", email: "riya@example.com", password: "Craft@12345" });
  });

  it("rejects missing names, malformed emails, and weak passwords", () => {
    expect(captureError(() => validateRegistrationInput({ name: " ", email: "valid@example.com", password: "Craft@12345" })).status).toBe(400);
    expect(captureError(() => validateRegistrationInput({ name: "Ari", email: "bad", password: "Craft@12345" })).status).toBe(400);
    expect(captureError(() => validateRegistrationInput({ name: "Ari", email: "ari@example.com", password: "short" })).status).toBe(400);
  });

  it("validates login fields and normalizes the email", () => {
    expect(validateLoginInput({ email: " ARI@example.com ", password: "pass" }))
      .toEqual({ email: "ari@example.com", password: "pass", loginAs: "user" });
    expect(validateLoginInput({ email: "ari@example.com", password: "pass", loginAs: "admin" }).loginAs).toBe("admin");
    expect(captureError(() => validateLoginInput({ email: "bad", password: "pass" })).status).toBe(400);
    expect(captureError(() => validateLoginInput({ email: "ari@example.com", password: "pass", loginAs: "superadmin" })).status).toBe(400);
  });
});

