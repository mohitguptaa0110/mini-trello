import { Router } from "express";
import { signup, login, getProfile } from "../controllers/auth.controller";
import { authenticateToken } from "../middleware/auth";

const router: Router = Router();

router.post("/signup", signup);
router.post("/login", login);
router.get("/profile", authenticateToken, getProfile);

export default router;
