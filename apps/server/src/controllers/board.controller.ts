import { Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { AuthenticatedRequest } from "../middleware/auth";
import { UnsplashService } from "../services/unsplash.service";
import { sseService } from "../services/sse.service";

export const createBoard = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { title, visibility, workspaceId, backgroundImage } = req.body;
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Validation
    if (!title?.trim() || !workspaceId || !visibility) {
      res.status(400).json({
        error: "Validation error",
        message: "Title, workspace ID, and visibility are required",
      });
      return;
    }

    if (!["private", "workspace"].includes(visibility)) {
      res.status(400).json({
        error: "Validation error",
        message: "Visibility must be 'private' or 'workspace'",
      });
      return;
    }

    // Check if workspace exists
    const workspace = await prisma.workspace.findUnique({
      where: { id: workspaceId },
    });

    if (!workspace) {
      res.status(404).json({ error: "Workspace not found" });
      return;
    }

    // Create board and add creator as admin
    const board = await prisma.board.create({
      data: {
        title: title.trim(),
        visibility,
        workspaceId,
        backgroundImage: backgroundImage || null,
        members: {
          create: {
            userId,
            role: "admin", // Creator is admin
          },
        },
        activities: {
          create: {
            type: "board_created",
            data: { title: title.trim() },
          },
        },
      },
      include: {
        workspace: true,
        lists: {
          orderBy: { position: "asc" },
        },
        members: {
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
        activities: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });

    // Broadcast board activity via SSE
    if (board.activities.length > 0) {
      const activity = board.activities[0];
      sseService.broadcastBoardActivity({
        id: activity.id,
        type: activity.type,
        data: activity.data,
        boardId: board.id,
        userId,
        timestamp: activity.createdAt,
      });
    }

    res.status(201).json({
      message: "Board created successfully",
      board,
    });
  } catch (error) {
    console.error("Error creating board:", error);
    res.status(500).json({ error: "Failed to create board" });
  }
};

export const searchBoard = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { boardId } = req.params;
    const { q } = req.query;
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    if (!q || typeof q !== "string") {
      res.status(400).json({
        error: "Validation error",
        message: "Search query 'q' is required",
      });
      return;
    }

    const searchQuery = q.trim();
    if (searchQuery.length < 2) {
      res.status(400).json({
        error: "Validation error",
        message: "Search query must be at least 2 characters",
      });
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
        title: true,
        workspaceId: true,
      },
    });

    if (!board) {
      res.status(404).json({ error: "Board not found or access denied" });
      return;
    }

    const cards = await prisma.card.findMany({
      where: {
        list: {
          boardId,
        },
        OR: [
          {
            title: {
              contains: searchQuery,
              mode: "insensitive",
            },
          },
          {
            description: {
              contains: searchQuery,
              mode: "insensitive",
            },
          },
          {
            labels: {
              has: searchQuery,
            },
          },
        ],
      },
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
          take: 3,
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    res.json({
      query: searchQuery,
      board: {
        id: board.id,
        title: board.title,
        workspaceId: board.workspaceId,
      },
      results: cards,
      count: cards.length,
    });
  } catch (error) {
    console.error("Error searching board:", error);
    res.status(500).json({ error: "Failed to search board" });
  }
};

export const getBoards = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const userId = req.user?.userId;
    const { workspaceId } = req.query;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    if (!workspaceId) {
      res.status(400).json({ error: "Workspace ID is required" });
      return;
    }

    console.log(
      "DEBUG: Fetching boards for userId:",
      userId,
      "workspaceId:",
      workspaceId
    );

    // First, let's check if there are any boards in this workspace
    const allBoards = await prisma.board.findMany({
      where: {
        workspaceId: workspaceId as string,
      },
      include: {
        members: {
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

    console.log("DEBUG: All boards in workspace:", allBoards.length);
    console.log(
      "DEBUG: Board members:",
      allBoards.map((b) => ({
        boardId: b.id,
        title: b.title,
        members: b.members.map((m) => m.userId),
      }))
    );

    // Get boards where user is a member in the specified workspace
    const boards = await prisma.board.findMany({
      where: {
        workspaceId: workspaceId as string,
        members: {
          some: {
            userId: userId,
          },
        },
      },
      include: {
        workspace: {
          select: {
            id: true,
            name: true,
          },
        },
        lists: {
          select: {
            id: true,
            title: true,
            _count: {
              select: {
                cards: true,
              },
            },
          },
          orderBy: { position: "asc" },
        },
        members: {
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
        _count: {
          select: {
            lists: true,
            activities: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    console.log("DEBUG: Filtered boards for user:", boards.length);

    res.json({
      boards,
      total: boards.length,
    });
  } catch (error) {
    console.error("Error fetching boards:", error);
    res.status(500).json({ error: "Failed to fetch boards" });
  }
};

export const getBoardById = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { boardId } = req.params;
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const board = await prisma.board.findFirst({
      where: {
        id: boardId,
        members: {
          some: {
            userId: userId,
          },
        },
      },
      include: {
        workspace: {
          select: {
            id: true,
            name: true,
          },
        },
        lists: {
          include: {
            cards: {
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
                  orderBy: { createdAt: "desc" },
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
              orderBy: { position: "asc" },
            },
          },
          orderBy: { position: "asc" },
        },
        members: {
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
        activities: {
          orderBy: { createdAt: "desc" },
          take: 20, // Latest 20 activities
        },
      },
    });

    if (!board) {
      res.status(404).json({ error: "Board not found or access denied" });
      return;
    }

    res.json(board);
  } catch (error) {
    console.error("Error fetching board:", error);
    res.status(500).json({ error: "Failed to fetch board" });
  }
};

export const updateBoard = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { boardId } = req.params;
    const { title, visibility, backgroundImage } = req.body;
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Validation
    if (!title?.trim()) {
      res.status(400).json({
        error: "Validation error",
        message: "Title is required",
      });
      return;
    }

    if (visibility && !["private", "workspace"].includes(visibility)) {
      res.status(400).json({
        error: "Validation error",
        message: "Visibility must be 'private' or 'workspace'",
      });
      return;
    }

    // Check if user has admin access to the board
    const board = await prisma.board.findFirst({
      where: {
        id: boardId,
        members: {
          some: {
            userId: userId,
            role: "admin", // Only admins can update boards
          },
        },
      },
    });

    if (!board) {
      res
        .status(404)
        .json({ error: "Board not found or insufficient permissions" });
      return;
    }

    // Update board
    const updatedBoard = await prisma.board.update({
      where: { id: boardId },
      data: {
        title: title.trim(),
        ...(visibility && { visibility }),
        ...(backgroundImage !== undefined && { backgroundImage }),
        activities: {
          create: {
            type: "board_updated",
            data: {
              title: title.trim(),
              ...(visibility && { visibility }),
              ...(backgroundImage !== undefined && { backgroundImage }),
            },
          },
        },
      },
      include: {
        workspace: {
          select: {
            id: true,
            name: true,
          },
        },
        lists: {
          select: {
            id: true,
            title: true,
            _count: {
              select: {
                cards: true,
              },
            },
          },
          orderBy: { position: "asc" },
        },
        members: {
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
        _count: {
          select: {
            lists: true,
            activities: true,
          },
        },
        activities: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });

    // Broadcast board activity via SSE
    if (updatedBoard.activities.length > 0) {
      const activity = updatedBoard.activities[0];
      sseService.broadcastBoardActivity({
        id: activity.id,
        type: activity.type,
        data: activity.data,
        boardId: updatedBoard.id,
        userId,
        timestamp: activity.createdAt,
      });
    }

    res.json({
      message: "Board updated successfully",
      board: updatedBoard,
    });
  } catch (error) {
    console.error("Error updating board:", error);
    res.status(500).json({ error: "Failed to update board" });
  }
};

export const deleteBoard = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { boardId } = req.params;
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Check if user has admin access to the board
    const board = await prisma.board.findFirst({
      where: {
        id: boardId,
        members: {
          some: {
            userId: userId,
            role: "admin", // Only admins can delete boards
          },
        },
      },
      include: {
        workspace: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!board) {
      res
        .status(404)
        .json({ error: "Board not found or insufficient permissions" });
      return;
    }

    // Delete board and all related data (cascading deletes)
    await prisma.board.delete({
      where: { id: boardId },
    });

    res.json({
      message: "Board deleted successfully",
      boardId,
      workspaceId: board.workspaceId,
    });
  } catch (error) {
    console.error("Error deleting board:", error);
    res.status(500).json({ error: "Failed to delete board" });
  }
};

export const getUnsplashImages = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const images = await UnsplashService.getRandomImages(5);

    res.json({
      images,
      total: images.length,
    });
  } catch (error) {
    console.error("Error fetching Unsplash images:", error);
    res.status(500).json({ error: "Failed to fetch images" });
  }
};

export const inviteUserToBoard = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { boardId } = req.params;
    const { email, role = "member" } = req.body;
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Validation
    if (!email?.trim()) {
      res.status(400).json({
        error: "Validation error",
        message: "Email is required",
      });
      return;
    }

    if (!["member", "viewer"].includes(role)) {
      res.status(400).json({
        error: "Validation error",
        message: "Role must be 'member' or 'viewer'",
      });
      return;
    }

    // Check if current user is admin of the board
    const board = await prisma.board.findFirst({
      where: {
        id: boardId,
        members: {
          some: {
            userId: userId,
            role: "admin",
          },
        },
      },
      include: {
        workspace: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!board) {
      res
        .status(404)
        .json({ error: "Board not found or insufficient permissions" });
      return;
    }

    // Find user by email
    const invitedUser = await prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
      select: {
        id: true,
        name: true,
        email: true,
      },
    });

    if (!invitedUser) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    // Check if user is already a member of this board
    const existingMember = await prisma.boardMember.findUnique({
      where: {
        boardId_userId: {
          boardId,
          userId: invitedUser.id,
        },
      },
    });

    if (existingMember) {
      res.status(400).json({ error: "User is already a member of this board" });
      return;
    }

    // Add user to board
    const boardMember = await prisma.boardMember.create({
      data: {
        boardId,
        userId: invitedUser.id,
        role,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    // Create activity
    await prisma.activity.create({
      data: {
        type: "member_invited",
        data: {
          invitedUser: {
            id: invitedUser.id,
            name: invitedUser.name,
            email: invitedUser.email,
          },
          role,
          invitedBy: userId,
        },
        boardId,
      },
    });

    // Broadcast activity via SSE
    sseService.broadcastBoardActivity({
      id: crypto.randomUUID(),
      type: "member_invited",
      data: {
        invitedUser: {
          id: invitedUser.id,
          name: invitedUser.name,
          email: invitedUser.email,
        },
        role,
      },
      boardId,
      userId,
      timestamp: new Date(),
    });

    res.status(201).json({
      message: "User invited successfully",
      member: boardMember,
      board: {
        id: board.id,
        title: board.title,
        workspace: board.workspace,
      },
    });
  } catch (error) {
    console.error("Error inviting user to board:", error);
    res.status(500).json({ error: "Failed to invite user" });
  }
};

export const getBoardMembers = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { boardId } = req.params;
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Check if user has access to the board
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

    // Get all members of the board
    const members = await prisma.boardMember.findMany({
      where: {
        boardId,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
          },
        },
      },
      orderBy: [
        { role: "asc" }, // admin first, then member, then viewer
        { createdAt: "asc" },
      ],
    });

    res.json({
      members,
      total: members.length,
      boardId,
    });
  } catch (error) {
    console.error("Error fetching board members:", error);
    res.status(500).json({ error: "Failed to fetch board members" });
  }
};

export const removeBoardMember = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { boardId, memberId } = req.params;
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Check if current user is admin of the board
    const board = await prisma.board.findFirst({
      where: {
        id: boardId,
        members: {
          some: {
            userId: userId,
            role: "admin",
          },
        },
      },
    });

    if (!board) {
      res
        .status(404)
        .json({ error: "Board not found or insufficient permissions" });
      return;
    }

    // Check if member exists
    const member = await prisma.boardMember.findUnique({
      where: {
        id: memberId,
        boardId,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    if (!member) {
      res.status(404).json({ error: "Member not found" });
      return;
    }

    // Prevent removing the last admin
    if (member.role === "admin") {
      const adminCount = await prisma.boardMember.count({
        where: {
          boardId,
          role: "admin",
        },
      });

      if (adminCount <= 1) {
        res
          .status(400)
          .json({ error: "Cannot remove the last admin from the board" });
        return;
      }
    }

    // Remove member
    await prisma.boardMember.delete({
      where: {
        id: memberId,
      },
    });

    // Create activity
    await prisma.activity.create({
      data: {
        type: "member_removed",
        data: {
          removedUser: {
            id: member.user.id,
            name: member.user.name,
            email: member.user.email,
          },
          role: member.role,
          removedBy: userId,
        },
        boardId,
      },
    });

    // Broadcast activity via SSE
    sseService.broadcastBoardActivity({
      id: crypto.randomUUID(),
      type: "member_removed",
      data: {
        removedUser: {
          id: member.user.id,
          name: member.user.name,
          email: member.user.email,
        },
        role: member.role,
      },
      boardId,
      userId,
      timestamp: new Date(),
    });

    res.json({
      message: "Member removed successfully",
      removedMember: member,
    });
  } catch (error) {
    console.error("Error removing board member:", error);
    res.status(500).json({ error: "Failed to remove member" });
  }
};

export const searchUsersForInvite = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { boardId } = req.params;
    const { q } = req.query;
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    if (q === undefined || q === null || typeof q !== "string") {
      res.status(400).json({
        error: "Validation error",
        message: "Search query 'q' is required",
      });
      return;
    }

    const searchQuery = q.trim();
    // Allow empty search to return all users
    const hasSearchQuery = searchQuery.length > 0;

    // Check if current user is admin of the board
    const board = await prisma.board.findFirst({
      where: {
        id: boardId,
        members: {
          some: {
            userId: userId,
            role: "admin",
          },
        },
      },
    });

    if (!board) {
      res
        .status(404)
        .json({ error: "Board not found or insufficient permissions" });
      return;
    }

    // Get current board members to exclude them from search
    const currentMembers = await prisma.boardMember.findMany({
      where: {
        boardId,
      },
      select: {
        userId: true,
      },
    });

    const excludeUserIds = currentMembers.map((member) => member.userId);

    // Build search conditions
    const searchConditions: any = {
      AND: [
        {
          id: {
            notIn: excludeUserIds,
          },
        },
      ],
    };

    // Add search filter only if query is provided
    if (hasSearchQuery) {
      searchConditions.AND.push({
        OR: [
          {
            name: {
              contains: searchQuery,
              mode: "insensitive",
            },
          },
          {
            email: {
              contains: searchQuery,
              mode: "insensitive",
            },
          },
        ],
      });
    }

    // Search for users who are not already members
    const users = await prisma.user.findMany({
      where: searchConditions,
      select: {
        id: true,
        name: true,
        email: true,
        avatar: true,
      },
      take: hasSearchQuery ? 10 : 20, // Show more users when no search query
      orderBy: {
        name: "asc",
      },
    });

    res.json({
      users,
      query: searchQuery,
      total: users.length,
    });
  } catch (error) {
    console.error("Error searching users for invite:", error);
    res.status(500).json({ error: "Failed to search users" });
  }
};
