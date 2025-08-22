import { Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { AuthenticatedRequest } from "../middleware/auth";

export const getAllWorkspaces = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Get all workspaces - for now we'll return all workspaces
    // In a production app, you'd want proper workspace membership
    const workspaces = await prisma.workspace.findMany({
      include: {
        boards: {
          where: {
            members: {
              some: {
                userId: userId,
              },
            },
          },
          include: {
            _count: {
              select: { lists: true, members: true },
            },
          },
        },
        _count: {
          select: { boards: true },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    res.json(workspaces);
  } catch (error) {
    console.error("Error fetching workspaces:", error);
    res.status(500).json({ error: "Failed to fetch workspaces" });
  }
};

export const createWorkspace = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { name } = req.body;
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    if (!name?.trim()) {
      res.status(400).json({
        error: "Validation error",
        message: "Workspace name is required",
      });
      return;
    }

    // Create workspace without any boards
    const workspace = await prisma.workspace.create({
      data: {
        name: name.trim(),
      },
      include: {
        boards: true,
        _count: {
          select: { boards: true },
        },
      },
    });

    res.status(201).json({
      message: "Workspace created successfully",
      workspace,
    });
  } catch (error) {
    console.error("Error creating workspace:", error);
    res.status(500).json({ error: "Failed to create workspace" });
  }
};

export const getWorkspaceById = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { workspaceId } = req.params;
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Get workspace with user's accessible boards
    const workspace = await prisma.workspace.findUnique({
      where: {
        id: workspaceId,
      },
      include: {
        boards: {
          where: {
            members: {
              some: {
                userId: userId,
              },
            },
          },
          include: {
            _count: {
              select: { lists: true, members: true },
            },
          },
        },
        _count: {
          select: { boards: true },
        },
      },
    });

    if (!workspace) {
      res.status(404).json({ error: "Workspace not found" });
      return;
    }

    res.json(workspace);
  } catch (error) {
    console.error("Error fetching workspace:", error);
    res.status(500).json({ error: "Failed to fetch workspace" });
  }
};

export const getWorkspaceBoards = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { workspaceId } = req.params;
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Check if workspace exists and user has access to it
    const workspace = await prisma.workspace.findFirst({
      where: {
        id: workspaceId,
        boards: {
          some: {
            members: {
              some: {
                userId: userId,
              },
            },
          },
        },
      },
    });

    if (!workspace) {
      res.status(404).json({ error: "Workspace not found or access denied" });
      return;
    }

    // Get boards in this workspace where user is a member
    const boards = await prisma.board.findMany({
      where: {
        workspaceId,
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

    res.json({
      boards,
      workspace: {
        id: workspace.id,
        name: workspace.name,
      },
      total: boards.length,
    });
  } catch (error) {
    console.error("Error fetching boards:", error);
    res.status(500).json({ error: "Failed to fetch boards" });
  }
};

export const updateWorkspace = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { workspaceId } = req.params;
    const { name } = req.body;
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    if (!name?.trim()) {
      res.status(400).json({
        error: "Validation error",
        message: "Workspace name is required",
      });
      return;
    }

    // Check if workspace exists
    const existingWorkspace = await prisma.workspace.findUnique({
      where: {
        id: workspaceId,
      },
    });

    if (!existingWorkspace) {
      res.status(404).json({ error: "Workspace not found" });
      return;
    }

    // Update the workspace
    const workspace = await prisma.workspace.update({
      where: {
        id: workspaceId,
      },
      data: {
        name: name.trim(),
      },
      include: {
        boards: {
          where: {
            members: {
              some: {
                userId: userId,
              },
            },
          },
          include: {
            _count: {
              select: { lists: true, members: true },
            },
          },
        },
        _count: {
          select: { boards: true },
        },
      },
    });

    res.json({
      message: "Workspace updated successfully",
      workspace,
    });
  } catch (error) {
    console.error("Error updating workspace:", error);
    res.status(500).json({ error: "Failed to update workspace" });
  }
};

export const deleteWorkspace = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { workspaceId } = req.params;
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Check if workspace exists
    const existingWorkspace = await prisma.workspace.findUnique({
      where: {
        id: workspaceId,
      },
    });

    if (!existingWorkspace) {
      res.status(404).json({ error: "Workspace not found" });
      return;
    }

    // Delete the workspace (this will cascade delete all boards, lists, cards, etc.)
    await prisma.workspace.delete({
      where: {
        id: workspaceId,
      },
    });

    res.json({
      message: "Workspace deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting workspace:", error);
    res.status(500).json({ error: "Failed to delete workspace" });
  }
};
