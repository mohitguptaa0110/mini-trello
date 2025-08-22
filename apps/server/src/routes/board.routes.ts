import { Router } from "express";
import {
  createBoard,
  getBoards,
  getBoardById,
  searchBoard,
  updateBoard,
  deleteBoard,
  getUnsplashImages,
  inviteUserToBoard,
  getBoardMembers,
  removeBoardMember,
  searchUsersForInvite,
} from "../controllers/board.controller";
import { authenticateToken } from "../middleware/auth";

const router: Router = Router();

router.get("/", authenticateToken, getBoards);
router.post("/", authenticateToken, createBoard);
router.get("/images", authenticateToken, getUnsplashImages);
router.get("/:boardId", authenticateToken, getBoardById);
router.put("/:boardId", authenticateToken, updateBoard);
router.delete("/:boardId", authenticateToken, deleteBoard);
router.get("/:boardId/search", authenticateToken, searchBoard);

// Member management routes
router.get("/:boardId/members", authenticateToken, getBoardMembers);
router.post("/:boardId/invite", authenticateToken, inviteUserToBoard);
router.delete(
  "/:boardId/members/:memberId",
  authenticateToken,
  removeBoardMember
);
router.get("/:boardId/users/search", authenticateToken, searchUsersForInvite);

export default router;
