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

  it("rejects non-object payloads and registration values with invalid types or excessive lengths", () => {
    for (const body of [null, [], "not-an-object"]) {
      expect(captureError(() => validateRegistrationInput(body)).status).toBe(400);
      expect(captureError(() => validateLoginInput(body)).status).toBe(400);
    }
    expect(captureError(() => validateRegistrationInput({ name: "n".repeat(121), email: "a@example.com", password: "Craft@12345" })).status).toBe(400);
    expect(captureError(() => validateRegistrationInput({ name: "Ari", email: 42, password: "Craft@12345" })).status).toBe(400);
    expect(captureError(() => validateRegistrationInput({ name: "Ari", email: `${"a".repeat(245)}@example.com`, password: "Craft@12345" })).status).toBe(400);
    for (const password of ["12345678", "abcdefgh", "A1".repeat(65)]) {
      expect(captureError(() => validateRegistrationInput({ name: "Ari", email: "ari@example.com", password })).status).toBe(400);
    }
  });

  it("rejects non-string login credentials", () => {
    expect(captureError(() => validateLoginInput({ email: 42, password: "pass" })).status).toBe(400);
    expect(captureError(() => validateLoginInput({ email: "ari@example.com", password: 42 })).status).toBe(400);
  });

  it("validates login fields and normalizes the email", () => {
    expect(validateLoginInput({ email: " ARI@example.com ", password: "pass" }))
      .toEqual({ email: "ari@example.com", password: "pass", loginAs: "user" });
    expect(validateLoginInput({ email: "ari@example.com", password: "pass", loginAs: "admin" }).loginAs).toBe("admin");
    expect(captureError(() => validateLoginInput({ email: "bad", password: "pass" })).status).toBe(400);
    expect(captureError(() => validateLoginInput({ email: "ari@example.com", password: "pass", loginAs: "superadmin" })).status).toBe(400);
  });
});

