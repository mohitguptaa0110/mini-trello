import { Response } from "express";
import { EventEmitter } from "events";
import { prisma } from "../lib/prisma";

interface SSEClient {
  id: string;
  response: Response;
  userId: string;
  boardId?: string;
  workspaceId?: string;
}

interface ActivityEvent {
  id: string;
  type: string;
  data: any;
  boardId: string;
  userId: string;
  timestamp: Date;
}

export class SSEService extends EventEmitter {
  private clients: Map<string, SSEClient> = new Map();
  private static instance: SSEService;

  static getInstance(): SSEService {
    if (!SSEService.instance) {
      SSEService.instance = new SSEService();
    }
    return SSEService.instance;
  }

  // Add a new SSE client
  addClient(client: SSEClient): void {
    this.clients.set(client.id, client);

    // Setup SSE headers
    client.response.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Cache-Control",
    });

    // Send initial connection message
    this.sendToClient(client.id, "connected", {
      message: "SSE connection established",
      timestamp: new Date().toISOString(),
    });

    // Handle client disconnect
    client.response.on("close", () => {
      this.removeClient(client.id);
    });

    // Keep connection alive with heartbeat
    const heartbeat = setInterval(() => {
      if (this.clients.has(client.id)) {
        this.sendToClient(client.id, "heartbeat", {
          timestamp: new Date().toISOString(),
        });
      } else {
        clearInterval(heartbeat);
      }
    }, 30000); // 30 seconds

    // Send historical activities if connecting to a board
    if (client.boardId) {
      this.sendHistoricalActivities(client.id, client.boardId);
    }
  }

  // Send historical activities to a client
  private async sendHistoricalActivities(
    clientId: string,
    boardId: string
  ): Promise<void> {
    try {
      // Fetch recent activities for the board (last 50 activities)
      const activities = await prisma.activity.findMany({
        where: {
          boardId: boardId,
        },
        orderBy: {
          createdAt: "desc",
        },
        take: 50,
      });

      // Send each activity to the client
      for (const activity of activities.reverse()) {
        // Reverse to send oldest first
        const eventType = this.getEventTypeFromActivityType(activity.type);
        const activityEvent = {
          id: activity.id,
          type: activity.type,
          data: activity.data,
          boardId: activity.boardId,
          userId: (activity.data as any)?.userId || "system",
          timestamp: activity.createdAt.toISOString(),
        };

        this.sendToClient(clientId, eventType, activityEvent);

        // Small delay to prevent overwhelming the client
        await new Promise((resolve) => setTimeout(resolve, 10));
      }

      // Send a message indicating historical data is complete
      this.sendToClient(clientId, "historical_complete", {
        message: "Historical activities loaded",
        count: activities.length,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error("Error sending historical activities:", error);
      this.sendToClient(clientId, "error", {
        message: "Failed to load historical activities",
        timestamp: new Date().toISOString(),
      });
    }
  }

  // Map activity type to SSE event type
  private getEventTypeFromActivityType(activityType: string): string {
    if (activityType.startsWith("board_")) {
      return "board_activity";
    } else if (activityType.startsWith("list_")) {
      return "list_activity";
    } else if (activityType.startsWith("card_")) {
      return "card_activity";
    } else if (activityType.startsWith("comment_")) {
      return "comment_activity";
    }
    return "activity";
  }

  // Remove a client
  removeClient(clientId: string): void {
    const client = this.clients.get(clientId);
    if (client) {
      try {
        client.response.end();
      } catch (error) {
        console.error("Error ending SSE connection:", error);
      }
      this.clients.delete(clientId);
      console.log(`SSE client ${clientId} disconnected`);
    }
  }

  // Send data to a specific client
  private sendToClient(clientId: string, event: string, data: any): void {
    const client = this.clients.get(clientId);
    if (client) {
      try {
        const message = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
        client.response.write(message);
      } catch (error) {
        console.error("Error sending SSE message:", error);
        this.removeClient(clientId);
      }
    }
  }

  // Broadcast board activity to relevant clients
  broadcastBoardActivity(activity: ActivityEvent): void {
    const relevantClients = Array.from(this.clients.values()).filter(
      (client) =>
        client.boardId === activity.boardId ||
        (client.workspaceId && !client.boardId) // Workspace-level listeners
    );

    relevantClients.forEach((client) => {
      this.sendToClient(client.id, "board_activity", {
        ...activity,
        timestamp: activity.timestamp.toISOString(),
      });
    });
  }

  // Broadcast list activity to relevant clients
  broadcastListActivity(activity: ActivityEvent): void {
    const relevantClients = Array.from(this.clients.values()).filter(
      (client) => client.boardId === activity.boardId
    );

    relevantClients.forEach((client) => {
      this.sendToClient(client.id, "list_activity", {
        ...activity,
        timestamp: activity.timestamp.toISOString(),
      });
    });
  }

  // Broadcast card activity to relevant clients
  broadcastCardActivity(activity: ActivityEvent): void {
    const relevantClients = Array.from(this.clients.values()).filter(
      (client) => client.boardId === activity.boardId
    );

    relevantClients.forEach((client) => {
      this.sendToClient(client.id, "card_activity", {
        ...activity,
        timestamp: activity.timestamp.toISOString(),
      });
    });
  }

  // Broadcast comment activity to relevant clients
  broadcastCommentActivity(activity: ActivityEvent): void {
    const relevantClients = Array.from(this.clients.values()).filter(
      (client) => client.boardId === activity.boardId
    );

    relevantClients.forEach((client) => {
      this.sendToClient(client.id, "comment_activity", {
        ...activity,
        timestamp: activity.timestamp.toISOString(),
      });
    });
  }

  // Get client count for monitoring
  getClientCount(): number {
    return this.clients.size;
  }

  // Get clients for a specific board
  getBoardClients(boardId: string): SSEClient[] {
    return Array.from(this.clients.values()).filter(
      (client) => client.boardId === boardId
    );
  }
}

export const sseService = SSEService.getInstance();
