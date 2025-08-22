import express from "express";
import { setupMiddleware } from "./middleware";
import { setupRoutes } from "./routes";
import { errorHandler, notFoundHandler } from "./middleware/error";

export const createApp = (): express.Application => {
  const app = express();

  // Setup middleware
  setupMiddleware(app);

  // Setup routes
  setupRoutes(app);

  // Handle 404 routes
  app.use(notFoundHandler);

  // Error handling middleware (must be last)
  app.use(errorHandler);

  return app;
};
