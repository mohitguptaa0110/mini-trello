import dotenv from "dotenv";

// Load environment variables
dotenv.config();

export const config = {
  port: process.env.PORT || 8000,
  nodeEnv: process.env.NODE_ENV || "development",
  databaseUrl: process.env.DATABASE_URL || "",
  jwtSecret:
    process.env.JWT_SECRET || "your-super-secret-jwt-key-change-in-production",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "24h",
  unsplashAccessKey: process.env.NEXT_UNSPLASH_ACCESS_KEY || "",
  unsplashSecretKey: process.env.NEXT_UNSPLASH_SECRET_KEY || "",
  cors: {
    origin: process.env.CORS_ORIGIN || "http://localhost:3000",
    credentials: true,
  },
} as const;

// Validate required environment variables
if (!config.databaseUrl) {
  throw new Error("DATABASE_URL environment variable is required");
}

if (
  config.nodeEnv === "production" &&
  config.jwtSecret === "your-super-secret-jwt-key-change-in-production"
) {
  throw new Error("JWT_SECRET must be set in production");
}
