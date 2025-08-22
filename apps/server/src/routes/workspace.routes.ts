import { Router } from "express";
import {
  getAllWorkspaces,
  createWorkspace,
  getWorkspaceById,
  getWorkspaceBoards,
  updateWorkspace,
  deleteWorkspace,
} from "../controllers/workspace.controller";
import { authenticateToken } from "../middleware/auth";

const router: Router = Router();

router.get("/", authenticateToken, getAllWorkspaces);
router.post("/", authenticateToken, createWorkspace);
router.get("/:workspaceId/boards", authenticateToken, getWorkspaceBoards);
router.get("/:workspaceId", authenticateToken, getWorkspaceById);
router.put("/:workspaceId", authenticateToken, updateWorkspace);
router.delete("/:workspaceId", authenticateToken, deleteWorkspace);

export default router;
