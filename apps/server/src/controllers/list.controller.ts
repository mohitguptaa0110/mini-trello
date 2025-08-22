import { Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { AuthenticatedRequest } from "../middleware/auth";
import { sseService } from "../services/sse.service";

export const createList = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { title, boardId } = req.body;
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Validation
    if (!title?.trim() || !boardId) {
      res.status(400).json({
        error: "Validation error",
        message: "Title and board ID are required",
      });
      return;
    }

    // Check if board exists and user has admin access
    const board = await prisma.board.findFirst({
      where: {
        id: boardId,
        members: {
          some: {
            userId: userId,
            role: "admin", // Only admins can create lists
          },
        },
      },
    });

    if (!board) {
      res.status(404).json({
        error: "Board not found or insufficient permissions",
        message: "Only board admins can create lists",
      });
      return;
    }

    // Get the highest position in the board
    const lastList = await prisma.list.findFirst({
      where: { boardId },
      orderBy: { position: "desc" },
    });

    const position = lastList ? lastList.position + 1000 : 1000;

    // Create list
    const list = await prisma.list.create({
      data: {
        title: title.trim(),
        boardId,
        position,
      },
      include: {
        cards: {
          include: {
            assignees: {
              include: {
                user: {
                  select: {
                    id: true,
                    name: true,
                    email: true,
                  },
                },
              },
            },
            comments: {
              include: {
                author: {
                  select: {
                    id: true,
                    name: true,
                    email: true,
                  },
                },
              },
              orderBy: { createdAt: "desc" },
            },
          },
          orderBy: { position: "asc" },
        },
      },
    });

    // Log activity
    const activity = await prisma.activity.create({
      data: {
        type: "list_created",
        data: {
          listId: list.id,
          listTitle: list.title,
          userId,
        },
        boardId: boardId,
      },
    });

    // Broadcast list activity via SSE
    sseService.broadcastListActivity({
      id: activity.id,
      type: activity.type,
      data: activity.data,
      boardId: boardId,
      userId,
      timestamp: activity.createdAt,
    });

    res.status(201).json(list);
  } catch (error) {
    console.error("Error creating list:", error);
    res.status(500).json({ error: "Failed to create list" });
  }
};

export const getListById = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { listId } = req.params;
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const list = await prisma.list.findFirst({
      where: {
        id: listId,
        board: {
          members: {
            some: {
              userId: userId,
            },
          },
        },
      },
      include: {
        board: {
          select: {
            id: true,
            title: true,
          },
        },
        cards: {
          include: {
            assignees: {
              include: {
                user: {
                  select: {
                    id: true,
                    name: true,
                    email: true,
                  },
                },
              },
            },
            comments: {
              include: {
                author: {
                  select: {
                    id: true,
                    name: true,
                    email: true,
                  },
                },
              },
              orderBy: { createdAt: "desc" },
            },
          },
          orderBy: { position: "asc" },
        },
      },
    });

    if (!list) {
      res.status(404).json({ error: "List not found or access denied" });
      return;
    }

    res.json(list);
  } catch (error) {
    console.error("Error fetching list:", error);
    res.status(500).json({ error: "Failed to fetch list" });
  }
};

export const updateList = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { listId } = req.params;
    const { title, position } = req.body;
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Find the list and verify admin access
    const existingList = await prisma.list.findFirst({
      where: {
        id: listId,
        board: {
          members: {
            some: {
              userId: userId,
              role: "admin", // Only admins can update lists
            },
          },
        },
      },
      include: {
        board: true,
      },
    });

    if (!existingList) {
      res.status(404).json({
        error: "List not found or insufficient permissions",
        message: "Only board admins can update lists",
      });
      return;
    }

    // Prepare update data
    const updateData: any = {};
    if (title !== undefined) updateData.title = title.trim();
    if (position !== undefined) updateData.position = position;

    // Update the list
    const updatedList = await prisma.list.update({
      where: { id: listId },
      data: updateData,
      include: {
        cards: {
          include: {
            assignees: {
              include: {
                user: {
                  select: {
                    id: true,
                    name: true,
                    email: true,
                  },
                },
              },
            },
            comments: {
              include: {
                author: {
                  select: {
                    id: true,
                    name: true,
                    email: true,
                  },
                },
              },
              orderBy: { createdAt: "desc" },
            },
          },
          orderBy: { position: "asc" },
        },
      },
    });

    // Log activity if title changed
    if (title && title !== existingList.title) {
      const activity = await prisma.activity.create({
        data: {
          type: "list_updated",
          data: {
            listId: updatedList.id,
            oldTitle: existingList.title,
            newTitle: updatedList.title,
            userId,
          },
          boardId: existingList.boardId,
        },
      });

      // Broadcast list activity via SSE
      sseService.broadcastListActivity({
        id: activity.id,
        type: activity.type,
        data: activity.data,
        boardId: existingList.boardId,
        userId,
        timestamp: activity.createdAt,
      });
    }

    res.json(updatedList);
  } catch (error) {
    console.error("Error updating list:", error);
    res.status(500).json({ error: "Failed to update list" });
  }
};

export const deleteList = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { listId } = req.params;
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Find the list and verify admin access
    const list = await prisma.list.findFirst({
      where: {
        id: listId,
        board: {
          members: {
            some: {
              userId: userId,
              role: "admin", // Only admins can delete lists
            },
          },
        },
      },
      include: {
        board: true,
        cards: true,
      },
    });

    if (!list) {
      res.status(404).json({
        error: "List not found or insufficient permissions",
        message: "Only board admins can delete lists",
      });
      return;
    }

    // Delete the list (cards will be cascade deleted)
    await prisma.list.delete({
      where: { id: listId },
    });

    // Log activity
    const activity = await prisma.activity.create({
      data: {
        type: "list_deleted",
        data: {
          listTitle: list.title,
          cardCount: list.cards.length,
          userId,
        },
        boardId: list.boardId,
      },
    });

    // Broadcast list activity via SSE
    sseService.broadcastListActivity({
      id: activity.id,
      type: activity.type,
      data: activity.data,
      boardId: list.boardId,
      userId,
      timestamp: activity.createdAt,
    });

    res.json({ message: "List deleted successfully" });
  } catch (error) {
    console.error("Error deleting list:", error);
    res.status(500).json({ error: "Failed to delete list" });
  }
};
