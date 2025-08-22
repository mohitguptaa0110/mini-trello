import { Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { AuthenticatedRequest } from "../middleware/auth";
import { sseService } from "../services/sse.service";

export const createComment = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { cardId } = req.params;
    const { text } = req.body;
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Validate required fields
    if (!text?.trim()) {
      res.status(400).json({ error: "Comment text is required" });
      return;
    }

    // Check if card exists and verify user permissions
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

    // Check user permissions - members and admins can comment, but not viewers
    const userMembership = card.list.board.members[0];
    if (!userMembership) {
      res.status(404).json({ error: "Board not found or access denied" });
      return;
    }

    if (userMembership.role === "viewer") {
      res.status(403).json({
        error: "Insufficient permissions",
        message: "Viewers cannot add comments",
        userRole: userMembership.role,
      });
      return;
    }

    // Create comment
    const comment = await prisma.comment.create({
      data: {
        text: text.trim(),
        cardId,
        authorId: userId,
      },
      include: {
        author: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    // Log activity
    const activity = await prisma.activity.create({
      data: {
        type: "comment_created",
        data: {
          commentId: comment.id,
          cardId: card.id,
          cardTitle: card.title,
          commentText: comment.text,
          userId,
          userName: comment.author.name,
        },
        boardId: card.list.boardId,
      },
    });

    // Broadcast comment activity via SSE
    sseService.broadcastCommentActivity({
      id: activity.id,
      type: activity.type,
      data: activity.data,
      boardId: card.list.boardId,
      userId,
      timestamp: activity.createdAt,
    });

    res.status(201).json(comment);
  } catch (error) {
    console.error("Error creating comment:", error);
    res.status(500).json({ error: "Failed to create comment" });
  }
};

export const getCardComments = async (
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

    // Check if card exists and verify user permissions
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
    });

    if (!card) {
      res.status(404).json({ error: "Card not found or access denied" });
      return;
    }

    // Get comments for the card
    const comments = await prisma.comment.findMany({
      where: { cardId },
      include: {
        author: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    res.json(comments);
  } catch (error) {
    console.error("Error fetching comments:", error);
    res.status(500).json({ error: "Failed to fetch comments" });
  }
};

export const updateComment = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { commentId } = req.params;
    const { text } = req.body;
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Validate required fields
    if (!text?.trim()) {
      res.status(400).json({ error: "Comment text is required" });
      return;
    }

    // Find the comment and verify ownership or admin permissions
    const comment = await prisma.comment.findFirst({
      where: {
        id: commentId,
        card: {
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
      },
      include: {
        card: {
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
        },
        author: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    if (!comment) {
      res.status(404).json({ error: "Comment not found or access denied" });
      return;
    }

    // Check permissions - user can edit their own comments, or admins can edit any comment
    const userMembership = comment.card.list.board.members[0];
    const isAuthor = comment.authorId === userId;
    const isAdmin = userMembership?.role === "admin";

    if (!isAuthor && !isAdmin) {
      res.status(403).json({
        error: "Insufficient permissions",
        message: "You can only edit your own comments or be an admin",
      });
      return;
    }

    // Update comment
    const updatedComment = await prisma.comment.update({
      where: { id: commentId },
      data: {
        text: text.trim(),
      },
      include: {
        author: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    // Log activity
    const activity = await prisma.activity.create({
      data: {
        type: "comment_updated",
        data: {
          commentId: updatedComment.id,
          cardId: comment.card.id,
          cardTitle: comment.card.title,
          commentText: updatedComment.text,
          userId,
          userName: updatedComment.author.name,
        },
        boardId: comment.card.list.boardId,
      },
    });

    // Broadcast comment activity via SSE
    sseService.broadcastCommentActivity({
      id: activity.id,
      type: activity.type,
      data: activity.data,
      boardId: comment.card.list.boardId,
      userId,
      timestamp: activity.createdAt,
    });

    res.json(updatedComment);
  } catch (error) {
    console.error("Error updating comment:", error);
    res.status(500).json({ error: "Failed to update comment" });
  }
};

export const deleteComment = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { commentId } = req.params;
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Find the comment and verify ownership or admin permissions
    const comment = await prisma.comment.findFirst({
      where: {
        id: commentId,
        card: {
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
      },
      include: {
        card: {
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
        },
        author: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    if (!comment) {
      res.status(404).json({ error: "Comment not found or access denied" });
      return;
    }

    // Check permissions - user can delete their own comments, or admins can delete any comment
    const userMembership = comment.card.list.board.members[0];
    const isAuthor = comment.authorId === userId;
    const isAdmin = userMembership?.role === "admin";

    if (!isAuthor && !isAdmin) {
      res.status(403).json({
        error: "Insufficient permissions",
        message: "You can only delete your own comments or be an admin",
      });
      return;
    }

    // Delete the comment
    await prisma.comment.delete({
      where: { id: commentId },
    });

    // Log activity
    const activity = await prisma.activity.create({
      data: {
        type: "comment_deleted",
        data: {
          cardId: comment.card.id,
          cardTitle: comment.card.title,
          commentText: comment.text,
          userId,
          userName: comment.author.name,
        },
        boardId: comment.card.list.boardId,
      },
    });

    // Broadcast comment activity via SSE
    sseService.broadcastCommentActivity({
      id: activity.id,
      type: activity.type,
      data: activity.data,
      boardId: comment.card.list.boardId,
      userId,
      timestamp: activity.createdAt,
    });

    res.json({ message: "Comment deleted successfully" });
  } catch (error) {
    console.error("Error deleting comment:", error);
    res.status(500).json({ error: "Failed to delete comment" });
  }
};
