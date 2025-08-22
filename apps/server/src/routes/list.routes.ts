import { Router } from "express";
import { createCard } from "../controllers/card.controller";
import {
  createList,
  getListById,
  updateList,
  deleteList,
} from "../controllers/list.controller";
import { authenticateToken } from "../middleware/auth";

const router: Router = Router();

// List management
router.post("/", authenticateToken, createList);
router.get("/:listId", authenticateToken, getListById);
router.put("/:listId", authenticateToken, updateList);
router.delete("/:listId", authenticateToken, deleteList);

// Card management within lists
router.post("/:listId/cards", authenticateToken, createCard);

export default router;
