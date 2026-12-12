import { describe, expect, it } from "@jest/globals";
import { createAuthToken, verifyAuthToken } from "../../src/utils/jwt.js";
import { requireRoles } from "../../src/middleware/authorize.js";

describe("JWT utilities", () => {
  it("issues and verifies a subject token", () => {
    const token = createAuthToken("507f1f77bcf86cd799439011");
    expect(verifyAuthToken(token).sub).toBe("507f1f77bcf86cd799439011");
  });

  it("includes the authenticated account role in the token", () => {
    const token = createAuthToken("507f1f77bcf86cd799439011", undefined, "admin");
    expect(verifyAuthToken(token)).toMatchObject({ sub: "507f1f77bcf86cd799439011", role: "admin" });
  });

  it("rejects invalid and expired tokens", () => {
    expect(() => verifyAuthToken("not-a-jwt")).toThrow();
    const expired = createAuthToken("507f1f77bcf86cd799439011", "-1s");
    expect(() => verifyAuthToken(expired)).toThrow();
  });
});

describe("role authorization", () => {
  const response = () => ({ statusCode: 0, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } });

  it("rejects unauthenticated users and regular users from admin routes", () => {
    const middleware = requireRoles("admin");
    const missingResponse = response();
    middleware({ user: null }, missingResponse, () => {});
    expect(missingResponse.statusCode).toBe(401);

    const userResponse = response();
    middleware({ user: { role: "user" } }, userResponse, () => {});
    expect(userResponse.statusCode).toBe(403);
  });

  it("allows an authenticated administrator", () => {
    const middleware = requireRoles("admin");
    let nextCalled = false;
    middleware({ user: { role: "admin" } }, response(), () => { nextCalled = true; });
    expect(nextCalled).toBe(true);
  });
});

