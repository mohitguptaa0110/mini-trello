import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config/env";

export interface SSEAuthenticatedRequest extends Request {
  user?: {
    userId: string;
    email: string;
  };
}

export const authenticateSSE = (
  req: SSEAuthenticatedRequest,
  res: Response,
  next: NextFunction
): void => {
  try {
    // For SSE, we can accept token from query parameter or Authorization header
    const token =
      (req.query.token as string) ||
      req.headers.authorization?.replace("Bearer ", "");

    if (!token) {
      res.status(401).json({ error: "No token provided" });
      return;
    }

    try {
      const decoded = jwt.verify(token, config.jwtSecret) as {
        userId: string;
        email: string;
      };

      req.user = decoded;
      next();
    } catch (jwtError) {
      console.error("JWT verification failed:", jwtError);
      res.status(401).json({ error: "Invalid token" });
      return;
    }
  } catch (error) {
    console.error("Authentication error:", error);
    res.status(500).json({ error: "Authentication failed" });
  }
};
