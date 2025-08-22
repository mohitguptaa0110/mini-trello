import { Express } from "express";
import authRoutes from "./auth.routes";
import userRoutes from "./user.routes";
import workspaceRoutes from "./workspace.routes";
import boardRoutes from "./board.routes";
import cardRoutes from "./card.routes";
import listRoutes from "./list.routes";
import sseRoutes from "./sse.routes";
import commentRoutes from "./comment.routes";

export const setupRoutes = (app: Express): void => {
  // Root API endpoint - must come before health routes
  app.get("/api", (req, res) => {
    res.json({
      message: "Mini Trello API",
      version: "1.0.0",
      endpoints: {
        health: "GET /api/health",
        auth: {
          signup: "POST /api/auth/signup",
          login: "POST /api/auth/login",
          profile: "GET /api/auth/profile",
        },
        users: {
          list: "GET /api/users",
          profile: "GET /api/users/:id",
        },
        workspaces: {
          list: "GET /api/workspaces",
          create: "POST /api/workspaces",
          get: "GET /api/workspaces/:id",
          boards: "GET /api/workspaces/:id/boards",
          update: "PUT /api/workspaces/:id",
          delete: "DELETE /api/workspaces/:id",
        },
        boards: {
          list: "GET /api/boards?workspaceId={id}",
          create: "POST /api/boards (with workspaceId in body)",
          get: "GET /api/boards/:id",
          update: "PUT /api/boards/:id",
          delete: "DELETE /api/boards/:id",
          search: "GET /api/boards/:id/search?q=query",
        },
        lists: {
          create: "POST /api/lists",
          get: "GET /api/lists/:id",
          update: "PUT /api/lists/:id",
          delete: "DELETE /api/lists/:id",
          cards: "POST /api/lists/:listId/cards",
        },
        cards: {
          create: "POST /api/lists/:listId/cards",
          get: "GET /api/cards/:id",
          update: "PUT /api/cards/:id",
          delete: "DELETE /api/cards/:id",
        },
        sse: {
          board: "GET /api/sse/board/:boardId",
          workspace: "GET /api/sse/workspace/:workspaceId",
          stats: "GET /api/sse/stats",
        },
      },
    });
  });

  // API routes
  app.use("/api/auth", authRoutes);
  app.use("/api/users", userRoutes);
  app.use("/api/workspaces", workspaceRoutes);
  app.use("/api/boards", boardRoutes);
  app.use("/api/cards", cardRoutes);
  app.use("/api/lists", listRoutes);
  app.use("/api/sse", sseRoutes);
  app.use("/api", commentRoutes);
};
