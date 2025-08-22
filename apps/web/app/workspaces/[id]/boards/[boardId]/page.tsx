"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
  DragOverlay,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  horizontalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { Button } from "@workspace/design-system/components/ui/button";
import { Input } from "@workspace/design-system/components/ui/input";
import { Card, CardContent } from "@workspace/design-system/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/design-system/components/ui/dialog";
import { Badge } from "@workspace/design-system/components/ui/badge";
import { Textarea } from "@workspace/design-system/components/ui/textarea";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@workspace/design-system/components/ui/drawer";
import {
  Plus,
  MoreHorizontal,
  ArrowLeft,
  Calendar,
  MessageSquare,
  Users,
  Eye,
  Search,
  Filter,
  Settings,
  Radio,
  Activity,
  UserPlus,
} from "lucide-react";
import Link from "next/link";
import { api } from "@/lib/api";
import { Board, List, Card as CardType } from "@/lib/types";
import { DraggableCard } from "./components/draggable-card";
import { useSSEBoard, ActivityEvent } from "@/hooks/use-sse";
import { DroppableList } from "./components/droppable-list";
import { ActivityLog } from "./components/activity-log";
import { InviteDialog } from "./components/invite-dialog-clean";
import { toast } from "@workspace/design-system/components/ui/sonner";

export default function BoardPage() {
  const params = useParams();
  const router = useRouter();
  const boardId = params.boardId as string;
  const workspaceId = params.id as string;

  const [isCreateListDialogOpen, setIsCreateListDialogOpen] = useState(false);
  const [isCreateCardDialogOpen, setIsCreateCardDialogOpen] = useState(false);
  const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false);
  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  const [listTitle, setListTitle] = useState("");
  const [cardTitle, setCardTitle] = useState("");
  const [cardDescription, setCardDescription] = useState("");
  const [cardDueDate, setCardDueDate] = useState("");
  const [cardLabels, setCardLabels] = useState<string[]>([]);
  const [newLabel, setNewLabel] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draggedItem, setDraggedItem] = useState<CardType | null>(null);
  const [activities, setActivities] = useState<ActivityEvent[]>([]);
  const [historicalLoaded, setHistoricalLoaded] = useState(false);
  const [activityUpdateTrigger, setActivityUpdateTrigger] = useState(0); // Force re-render trigger

  const queryClient = useQueryClient();

  // Refresh board data whenever activities change (after historical load)
  useEffect(() => {
    if (historicalLoaded && activities.length > 0) {
      queryClient.invalidateQueries({ queryKey: ["board", boardId] });
      queryClient.refetchQueries({ queryKey: ["board", boardId] });
    }
  }, [activities.length, historicalLoaded, boardId, queryClient]);

  // Additional effect to force activity log updates when activities change
  useEffect(() => {
    if (historicalLoaded) {
      // Use setTimeout to ensure this runs after state updates
      setTimeout(() => {
        setActivityUpdateTrigger((prev) => prev + 1);
      }, 0);
    }
  }, [activities, historicalLoaded]); // Watch the entire activities array, not just length

  // Force activity log to update by creating a unique render key
  const activityLogKey = `activity-log-${activities.length}-${activities
    .slice(0, 3)
    .map((a) => a.id)
    .join("-")}-${activityUpdateTrigger}`;

  // SSE Connection for real-time updates
  const { isConnected, error: sseError } = useSSEBoard(boardId, {
    onBoardActivity: (activity: ActivityEvent) => {
      if (historicalLoaded) {
        // Add to activities list (for live activities)
        setActivities((prev) => {
          const newActivities = [activity, ...prev].slice(0, 100);
          return newActivities;
        });

        if (activity.type === "board_updated") {
          toast.success(`Board "${activity.data.title}" was updated`);
        } else if (activity.type === "member_invited") {
          toast.success(
            `${activity.data.invitedUser.name} was invited to the board`
          );
        } else if (activity.type === "member_removed") {
          toast.info(
            `${activity.data.removedUser.name} was removed from the board`
          );
        }
      } else {
        // Historical activity - just add to list without toast
        setActivities((prev) => [...prev, activity]);
      }
    },
    onListActivity: (activity: ActivityEvent) => {
      if (historicalLoaded) {
        // Add to activities list (for live activities)
        setActivities((prev) => {
          const newActivities = [activity, ...prev].slice(0, 100);
          return newActivities;
        });

        if (activity.type === "list_created") {
          toast.success(`List "${activity.data.listTitle}" was created`);
        } else if (activity.type === "list_updated") {
          toast.info(
            `List updated: "${activity.data.oldTitle}" → "${activity.data.newTitle}"`
          );
        } else if (activity.type === "list_deleted") {
          toast.error(`List "${activity.data.listTitle}" was deleted`);
        }
      } else {
        // Historical activity - just add to list without toast
        setActivities((prev) => [...prev, activity]);
      }
    },
    onCardActivity: (activity: ActivityEvent) => {
      // Always add to activities - let the useEffect handle the logic
      setActivities((prev) => {
        // Check current historicalLoaded state inside the setter to avoid stale closure
        const isHistoricalComplete = prev.length > 0; // If we have activities, historical is loaded

        if (isHistoricalComplete) {
          const newActivities = [activity, ...prev].slice(0, 100);
          return newActivities;
        } else {
          return [...prev, activity];
        }
      });

      // Show toasts for live activities (check current state)
      if (historicalLoaded) {
        if (activity.type === "card_created") {
          toast.success(
            `Card "${activity.data.cardTitle}" was created in "${activity.data.listTitle}"`
          );
        } else if (activity.type === "card_updated") {
          toast.info(`Card "${activity.data.cardTitle}" was updated`);
        } else if (activity.type === "card_moved") {
          toast.info(
            `Card "${activity.data.cardTitle}" moved from "${activity.data.fromListTitle}" to "${activity.data.toListTitle}"`
          );
        } else if (activity.type === "card_deleted") {
          toast.error(`Card "${activity.data.cardTitle}" was deleted`);
        }
      }
    },
    onHistoricalComplete: (data: { count: number; message: string }) => {
      setHistoricalLoaded(true);

      // Sort activities by timestamp (newest first, oldest last) and remove duplicates
      setActivities((prev) => {
        const uniqueActivities = prev.filter(
          (activity, index, self) =>
            index === self.findIndex((a) => a.id === activity.id)
        );

        const sorted = uniqueActivities.sort(
          (a, b) =>
            new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
        );

        return sorted.slice(0, 100); // Keep only last 100 activities
      });

      // toast.success(`Loaded ${data.count} historical activities`);
    },
    onConnected: () => {
      // Reset activities when reconnecting to get fresh data
      setActivities([]);
      setHistoricalLoaded(false);
    },
    onDisconnected: () => {
      setHistoricalLoaded(false);
      setActivities([]); // Clear activities on disconnect
    },
    onError: (error) => {
      console.error("SSE error:", error);
    },
  });

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  // Fetch board data with lists and cards
  const {
    data: board,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["board", boardId],
    queryFn: async () => {
      const response = await api.get(`/boards/${boardId}`);
      return response.data as Board;
    },
  });

  // Get current user's role in the board
  const getCurrentUserRole = () => {
    if (!board?.members) return undefined;
    const currentUser = JSON.parse(localStorage.getItem("user") || "{}");
    const currentMember = board.members.find(
      (member) => member.user.id === currentUser.id
    );
    return currentMember?.role;
  };

  const currentUserRole = getCurrentUserRole();
  const isAdmin = currentUserRole === "admin";

  // Create list mutation
  const createListMutation = useMutation({
    mutationFn: async (data: { title: string; boardId: string }) => {
      const response = await api.post("/lists", data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["board", boardId] });
      setIsCreateListDialogOpen(false);
      setListTitle("");
      toast.success("List created successfully");
    },
    onError: (error) => {
      console.error("Failed to create list:", error);
      toast.error("Failed to create list");
    },
  });

  // Create card mutation
  const createCardMutation = useMutation({
    mutationFn: async (data: {
      title: string;
      description?: string;
      dueDate?: string;
      labels?: string[];
      listId: string;
    }) => {
      const response = await api.post(`/lists/${data.listId}/cards`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["board", boardId] });
      setIsCreateCardDialogOpen(false);
      setCardTitle("");
      setCardDescription("");
      setCardDueDate("");
      setCardLabels([]);
      setNewLabel("");
      setSelectedListId(null);
      toast.success("Card created successfully");
    },
    onError: (error) => {
      console.error("Failed to create card:", error);
      toast.error("Failed to create card");
    },
  });

  // Update card position mutation
  const updateCardMutation = useMutation({
    mutationFn: async (data: {
      cardId: string;
      listId: string;
      position: number;
    }) => {
      const response = await api.put(`/cards/${data.cardId}`, {
        listId: data.listId,
        position: data.position,
      });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["board", boardId] });
      toast.success("Card moved successfully");
    },
    onError: (error) => {
      console.error("Failed to update card:", error);
      toast.error("Failed to move card");
    },
  });

  const handleCreateList = () => {
    if (listTitle.trim()) {
      createListMutation.mutate({
        title: listTitle.trim(),
        boardId,
      });
    }
  };

  const handleCreateCard = () => {
    if (cardTitle.trim() && selectedListId) {
      createCardMutation.mutate({
        title: cardTitle.trim(),
        description: cardDescription.trim() || undefined,
        dueDate: cardDueDate || undefined,
        labels: cardLabels.length > 0 ? cardLabels : undefined,
        listId: selectedListId,
      });
    }
  };

  const addLabel = () => {
    if (newLabel.trim() && !cardLabels.includes(newLabel.trim())) {
      setCardLabels([...cardLabels, newLabel.trim()]);
      setNewLabel("");
    }
  };

  const removeLabel = (labelToRemove: string) => {
    setCardLabels(cardLabels.filter((label) => label !== labelToRemove));
  };

  const openCreateCardDialog = (listId: string) => {
    setSelectedListId(listId);
    setIsCreateCardDialogOpen(true);
  };

  // Calculate new position for card
  const calculateNewPosition = (
    cards: CardType[],
    activeIndex: number,
    overIndex: number
  ): number => {
    if (cards.length === 0) return 1000;

    if (overIndex === 0) {
      return (cards[0]?.position || 1000) / 2;
    }

    if (overIndex >= cards.length) {
      return (cards[cards.length - 1]?.position || 0) + 1000;
    }

    const prevPosition = cards[overIndex - 1]?.position || 0;
    const nextPosition = cards[overIndex]?.position || prevPosition + 2000;

    return (prevPosition + nextPosition) / 2;
  };

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    setActiveId(active.id as string);

    // Find the dragged card
    const allCards = board?.lists?.flatMap((list) => list.cards || []) || [];
    const card = allCards.find((card) => card.id === active.id);
    setDraggedItem(card || null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (!over || active.id === over.id) {
      setActiveId(null);
      setDraggedItem(null);
      return;
    }

    const activeCardId = active.id as string;
    const overId = over.id as string;

    // Find source and target lists
    let sourceList: List | undefined;
    let targetList: List | undefined;
    let activeCard: CardType | undefined;

    board?.lists?.forEach((list) => {
      const card = list.cards?.find((c) => c.id === activeCardId);
      if (card) {
        sourceList = list;
        activeCard = card;
      }

      // Check if dropping on a list or card
      if (list.id === overId || list.cards?.some((c) => c.id === overId)) {
        targetList = list;
      }
    });

    if (!sourceList || !targetList || !activeCard) {
      setActiveId(null);
      setDraggedItem(null);
      return;
    }

    const targetCards = targetList.cards || [];
    let newPosition: number;

    if (overId === targetList.id) {
      // Dropping on list - add to end
      newPosition =
        targetCards.length > 0
          ? (targetCards[targetCards.length - 1]?.position || 0) + 1000
          : 1000;
    } else {
      // Dropping on card - find position
      const overCardIndex = targetCards.findIndex((c) => c.id === overId);
      if (overCardIndex !== -1) {
        newPosition = calculateNewPosition(targetCards, -1, overCardIndex);
      } else {
        newPosition =
          targetCards.length > 0
            ? (targetCards[targetCards.length - 1]?.position || 0) + 1000
            : 1000;
      }
    }

    // Update card position
    updateCardMutation.mutate({
      cardId: activeCardId,
      listId: targetList.id,
      position: newPosition,
    });

    setActiveId(null);
    setDraggedItem(null);
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
          <div className="flex space-x-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="w-80">
                <div className="h-6 bg-gray-200 rounded mb-4"></div>
                <div className="space-y-3">
                  {[1, 2].map((j) => (
                    <div key={j} className="h-24 bg-gray-100 rounded"></div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error || !board) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <p className="text-gray-500 mb-4">Failed to load board</p>
        <Button onClick={() => router.back()}>Go Back</Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 flex-1 flex flex-col">
      {/* Breadcrumb */}
      <div className="flex items-center space-x-2 text-sm text-gray-600">
        <Link
          href={`/workspaces/${workspaceId}/boards`}
          className="hover:text-gray-900 flex items-center"
        >
          <ArrowLeft className="h-4 w-4 mr-1" />
          Boards
        </Link>
        <span>/</span>
        <span className="text-gray-900 font-medium">{board.title}</span>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{board?.title}</h1>
          {board.lists && board.lists.length > 0 ? (
            <p className="text-gray-600 mt-1">
              {board.lists.length} {board.lists.length === 1 ? "list" : "lists"}
            </p>
          ) : (
            <p className="text-gray-500 mt-1">Ready to start organizing</p>
          )}
        </div>
        <div className="flex items-center gap-3">
          {/* Invite Button - Only for admins */}
          {isAdmin && (
            <Button
              variant="outline"
              size="lg"
              onClick={() => setIsInviteDialogOpen(true)}
            >
              <UserPlus className="h-4 w-4 mr-2" />
              Invite
            </Button>
          )}

          {/* Activity Log Drawer */}
          <Drawer>
            <DrawerTrigger asChild>
              <Button variant="outline" size="lg">
                <Activity className="h-4 w-4 mr-2" />
                Activity
                {activities.length > 0 && (
                  <Badge variant="secondary" className="ml-2">
                    {activities.length}
                  </Badge>
                )}
              </Button>
            </DrawerTrigger>
            <DrawerContent className="bg-gray-100 flex flex-col rounded-t-[10px] mt-24 h-[80%] fixed bottom-0 left-0 right-0 outline-none">
              <div
                className="p-4 bg-white rounded-t-[10px] flex-1 overflow-y-auto"
                key={`drawer-content-${activityUpdateTrigger}-${activities.length}`}
              >
                <div
                  aria-hidden
                  className="mx-auto w-12 h-1.5 flex-shrink-0 rounded-full bg-gray-300 mb-4"
                />
                <DrawerHeader className="pb-4">
                  <div>
                    <DrawerTitle>Board Activity</DrawerTitle>
                    <DrawerDescription>
                      Real-time activity log for {board?.title} (
                      {activities.length} activities)
                    </DrawerDescription>
                  </div>
                </DrawerHeader>
                <div className="flex-1">
                  <ActivityLog
                    key={activityLogKey}
                    activities={activities}
                    maxHeight="100%"
                    isLoadingHistorical={!historicalLoaded && isConnected}
                    updateTrigger={activityUpdateTrigger}
                  />
                </div>
              </div>
            </DrawerContent>
          </Drawer>

          {/* Create List Dialog - Only for admins */}
          {currentUserRole === "admin" && (
            <Dialog
              open={isCreateListDialogOpen}
              onOpenChange={setIsCreateListDialogOpen}
            >
              <DialogTrigger asChild>
                <Button size="lg">
                  <Plus className="h-4 w-4 mr-2" />
                  Create New List
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create New List</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <Input
                    placeholder="Enter list title..."
                    value={listTitle}
                    onChange={(e) => setListTitle(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleCreateList()}
                  />
                  <div className="flex justify-end space-x-2">
                    <Button
                      variant="outline"
                      onClick={() => setIsCreateListDialogOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={handleCreateList}
                      disabled={
                        !listTitle.trim() || createListMutation.isPending
                      }
                    >
                      {createListMutation.isPending
                        ? "Creating..."
                        : "Create List"}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      <div
        className="flex-1 flex flex-col"
        style={{
          backgroundImage: board.backgroundImage
            ? `url(${board.backgroundImage})`
            : "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        {/* Board Content */}
        <div className="p-6 flex-1 flex flex-col">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCorners}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
            <div className="flex space-x-6 overflow-x-auto pb-1 flex-1 scrollbar-thin">
              <SortableContext
                items={board.lists?.map((list) => list.id) || []}
                strategy={horizontalListSortingStrategy}
              >
                {board.lists && board.lists.length > 0 ? (
                  board.lists.map((list) => (
                    <DroppableList
                      key={`${list.id}-${list.cards?.length || 0}-${activityUpdateTrigger}`}
                      list={list}
                      onCreateCard={() => openCreateCardDialog(list.id)}
                      boardId={boardId}
                      isAdmin={currentUserRole === "admin"}
                    />
                  ))
                ) : (
                  <div className="flex-1 flex items-center justify-center">
                    <div className="text-center p-8 rounded-2xl bg-accent/90">
                      <div className="mx-auto w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                        <Plus className="h-8 w-8 text-gray-600" />
                      </div>
                      <h3 className="text-lg font-medium text-gray-900 mb-2">
                        No lists yet
                      </h3>
                      <p className="text-gray-500 mb-6">
                        {currentUserRole === "admin"
                          ? "Create your first list to start organizing your tasks"
                          : "The board admin needs to create lists first"}
                      </p>
                      {currentUserRole === "admin" && (
                        <Button
                          onClick={() => setIsCreateListDialogOpen(true)}
                          size="lg"
                        >
                          <Plus className="h-4 w-4 mr-2" />
                          Create Your First List
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </SortableContext>
            </div>

            <DragOverlay>
              {activeId && draggedItem ? (
                <div className="transform rotate-3">
                  <DraggableCard
                    card={draggedItem}
                    isDragging
                    boardId={boardId}
                  />
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>
        </div>

        {/* Create Card Dialog */}
        <Dialog
          open={isCreateCardDialogOpen}
          onOpenChange={setIsCreateCardDialogOpen}
        >
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Create New Card</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              {/* Card Title */}
              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">
                  Title *
                </label>
                <Input
                  placeholder="Enter card title..."
                  value={cardTitle}
                  onChange={(e) => setCardTitle(e.target.value)}
                />
              </div>

              {/* Card Description */}
              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">
                  Description
                </label>
                <Textarea
                  placeholder="Enter card description (optional)..."
                  value={cardDescription}
                  onChange={(e) => setCardDescription(e.target.value)}
                  rows={3}
                />
              </div>

              {/* Due Date */}
              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">
                  Due Date
                </label>
                <Input
                  type="datetime-local"
                  value={cardDueDate}
                  onChange={(e) => setCardDueDate(e.target.value)}
                />
              </div>

              {/* Labels */}
              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">
                  Labels
                </label>

                {/* Existing Labels */}
                {cardLabels.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-2">
                    {cardLabels.map((label, index) => (
                      <Badge
                        key={index}
                        variant="secondary"
                        className="text-xs px-2 py-1 cursor-pointer"
                        onClick={() => removeLabel(label)}
                      >
                        {label} ×
                      </Badge>
                    ))}
                  </div>
                )}

                {/* Add Label */}
                <div className="flex space-x-2">
                  <Input
                    placeholder="Add a label..."
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addLabel();
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addLabel}
                    disabled={!newLabel.trim()}
                  >
                    Add
                  </Button>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end space-x-2 pt-4">
                <Button
                  variant="outline"
                  onClick={() => {
                    setIsCreateCardDialogOpen(false);
                    setCardTitle("");
                    setCardDescription("");
                    setCardDueDate("");
                    setCardLabels([]);
                    setNewLabel("");
                  }}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleCreateCard}
                  disabled={!cardTitle.trim() || createCardMutation.isPending}
                >
                  {createCardMutation.isPending ? "Creating..." : "Create Card"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Invite Dialog */}
      <InviteDialog
        isOpen={isInviteDialogOpen}
        onClose={() => setIsInviteDialogOpen(false)}
        boardId={boardId}
        currentUserRole={currentUserRole}
      />
    </div>
  );
}
