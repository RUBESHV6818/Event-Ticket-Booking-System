import dotenv from "dotenv";
import path from "node:path";

dotenv.config({ path: path.resolve(process.cwd(), "../.env.test") });
process.env.NODE_ENV ??= "test";
process.env.JWT_SECRET ??= "test-only-signing-secret-change-before-deployment";
process.env.JWT_EXPIRES_IN ??= "1h";

