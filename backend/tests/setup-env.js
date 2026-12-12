import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const setupDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(setupDirectory, "../..");

dotenv.config({ path: path.join(projectRoot, ".env.test") });
dotenv.config({ path: path.join(projectRoot, ".env") });
process.env.NODE_ENV ??= "test";
process.env.JWT_SECRET ??= "test-only-signing-secret-change-before-deployment";
process.env.JWT_EXPIRES_IN ??= "1h";

