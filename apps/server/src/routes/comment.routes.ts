import { Router } from "express";
import {
  createComment,
  getCardComments,
  updateComment,
  deleteComment,
} from "../controllers/comment.controller";
import { authenticateToken } from "../middleware/auth";

const router: Router = Router();

// All comment routes require authentication
router.use(authenticateToken);

// Comment routes
router.post("/cards/:cardId/comments", createComment);
router.get("/cards/:cardId/comments", getCardComments);
router.put("/comments/:commentId", updateComment);
router.delete("/comments/:commentId", deleteComment);

export default router;
