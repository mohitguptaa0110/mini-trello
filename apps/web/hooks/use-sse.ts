import { useEffect, useRef, useState } from "react";
import { useAuthStore } from "../store/auth";

export interface ActivityEvent {
  id: string;
  type: string;
  data: any;
  boardId: string;
  userId: string;
  timestamp: string;
}

export interface SSEHookOptions {
  onBoardActivity?: (activity: ActivityEvent) => void;
  onListActivity?: (activity: ActivityEvent) => void;
  onCardActivity?: (activity: ActivityEvent) => void;
  onCommentActivity?: (activity: ActivityEvent) => void;
  onError?: (error: Event) => void;
  onConnected?: () => void;
  onDisconnected?: () => void;
  onHistoricalComplete?: (data: { count: number; message: string }) => void;
}

export function useSSEBoard(boardId: string, options: SSEHookOptions = {}) {
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const { token } = useAuthStore();

  useEffect(() => {
    if (!boardId || !token) {
      return;
    }

    const connectSSE = () => {
      try {
        setError(null);

        // Create EventSource with auth token in query parameter
        const url = `${process.env.NEXT_PUBLIC_API_URL}/api/sse/board/${boardId}?token=${encodeURIComponent(token)}`;
        const eventSource = new EventSource(url);

        eventSourceRef.current = eventSource;

        eventSource.onopen = () => {
          console.log("SSE connection opened for board:", boardId);
          setIsConnected(true);
          setError(null);
          options.onConnected?.();
        };

        eventSource.onerror = (event) => {
          console.error("SSE connection error:", event);
          setIsConnected(false);
          setError("Connection error");
          options.onError?.(event);

          // Attempt to reconnect after 3 seconds
          setTimeout(() => {
            if (eventSourceRef.current?.readyState === EventSource.CLOSED) {
              connectSSE();
            }
          }, 3000);
        };

        eventSource.onmessage = (event) => {
          console.log("SSE message received:", event.data);
        };

        // Custom event listeners for different activity types
        eventSource.addEventListener("connected", (event) => {
          console.log("SSE connected:", event.data);
        });

        eventSource.addEventListener("heartbeat", (event) => {
          // Keep connection alive
        });

        eventSource.addEventListener("board_activity", (event) => {
          try {
            const activity: ActivityEvent = JSON.parse(event.data);
            console.log("Board activity received:", activity);
            options.onBoardActivity?.(activity);
          } catch (error) {
            console.error("Error parsing board activity:", error);
          }
        });

        eventSource.addEventListener("list_activity", (event) => {
          try {
            const activity: ActivityEvent = JSON.parse(event.data);
            console.log("List activity received:", activity);
            options.onListActivity?.(activity);
          } catch (error) {
            console.error("Error parsing list activity:", error);
          }
        });

        eventSource.addEventListener("card_activity", (event) => {
          try {
            const activity: ActivityEvent = JSON.parse(event.data);
            console.log("Card activity received:", activity);
            options.onCardActivity?.(activity);
          } catch (error) {
            console.error("Error parsing card activity:", error);
          }
        });

        eventSource.addEventListener("comment_activity", (event) => {
          try {
            const activity: ActivityEvent = JSON.parse(event.data);
            console.log("Comment activity received:", activity);
            options.onCommentActivity?.(activity);
          } catch (error) {
            console.error("Error parsing comment activity:", error);
          }
        });

        eventSource.addEventListener("historical_complete", (event) => {
          try {
            const data = JSON.parse(event.data);
            console.log("Historical activities loaded:", data);
            options.onHistoricalComplete?.(data);
          } catch (error) {
            console.error("Error parsing historical complete:", error);
          }
        });

        eventSource.addEventListener("error", (event: any) => {
          try {
            if (event.data) {
              const errorData = JSON.parse(event.data);
              console.error("SSE error event:", errorData);
            }
          } catch (error) {
            console.error("Error parsing SSE error event:", error);
          }
        });
      } catch (error) {
        console.error("Error creating SSE connection:", error);
        setError("Failed to connect");
      }
    };

    connectSSE();

    // Cleanup on unmount
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
      setIsConnected(false);
      options.onDisconnected?.();
    };
  }, [boardId, token]);

  const disconnect = () => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
      setIsConnected(false);
      options.onDisconnected?.();
    }
  };

  return {
    isConnected,
    error,
    disconnect,
  };
}

export function useSSEWorkspace(
  workspaceId: string,
  options: SSEHookOptions = {}
) {
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const { token } = useAuthStore();

  useEffect(() => {
    if (!workspaceId || !token) {
      return;
    }

    const connectSSE = () => {
      try {
        setError(null);

        const url = `${process.env.NEXT_PUBLIC_API_URL}/api/sse/workspace/${workspaceId}?token=${encodeURIComponent(token)}`;
        const eventSource = new EventSource(url);

        eventSourceRef.current = eventSource;

        eventSource.onopen = () => {
          console.log("SSE connection opened for workspace:", workspaceId);
          setIsConnected(true);
          setError(null);
          options.onConnected?.();
        };

        eventSource.onerror = (event) => {
          console.error("SSE connection error:", event);
          setIsConnected(false);
          setError("Connection error");
          options.onError?.(event);

          // Attempt to reconnect after 3 seconds
          setTimeout(() => {
            if (eventSourceRef.current?.readyState === EventSource.CLOSED) {
              connectSSE();
            }
          }, 3000);
        };

        // Event listeners
        eventSource.addEventListener("connected", (event) => {
          console.log("SSE connected to workspace:", event.data);
        });

        eventSource.addEventListener("heartbeat", (event) => {
          // Keep connection alive
        });

        eventSource.addEventListener("board_activity", (event) => {
          try {
            const activity: ActivityEvent = JSON.parse(event.data);
            console.log("Workspace board activity received:", activity);
            options.onBoardActivity?.(activity);
          } catch (error) {
            console.error("Error parsing board activity:", error);
          }
        });
      } catch (error) {
        console.error("Error creating workspace SSE connection:", error);
        setError("Failed to connect");
      }
    };

    connectSSE();

    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
      setIsConnected(false);
      options.onDisconnected?.();
    };
  }, [workspaceId, token]);

  const disconnect = () => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
      setIsConnected(false);
      options.onDisconnected?.();
    }
  };

  return {
    isConnected,
    error,
    disconnect,
  };
}
