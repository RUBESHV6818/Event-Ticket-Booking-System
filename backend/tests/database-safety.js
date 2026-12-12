import mongoose from "mongoose";

function databaseNameFromUri(uri, variableName) {
  if (typeof uri !== "string" || !uri.trim()) {
    throw new Error(`${variableName} is required to verify MongoDB test database isolation.`);
  }

  let parsed;
  try {
    parsed = new URL(uri);
  } catch {
    throw new Error(`${variableName} must be a valid MongoDB connection URI.`);
  }

  if (!["mongodb:", "mongodb+srv:"].includes(parsed.protocol)) {
    throw new Error(`${variableName} must use the mongodb:// or mongodb+srv:// scheme.`);
  }

  let name;
  try {
    name = decodeURIComponent(parsed.pathname.replace(/^\/+/, ""));
  } catch {
    throw new Error(`${variableName} contains an invalid encoded database name.`);
  }
  if (!name || name.includes("/") || name.includes("\\")) {
    throw new Error(`${variableName} must include one explicit MongoDB database name in its path.`);
  }

  return name;
}

export function assertSafeTestDatabaseUri(testUri, developmentUri) {
  const testDatabaseName = databaseNameFromUri(testUri, "MONGODB_TEST_URI");
  const developmentDatabaseName = databaseNameFromUri(developmentUri, "MONGODB_URI");

  if (testDatabaseName.toLocaleLowerCase("en-US") === developmentDatabaseName.toLocaleLowerCase("en-US")) {
    throw new Error(
      `Unsafe test database configuration: MONGODB_TEST_URI and MONGODB_URI both select '${testDatabaseName}'. ` +
      "Use a different test database name. No database connection or collection cleanup was attempted.",
    );
  }

  return testUri;
}

export async function connectTestDatabase({
  testUri = process.env.MONGODB_TEST_URI,
  developmentUri = process.env.MONGODB_URI,
  connect = (uri, options) => mongoose.connect(uri, options),
} = {}) {
  const safeTestUri = assertSafeTestDatabaseUri(testUri, developmentUri);
  return connect(safeTestUri, { serverSelectionTimeoutMS: 10000 });
}
