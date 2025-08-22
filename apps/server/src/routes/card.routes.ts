import { Router } from "express";
import {
  getAllCards,
  getCardById,
  updateCard,
  deleteCard,
} from "../controllers/card.controller";
import { authenticateToken } from "../middleware/auth";

const router: Router = Router();

router.get("/", getAllCards);
router.get("/:cardId", authenticateToken, getCardById);
router.put("/:cardId", authenticateToken, updateCard);
router.delete("/:cardId", authenticateToken, deleteCard);

export default router;
