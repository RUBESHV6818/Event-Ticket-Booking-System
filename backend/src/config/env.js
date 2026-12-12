import dotenv from "dotenv";
import path from "node:path";

const requestedEnvironment = process.env.NODE_ENV ?? "development";

if (!process.env.AWS_LAMBDA_FUNCTION_NAME && process.env.NETLIFY !== "true") {
  const workingDirectory = process.cwd();
  const backendDirectory = path.basename(workingDirectory) === "backend"
    ? workingDirectory
    : path.resolve(workingDirectory, "backend");

  dotenv.config({ path: path.join(backendDirectory, `.env.${requestedEnvironment}`) });
  dotenv.config({ path: path.join(backendDirectory, ".env") });
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: Number(process.env.PORT ?? 5000),
  mongoUri: process.env.MONGODB_URI,
  clientOrigin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "1d",
};

