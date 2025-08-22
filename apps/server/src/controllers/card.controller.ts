import { Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { AuthenticatedRequest } from "../middleware/auth";
import { sseService } from "../services/sse.service";

export const getAllCards = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const cards = await prisma.card.findMany({
      include: {
        list: {
          include: {
            board: true,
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
        },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json(cards);
  } catch (error) {
    console.error("Error fetching cards:", error);
    res.status(500).json({ error: "Failed to fetch cards" });
  }
};

export const createCard = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { listId } = req.params;
    const { title, description, dueDate, labels } = req.body;
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Validate required fields
    if (!title?.trim()) {
      res.status(400).json({ error: "Title is required" });
      return;
    }

    // Check if list exists and verify user permissions
    const list = await prisma.list.findUnique({
      where: { id: listId },
      include: {
        board: {
          include: {
            members: {
              where: {
                userId: userId,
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

    // Check user permissions - members and admins can create cards, but not viewers
    const userMembership = list.board.members[0];
    if (!userMembership) {
      res.status(404).json({ error: "Board not found or access denied" });
      return;
    }

    if (userMembership.role === "viewer") {
      res.status(403).json({
        error: "Insufficient permissions",
        message: "Viewers cannot create cards",
        userRole: userMembership.role,
      });
      return;
    }

    // Get the highest position in the list
    const lastCard = await prisma.card.findFirst({
      where: { listId },
      orderBy: { position: "desc" },
    });

    const position = lastCard ? lastCard.position + 1000 : 1000;

    // Create card
    const card = await prisma.card.create({
      data: {
        title: title.trim(),
        description: description?.trim() || null,
        listId,
        position,
        dueDate: dueDate ? new Date(dueDate) : null,
        labels: labels || [],
      },
      include: {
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
        },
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
      },
    });

    // Log activity
    const activity = await prisma.activity.create({
      data: {
        type: "card_created",
        data: {
          cardId: card.id,
          cardTitle: card.title,
          listTitle: list.title,
          userId,
        },
        boardId: list.boardId,
      },
    });

    // Broadcast card activity via SSE
    sseService.broadcastCardActivity({
      id: activity.id,
      type: activity.type,
      data: activity.data,
      boardId: list.boardId,
      userId,
      timestamp: activity.createdAt,
    });

    res.status(201).json(card);
  } catch (error) {
    console.error("Error creating card:", error);
    res.status(500).json({ error: "Failed to create card" });
  }
};

export const getCardById = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { cardId } = req.params;
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const card = await prisma.card.findFirst({
      where: {
        id: cardId,
        list: {
          board: {
            members: {
              some: {
                userId: userId,
              },
            },
          },
        },
      },
      include: {
        list: {
          select: {
            id: true,
            title: true,
            board: {
              select: {
                id: true,
                title: true,
              },
            },
          },
        },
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
    });

    if (!card) {
      res.status(404).json({ error: "Card not found or access denied" });
      return;
    }

    res.json(card);
  } catch (error) {
    console.error("Error fetching card:", error);
    res.status(500).json({ error: "Failed to fetch card" });
  }
};

export const updateCard = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { cardId } = req.params;
    const { title, description, dueDate, labels, listId, position } = req.body;
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Find the card and verify access with role information
    const existingCard = await prisma.card.findFirst({
      where: {
        id: cardId,
        list: {
          board: {
            members: {
              some: {
                userId: userId,
              },
            },
          },
        },
      },
      include: {
        list: {
          include: {
            board: {
              include: {
                members: {
                  where: {
                    userId: userId,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!existingCard) {
      res.status(404).json({ error: "Card not found or access denied" });
      return;
    }

    // Check user permissions - members and admins can edit cards, but not viewers
    const userMembership = existingCard.list.board.members[0];
    if (!userMembership) {
      res.status(404).json({ error: "Board not found or access denied" });
      return;
    }

    if (userMembership.role === "viewer") {
      res.status(403).json({
        error: "Insufficient permissions",
        message: "Viewers cannot edit cards",
        userRole: userMembership.role,
      });
      return;
    }

    // Prepare update data
    const updateData: any = {};

    if (title !== undefined) updateData.title = title.trim();
    if (description !== undefined)
      updateData.description = description?.trim() || null;
    if (dueDate !== undefined)
      updateData.dueDate = dueDate ? new Date(dueDate) : null;
    if (labels !== undefined) updateData.labels = labels;
    if (listId !== undefined) updateData.listId = listId;
    if (position !== undefined) updateData.position = position;

    // If moving to a different list, validate the target list
    if (listId && listId !== existingCard.listId) {
      const targetList = await prisma.list.findFirst({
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
      });

      if (!targetList) {
        res
          .status(404)
          .json({ error: "Target list not found or access denied" });
        return;
      }
    }

    // Update the card
    const updatedCard = await prisma.card.update({
      where: { id: cardId },
      data: updateData,
      include: {
        list: {
          select: {
            id: true,
            title: true,
          },
        },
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
    });

    // Log activity for card move
    if (listId && listId !== existingCard.listId) {
      const activity = await prisma.activity.create({
        data: {
          type: "card_moved",
          data: {
            cardId: updatedCard.id,
            cardTitle: updatedCard.title,
            fromListTitle: existingCard.list.title,
            toListTitle: updatedCard.list.title,
            userId,
          },
          boardId: existingCard.list.boardId,
        },
      });

      // Broadcast card activity via SSE
      sseService.broadcastCardActivity({
        id: activity.id,
        type: activity.type,
        data: activity.data,
        boardId: existingCard.list.boardId,
        userId,
        timestamp: activity.createdAt,
      });
    } else if (title || description) {
      const activity = await prisma.activity.create({
        data: {
          type: "card_updated",
          data: {
            cardId: updatedCard.id,
            cardTitle: updatedCard.title,
            listTitle: updatedCard.list.title,
            userId,
          },
          boardId: existingCard.list.boardId,
        },
      });

      // Broadcast card activity via SSE
      sseService.broadcastCardActivity({
        id: activity.id,
        type: activity.type,
        data: activity.data,
        boardId: existingCard.list.boardId,
        userId,
        timestamp: activity.createdAt,
      });
    }

    res.json(updatedCard);
  } catch (error) {
    console.error("Error updating card:", error);
    res.status(500).json({ error: "Failed to update card" });
  }
};

export const deleteCard = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { cardId } = req.params;
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Find the card and verify access with role information
    const card = await prisma.card.findFirst({
      where: {
        id: cardId,
        list: {
          board: {
            members: {
              some: {
                userId: userId,
              },
            },
          },
        },
      },
      include: {
        list: {
          include: {
            board: {
              include: {
                members: {
                  where: {
                    userId: userId,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!card) {
      res.status(404).json({ error: "Card not found or access denied" });
      return;
    }

    // Check user permissions - only admins can delete cards
    const userMembership = card.list.board.members[0];
    if (!userMembership || userMembership.role !== "admin") {
      res.status(403).json({
        error: "Insufficient permissions",
        message: "Only board admins can delete cards",
        userRole: userMembership?.role || "none",
      });
      return;
    }

    // Delete the card
    await prisma.card.delete({
      where: { id: cardId },
    });

    // Log activity
    const activity = await prisma.activity.create({
      data: {
        type: "card_deleted",
        data: {
          cardTitle: card.title,
          listTitle: card.list.title,
          userId,
        },
        boardId: card.list.boardId,
      },
    });

    // Broadcast card activity via SSE
    sseService.broadcastCardActivity({
      id: activity.id,
      type: activity.type,
      data: activity.data,
      boardId: card.list.boardId,
      userId,
      timestamp: activity.createdAt,
    });

    res.json({ message: "Card deleted successfully" });
  } catch (error) {
    console.error("Error deleting card:", error);
    res.status(500).json({ error: "Failed to delete card" });
  }
};
