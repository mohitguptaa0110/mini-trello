import { Request, Response, NextFunction } from "express";

export const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  console.error("Error:", err);

  // Prisma errors
  if (err.code && err.code.startsWith("P")) {
    res.status(400).json({
      error: "Database error",
      message: "Invalid request or constraint violation",
    });
    return;
  }

  // Validation errors
  if (err.name === "ValidationError") {
    res.status(400).json({
      error: "Validation error",
      message: err.message,
    });
    return;
  }

  // Default error
  res.status(500).json({
    error: "Internal server error",
    message:
      process.env.NODE_ENV === "development"
        ? err.message
        : "Something went wrong",
  });
};

export const notFoundHandler = (req: Request, res: Response): void => {
  res.status(404).json({
    error: "Not found",
    message: `Route ${req.method} ${req.path} not found`,
  });
};
