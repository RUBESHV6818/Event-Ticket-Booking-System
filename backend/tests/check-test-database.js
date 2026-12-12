import "./setup-env.js";
import { assertSafeTestDatabaseUri } from "./database-safety.js";

try {
  assertSafeTestDatabaseUri(process.env.MONGODB_TEST_URI, process.env.MONGODB_URI);
} catch (error) {
  console.error(`Test database safety check failed: ${error.message}`);
  process.exitCode = 1;
}
