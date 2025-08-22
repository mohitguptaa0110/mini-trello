import { Response } from "express";
import { v4 as uuidv4 } from "uuid";
import { AuthenticatedRequest } from "../middleware/auth";
import { SSEAuthenticatedRequest } from "../middleware/sse-auth";
import { sseService } from "../services/sse.service";
import { prisma } from "../lib/prisma";

export const connectToBoard = async (
  req: SSEAuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { boardId } = req.params;
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Verify user has access to the board
    const board = await prisma.board.findFirst({
      where: {
        id: boardId,
        members: {
          some: {
            userId: userId,
          },
        },
      },
      select: {
        id: true,
        workspaceId: true,
      },
    });

    if (!board) {
      res.status(404).json({ error: "Board not found or access denied" });
      return;
    }

    const clientId = uuidv4();

    sseService.addClient({
      id: clientId,
      response: res,
      userId,
      boardId: board.id,
      workspaceId: board.workspaceId,
    });

    console.log(`SSE client ${clientId} connected to board ${boardId}`);
  } catch (error) {
    console.error("Error connecting to board SSE:", error);
    res.status(500).json({ error: "Failed to establish SSE connection" });
  }
};

export const connectToWorkspace = async (
  req: SSEAuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { workspaceId } = req.params;
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Verify user has access to at least one board in the workspace
    const userBoards = await prisma.board.findFirst({
      where: {
        workspaceId,
        members: {
          some: {
            userId: userId,
          },
        },
      },
      select: {
        id: true,
      },
    });

    if (!userBoards) {
      res.status(404).json({ error: "Workspace not found or access denied" });
      return;
    }

    const clientId = uuidv4();

    sseService.addClient({
      id: clientId,
      response: res,
      userId,
      workspaceId,
    });

    console.log(`SSE client ${clientId} connected to workspace ${workspaceId}`);
  } catch (error) {
    console.error("Error connecting to workspace SSE:", error);
    res.status(500).json({ error: "Failed to establish SSE connection" });
  }
};

export const getSSEStats = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { boardId } = req.params;

    if (boardId) {
      // Verify user has access to the board
      const board = await prisma.board.findFirst({
        where: {
          id: boardId,
          members: {
            some: {
              userId: userId,
            },
          },
        },
      });

      if (!board) {
        res.status(404).json({ error: "Board not found or access denied" });
        return;
      }

      const boardClients = sseService.getBoardClients(boardId);
      res.json({
        boardId,
        connectedClients: boardClients.length,
        totalClients: sseService.getClientCount(),
      });
    } else {
      res.json({
        totalClients: sseService.getClientCount(),
      });
    }
  } catch (error) {
    console.error("Error getting SSE stats:", error);
    res.status(500).json({ error: "Failed to get SSE stats" });
  }
};
