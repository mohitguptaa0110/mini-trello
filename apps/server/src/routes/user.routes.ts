import { Router } from "express";
import { getUserById, updateProfile } from "../controllers/user.controller";
import { authenticateToken } from "../middleware/auth";

const router: Router = Router();

router.get("/:userId", getUserById);
router.put("/profile", authenticateToken, updateProfile);

export default router;
