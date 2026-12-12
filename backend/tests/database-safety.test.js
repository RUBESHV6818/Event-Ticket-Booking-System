import { describe, expect, it, jest } from "@jest/globals";
import { assertSafeTestDatabaseUri, connectTestDatabase } from "./database-safety.js";

describe("test database safety guard", () => {
  const developmentUri = "mongodb://localhost:27017/gather_development";

  it("rejects a missing test URI with an actionable error", () => {
    expect(() => assertSafeTestDatabaseUri(undefined, developmentUri))
      .toThrow("MONGODB_TEST_URI is required");
  });

  it("rejects the development database even when URI query parameters differ", () => {
    const testUri = "mongodb://localhost:27017/gather_development?retryWrites=true&w=majority";
    expect(() => assertSafeTestDatabaseUri(testUri, developmentUri))
      .toThrow("both select 'gather_development'");
  });

  it("accepts a different explicit database name and ignores URI query options", () => {
    const testUri = "mongodb://localhost:27017/gather_tests?authSource=admin&retryWrites=true";
    expect(assertSafeTestDatabaseUri(testUri, developmentUri)).toBe(testUri);
  });

  it("rejects the unsafe configuration before connecting or clearing collections", async () => {
    const connect = jest.fn();
    const clearCollections = jest.fn();
    const testUri = "mongodb://localhost:27017/gather_development?appName=jest";
    const setupIntegrationDatabase = async () => {
      await connectTestDatabase({ testUri, developmentUri, connect });
      await clearCollections();
    };

    await expect(setupIntegrationDatabase()).rejects.toThrow("No database connection or collection cleanup was attempted");
    expect(connect).not.toHaveBeenCalled();
    expect(clearCollections).not.toHaveBeenCalled();
  });

  it("rejects a URI without an explicit database name", () => {
    expect(() => assertSafeTestDatabaseUri("mongodb://localhost:27017/?retryWrites=true", developmentUri))
      .toThrow("MONGODB_TEST_URI must include one explicit MongoDB database name");
  });
});
