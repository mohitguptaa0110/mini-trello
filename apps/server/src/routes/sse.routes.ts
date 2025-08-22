import { Router } from "express";
import { authenticateToken } from "../middleware/auth";
import { authenticateSSE } from "../middleware/sse-auth";
import {
  connectToBoard,
  connectToWorkspace,
  getSSEStats,
} from "../controllers/sse.controller";

const router: Router = Router();

// SSE connections (use special SSE auth that supports query params)
router.get("/board/:boardId", authenticateSSE, connectToBoard);
router.get("/workspace/:workspaceId", authenticateSSE, connectToWorkspace);

// SSE stats (regular auth)
router.get("/stats", authenticateToken, getSSEStats);
router.get("/stats/board/:boardId", authenticateToken, getSSEStats);

export default router;
