import { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma";
import { AuthenticatedRequest } from "./auth";

export interface BoardPermissionRequest extends AuthenticatedRequest {
  userRole?: string;
  boardId?: string;
}

// Check if user has access to board and get their role
export const checkBoardAccess = async (
  req: BoardPermissionRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user?.userId;
    const boardId = req.params.boardId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    if (!boardId) {
      res.status(400).json({ error: "Board ID is required" });
      return;
    }

    // Check if user is a member of the board and get their role
    const boardMember = await prisma.boardMember.findFirst({
      where: {
        boardId,
        userId,
      },
      include: {
        board: true,
      },
    });

    if (!boardMember) {
      res.status(404).json({ error: "Board not found or access denied" });
      return;
    }

    // Add role and boardId to request for use in controllers
    req.userRole = boardMember.role;
    req.boardId = boardId;

    next();
  } catch (error) {
    console.error("Error checking board access:", error);
    res.status(500).json({ error: "Failed to check board access" });
  }
};

// Check if user has specific permissions
export const requirePermission = (allowedRoles: string[]) => {
  return (
    req: BoardPermissionRequest,
    res: Response,
    next: NextFunction
  ): void => {
    const userRole = req.userRole;

    if (!userRole || !allowedRoles.includes(userRole)) {
      res.status(403).json({
        error: "Insufficient permissions",
        message: `This action requires one of the following roles: ${allowedRoles.join(", ")}`,
        userRole,
        requiredRoles: allowedRoles,
      });
      return;
    }

    next();
  };
};

// Check board permissions for card operations
export const checkCardPermissions = async (
  req: BoardPermissionRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user?.userId;
    const cardId = req.params.cardId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    if (!cardId) {
      res.status(400).json({ error: "Card ID is required" });
      return;
    }

    // Get card with board information
    const card = await prisma.card.findUnique({
      where: { id: cardId },
      include: {
        list: {
          include: {
            board: {
              include: {
                members: {
                  where: {
                    userId,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!card) {
      res.status(404).json({ error: "Card not found" });
      return;
    }

    const boardMember = card.list.board.members[0];
    if (!boardMember) {
      res.status(404).json({ error: "Board not found or access denied" });
      return;
    }

    // Add role and boardId to request
    req.userRole = boardMember.role;
    req.boardId = card.list.boardId;

    next();
  } catch (error) {
    console.error("Error checking card permissions:", error);
    res.status(500).json({ error: "Failed to check card permissions" });
  }
};

// Check permissions for list operations
export const checkListPermissions = async (
  req: BoardPermissionRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user?.userId;
    const listId = req.params.listId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    if (!listId) {
      res.status(400).json({ error: "List ID is required" });
      return;
    }

    // Get list with board information
    const list = await prisma.list.findUnique({
      where: { id: listId },
      include: {
        board: {
          include: {
            members: {
              where: {
                userId,
              },
            },
          },
        },
      },
    });

    if (!list) {
      res.status(404).json({ error: "List not found" });
      return;
    }

    const boardMember = list.board.members[0];
    if (!boardMember) {
      res.status(404).json({ error: "Board not found or access denied" });
      return;
    }

    // Add role and boardId to request
    req.userRole = boardMember.role;
    req.boardId = list.boardId;

    next();
  } catch (error) {
    console.error("Error checking list permissions:", error);
    res.status(500).json({ error: "Failed to check list permissions" });
  }
};
