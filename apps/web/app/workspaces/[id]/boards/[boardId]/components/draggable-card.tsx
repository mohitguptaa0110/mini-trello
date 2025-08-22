import React, { useState, useEffect } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@workspace/design-system/components/ui/card";
import { Badge } from "@workspace/design-system/components/ui/badge";
import { Input } from "@workspace/design-system/components/ui/input";
import { Textarea } from "@workspace/design-system/components/ui/textarea";
import { toast } from "@workspace/design-system/components/ui/sonner";
import {
  Calendar,
  MessageSquare,
  Users,
  MoreHorizontal,
  Edit,
  Trash2,
  Eye,
  Send,
  X,
} from "lucide-react";
import { Card as CardType, Comment } from "@/lib/types";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@workspace/design-system/components/ui/dropdown-menu";
import { Button } from "@workspace/design-system/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/design-system/components/ui/dialog";
import { api } from "@/lib/api";
import { commentApi } from "@/lib/comment-api";
import { useSSEBoard } from "@/hooks/use-sse";

interface DraggableCardProps {
  card: CardType;
  isDragging?: boolean;
  boardId: string;
}

export function DraggableCard({
  card,
  isDragging = false,
  boardId,
}: DraggableCardProps) {
  const queryClient = useQueryClient();
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);

  // Comment state
  const [newComment, setNewComment] = useState("");
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentText, setEditingCommentText] = useState("");
  const [historicalLoaded, setHistoricalLoaded] = useState(false);

  // Edit form state
  const [editTitle, setEditTitle] = useState(card.title);
  const [editDescription, setEditDescription] = useState(
    card.description || ""
  );
  const [editDueDate, setEditDueDate] = useState(
    card.dueDate ? new Date(card.dueDate).toISOString().slice(0, 16) : ""
  );
  const [editLabels, setEditLabels] = useState<string[]>(card.labels || []);
  const [newEditLabel, setNewEditLabel] = useState("");

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging: isSortableDragging,
  } = useSortable({
    id: card.id,
    data: {
      type: "card",
      card,
    },
  });

  // Delete card mutation
  const deleteCardMutation = useMutation({
    mutationFn: async (cardId: string) => {
      const response = await api.delete(`/cards/${cardId}`);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["board", boardId] });
      toast.success("Card deleted successfully");
    },
    onError: (error) => {
      console.error("Failed to delete card:", error);
      toast.error("Failed to delete card");
    },
  });

  // Update card mutation
  const updateCardMutation = useMutation({
    mutationFn: async (data: {
      cardId: string;
      title: string;
      description?: string;
      dueDate?: string;
      labels?: string[];
    }) => {
      const response = await api.put(`/cards/${data.cardId}`, {
        title: data.title,
        description: data.description || null,
        dueDate: data.dueDate ? new Date(data.dueDate).toISOString() : null,
        labels: data.labels || [],
      });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["board", boardId] });
      setIsEditDialogOpen(false);
      toast.success("Card updated successfully");
    },
    onError: (error) => {
      console.error("Failed to update card:", error);
      toast.error("Failed to update card");
    },
  });

  // Use a separate comments query that's always enabled for real-time updates
  const {
    data: comments = [],
    isLoading: commentsLoading,
    refetch: refetchComments,
  } = useQuery({
    queryKey: ["comments", card.id],
    queryFn: () => commentApi.getByCardId(card.id),
    enabled: true, // Always enabled for real-time updates
    staleTime: 0, // Always consider stale for fresh data
    refetchOnWindowFocus: true,
  });

  const createCommentMutation = useMutation({
    mutationFn: (text: string) => commentApi.create(card.id, text),
    onMutate: async (text) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ["comments", card.id] });

      // Snapshot previous value
      const previousComments = queryClient.getQueryData(["comments", card.id]);

      // Optimistically update comments
      const currentUser = JSON.parse(localStorage.getItem("user") || "{}");
      const optimisticComment = {
        id: `temp-${Date.now()}`,
        text,
        cardId: card.id,
        authorId: currentUser.id,
        author: {
          id: currentUser.id,
          name: currentUser.name || "You",
          email: currentUser.email || "",
        },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      queryClient.setQueryData(["comments", card.id], (old: any) => [
        ...(old || []),
        optimisticComment,
      ]);

      return { previousComments };
    },
    onSuccess: (newComment) => {
      setNewComment("");

      // Replace optimistic update with real data
      queryClient.setQueryData(["comments", card.id], (old: any) => {
        if (!old) return [newComment];
        return old.map((comment: any) =>
          comment.id.startsWith("temp-") ? newComment : comment
        );
      });

      // Also invalidate board query for consistency
      queryClient.invalidateQueries({ queryKey: ["board", boardId] });

      toast.success("Comment added successfully");
    },
    onError: (error, variables, context) => {
      // Rollback optimistic update
      queryClient.setQueryData(
        ["comments", card.id],
        context?.previousComments
      );
      console.error("Failed to create comment:", error);
      toast.error("Failed to add comment");
    },
  });

  const updateCommentMutation = useMutation({
    mutationFn: ({ commentId, text }: { commentId: string; text: string }) =>
      commentApi.update(commentId, text),
    onSuccess: (updatedComment) => {
      setEditingCommentId(null);
      setEditingCommentText("");

      // Always invalidate both queries for consistency
      queryClient.invalidateQueries({ queryKey: ["board", boardId] });
      queryClient.invalidateQueries({ queryKey: ["comments", card.id] });

      toast.success("Comment updated successfully");
    },
    onError: (error) => {
      console.error("Failed to update comment:", error);
      toast.error("Failed to update comment");
    },
  });

  const deleteCommentMutation = useMutation({
    mutationFn: (commentId: string) => commentApi.delete(commentId),
    onSuccess: (_, deletedCommentId) => {
      // Always invalidate both queries for consistency
      queryClient.invalidateQueries({ queryKey: ["board", boardId] });
      queryClient.invalidateQueries({ queryKey: ["comments", card.id] });

      toast.success("Comment deleted successfully");
    },
    onError: (error) => {
      console.error("Failed to delete comment:", error);
      toast.error("Failed to delete comment");
    },
  });

  // Effect to mark historical loading as complete after initial render
  useEffect(() => {
    const timer = setTimeout(() => {
      setHistoricalLoaded(true);
    }, 1000); // Give 1 second for initial SSE activities to settle

    return () => clearTimeout(timer);
  }, []);

  // SSE for real-time comment updates
  useSSEBoard(boardId, {
    onCommentActivity: (activity) => {
      // Always handle comment activities for this card, regardless of dialog state
      if (activity.data?.cardId === card.id) {
        // Force refetch both queries immediately
        queryClient.invalidateQueries({ queryKey: ["comments", card.id] });
        queryClient.refetchQueries({ queryKey: ["comments", card.id] });
        queryClient.invalidateQueries({ queryKey: ["board", boardId] });

        // Show toast notification for comment activities (only if user didn't trigger it and historical loading is complete)
        if (historicalLoaded) {
          const activityType = activity.type;
          const userName = activity.data?.userName || "Someone";
          const currentUserId = JSON.parse(
            localStorage.getItem("user") || "{}"
          )?.id;

          // Don't show toast for actions by current user
          if (activity.userId !== currentUserId) {
            if (activityType === "comment_created") {
              toast.success(`${userName} added a comment to "${card.title}"`);
            } else if (activityType === "comment_updated") {
              toast.info(`${userName} updated a comment on "${card.title}"`);
            } else if (activityType === "comment_deleted") {
              toast.info(`${userName} deleted a comment from "${card.title}"`);
            }
          }
        }
      }
    },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isSortableDragging ? 0.5 : 1,
  };

  const formatDueDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = date.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return {
        text: `${Math.abs(diffDays)} days overdue`,
        color: "bg-red-500",
      };
    } else if (diffDays === 0) {
      return { text: "Due today", color: "bg-orange-500" };
    } else if (diffDays === 1) {
      return { text: "Due tomorrow", color: "bg-yellow-500" };
    } else {
      return { text: `Due in ${diffDays} days`, color: "bg-blue-500" };
    }
  };

  const handleEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    // Reset form with current card data
    setEditTitle(card.title);
    setEditDescription(card.description || "");
    setEditDueDate(
      card.dueDate ? new Date(card.dueDate).toISOString().slice(0, 16) : ""
    );
    setEditLabels(card.labels || []);
    setNewEditLabel("");
    setIsEditDialogOpen(true);
  };

  const handleSaveEdit = () => {
    if (editTitle.trim()) {
      updateCardMutation.mutate({
        cardId: card.id,
        title: editTitle.trim(),
        description: editDescription.trim() || undefined,
        dueDate: editDueDate || undefined,
        labels: editLabels.length > 0 ? editLabels : undefined,
      });
    }
  };

  const addEditLabel = () => {
    if (newEditLabel.trim() && !editLabels.includes(newEditLabel.trim())) {
      setEditLabels([...editLabels, newEditLabel.trim()]);
      setNewEditLabel("");
    }
  };

  const removeEditLabel = (labelToRemove: string) => {
    setEditLabels(editLabels.filter((label) => label !== labelToRemove));
  };

  const handleCancelEdit = () => {
    // Reset form to original values
    setEditTitle(card.title);
    setEditDescription(card.description || "");
    setEditDueDate(
      card.dueDate ? new Date(card.dueDate).toISOString().slice(0, 16) : ""
    );
    setEditLabels(card.labels || []);
    setNewEditLabel("");
    setIsEditDialogOpen(false);
  };

  const handleView = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsViewDialogOpen(true);
  };

  const confirmDeleteCard = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsDeleteDialogOpen(true);
  };

  const handleDelete = async () => {
    deleteCardMutation.mutate(card.id);
    setIsDeleteDialogOpen(false);
  };

  // Comment handlers
  const handleAddComment = () => {
    if (newComment.trim()) {
      createCommentMutation.mutate(newComment.trim());
    }
  };

  const handleEditComment = (comment: Comment) => {
    setEditingCommentId(comment.id);
    setEditingCommentText(comment.text);
  };

  const handleSaveEditComment = () => {
    if (editingCommentId && editingCommentText.trim()) {
      updateCommentMutation.mutate({
        commentId: editingCommentId,
        text: editingCommentText.trim(),
      });
    }
  };

  const handleCancelEditComment = () => {
    setEditingCommentId(null);
    setEditingCommentText("");
  };

  const handleDeleteComment = (commentId: string) => {
    if (confirm("Are you sure you want to delete this comment?")) {
      deleteCommentMutation.mutate(commentId);
    }
  };

  return (
    <>
      <Card
        ref={setNodeRef}
        style={style}
        {...attributes}
        {...listeners}
        className={`p-4 cursor-grab active:cursor-grabbing hover:shadow-md transition-shadow bg-white ${
          isDragging ? "shadow-xl rotate-3" : ""
        }`}
      >
        <CardContent className="p-0">
          <div className="flex justify-between items-start">
            <h4 className="text-base font-medium text-gray-900 leading-relaxed flex-1">
              {card.title}
            </h4>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={(e: React.MouseEvent) => e.stopPropagation()}
                >
                  <MoreHorizontal className="h-3 w-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={handleView}>
                  <Eye className="h-4 w-4 mr-2" />
                  View
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleEdit}>
                  <Edit className="h-4 w-4 mr-2" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={confirmDeleteCard}
                  className="text-red-600"
                  disabled={deleteCardMutation.isPending}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  {deleteCardMutation.isPending ? "Deleting..." : "Delete"}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {card.description && (
            <p className="text-sm text-gray-600 mb-2">{card.description}</p>
          )}

          {/* Card metadata */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Due date */}
            {card.dueDate && (
              <div className="flex items-center gap-1">
                <Badge
                  variant="outline"
                  className={`text-xs px-2 py-1 ${formatDueDate(card.dueDate).color} text-white`}
                >
                  <Calendar className="h-3 w-3 mr-1" />
                  {formatDueDate(card.dueDate).text}
                </Badge>
              </div>
            )}

            {/* Comments count */}
            {card.comments && card.comments.length > 0 && (
              <div className="flex items-center gap-1">
                <Badge variant="outline" className="text-xs px-2 py-1">
                  <MessageSquare className="h-3 w-3 mr-1" />
                  {card.comments.length}
                </Badge>
              </div>
            )}

            {/* Assignees count */}
            {card.assignees && card.assignees.length > 0 && (
              <div className="flex items-center gap-1">
                <Badge variant="outline" className="text-xs px-2 py-1">
                  <Users className="h-3 w-3 mr-1" />
                  {card.assignees.length}
                </Badge>
              </div>
            )}

            {/* Labels */}
            {card.labels && card.labels.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {card.labels.slice(0, 3).map((label, index) => (
                  <Badge
                    key={index}
                    variant="secondary"
                    className="text-xs px-2 py-1"
                  >
                    {label}
                  </Badge>
                ))}
                {card.labels.length > 3 && (
                  <Badge variant="outline" className="text-xs px-2 py-1">
                    +{card.labels.length - 3}
                  </Badge>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* View card dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Card Details</DialogTitle>
            <DialogDescription>View all details of this card</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Title */}
            <div>
              <label className="text-sm font-medium text-gray-700">Title</label>
              <p className="mt-1 text-sm text-gray-900">{card.title}</p>
            </div>

            {/* Description */}
            <div>
              <label className="text-sm font-medium text-gray-700">
                Description
              </label>
              <p className="mt-1 text-sm text-gray-600">
                {card.description || "No description provided"}
              </p>
            </div>

            {/* Due Date */}
            {card.dueDate && (
              <div>
                <label className="text-sm font-medium text-gray-700">
                  Due Date
                </label>
                <div className="mt-1 flex items-center space-x-2">
                  <Calendar className="h-4 w-4 text-gray-500" />
                  <Badge
                    variant="outline"
                    className={`text-xs px-2 py-1 text-white ${
                      formatDueDate(card.dueDate!).color
                    }`}
                  >
                    {formatDueDate(card.dueDate!).text}
                  </Badge>
                </div>
              </div>
            )}

            {/* Labels */}
            {card.labels && card.labels.length > 0 && (
              <div>
                <label className="text-sm font-medium text-gray-700">
                  Labels
                </label>
                <div className="mt-1 flex flex-wrap gap-1">
                  {card.labels.map((label, index) => (
                    <Badge
                      key={index}
                      variant="secondary"
                      className="text-xs px-2 py-1"
                    >
                      {label}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Assignees */}
            {card.assignees && card.assignees.length > 0 && (
              <div>
                <label className="text-sm font-medium text-gray-700">
                  Assignees
                </label>
                <div className="mt-1 space-y-2">
                  {card.assignees!.map((assignee) => (
                    <div
                      key={assignee.id}
                      className="flex items-center space-x-2"
                    >
                      <div className="w-8 h-8 rounded-full bg-gray-300 flex items-center justify-center text-sm font-medium text-gray-600">
                        {assignee.user.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {assignee.user.name}
                        </p>
                        <p className="text-xs text-gray-500">
                          {assignee.user.email}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Created/Updated dates */}
            <div className="grid grid-cols-2 gap-4 text-xs text-gray-500">
              <div>
                <span className="font-medium">Created:</span>{" "}
                {new Date(card.createdAt).toLocaleString()}
              </div>
              <div>
                <span className="font-medium">Updated:</span>{" "}
                {new Date(card.updatedAt).toLocaleString()}
              </div>
            </div>

            {/* Comments */}
            <div>
              <label className="text-sm font-medium text-gray-700 mb-3 block">
                Comments ({comments.length})
              </label>

              {/* Add Comment */}
              <div className="mb-4 space-y-2">
                <Textarea
                  placeholder="Add a comment..."
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  rows={3}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                      e.preventDefault();
                      handleAddComment();
                    }
                  }}
                />
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-500">
                    Press Ctrl+Enter to submit
                  </span>
                  <Button
                    size="sm"
                    onClick={handleAddComment}
                    disabled={
                      !newComment.trim() || createCommentMutation.isPending
                    }
                  >
                    <Send className="h-3 w-3 mr-1" />
                    {createCommentMutation.isPending
                      ? "Adding..."
                      : "Add Comment"}
                  </Button>
                </div>
              </div>

              {/* Comments List */}
              {commentsLoading ? (
                <div className="text-center py-4 text-sm text-gray-500">
                  Loading comments...
                </div>
              ) : comments.length > 0 ? (
                <div className="space-y-3 max-h-60 overflow-y-auto">
                  {comments.map((comment) => (
                    <div key={comment.id} className="bg-gray-50 p-3 rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center space-x-2">
                          <div className="w-6 h-6 rounded-full bg-gray-300 flex items-center justify-center text-xs font-medium text-gray-600">
                            {comment.author.name.charAt(0).toUpperCase()}
                          </div>
                          <span className="text-xs font-medium text-gray-900">
                            {comment.author.name}
                          </span>
                          <span className="text-xs text-gray-500">
                            {new Date(comment.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <div className="flex items-center space-x-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 w-6 p-0"
                            onClick={() => handleEditComment(comment)}
                          >
                            <Edit className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 w-6 p-0 text-red-600 hover:text-red-700"
                            onClick={() => handleDeleteComment(comment.id)}
                            disabled={deleteCommentMutation.isPending}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>

                      {editingCommentId === comment.id ? (
                        <div className="space-y-2">
                          <Textarea
                            value={editingCommentText}
                            onChange={(e) =>
                              setEditingCommentText(e.target.value)
                            }
                            rows={2}
                            onKeyDown={(e) => {
                              if (
                                e.key === "Enter" &&
                                (e.ctrlKey || e.metaKey)
                              ) {
                                e.preventDefault();
                                handleSaveEditComment();
                              }
                              if (e.key === "Escape") {
                                handleCancelEditComment();
                              }
                            }}
                          />
                          <div className="flex justify-end space-x-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={handleCancelEditComment}
                            >
                              Cancel
                            </Button>
                            <Button
                              size="sm"
                              onClick={handleSaveEditComment}
                              disabled={
                                !editingCommentText.trim() ||
                                updateCommentMutation.isPending
                              }
                            >
                              {updateCommentMutation.isPending
                                ? "Saving..."
                                : "Save"}
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-sm text-gray-700 whitespace-pre-wrap">
                          {comment.text}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-4 text-sm text-gray-500">
                  No comments yet. Be the first to add one!
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsViewDialogOpen(false)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit card dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Card</DialogTitle>
            <DialogDescription>
              Update the card details. Press Ctrl+Enter to save quickly.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Title */}
            <div>
              <label className="text-sm font-medium text-gray-700 mb-2 block">
                Title *
              </label>
              <Input
                placeholder="Enter card title..."
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                    handleSaveEdit();
                  }
                }}
                autoFocus
              />
            </div>

            {/* Description */}
            <div>
              <label className="text-sm font-medium text-gray-700 mb-2 block">
                Description
              </label>
              <Textarea
                placeholder="Enter card description..."
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                rows={3}
              />
            </div>

            {/* Due Date */}
            <div>
              <label className="text-sm font-medium text-gray-700 mb-2 block">
                Due Date
              </label>
              <div className="flex space-x-2">
                <Input
                  type="datetime-local"
                  value={editDueDate}
                  onChange={(e) => setEditDueDate(e.target.value)}
                  className="flex-1"
                />
                {editDueDate && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setEditDueDate("")}
                    className="px-2"
                  >
                    Clear
                  </Button>
                )}
              </div>
            </div>

            {/* Labels */}
            <div>
              <label className="text-sm font-medium text-gray-700 mb-2 block">
                Labels
              </label>

              {/* Existing Labels */}
              {editLabels.length > 0 && (
                <div className="flex flex-wrap gap-1 mb-2">
                  {editLabels.map((label, index) => (
                    <Badge
                      key={index}
                      variant="secondary"
                      className="text-xs px-2 py-1 cursor-pointer"
                      onClick={() => removeEditLabel(label)}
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
                  value={newEditLabel}
                  onChange={(e) => setNewEditLabel(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addEditLabel();
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addEditLabel}
                  disabled={!newEditLabel.trim()}
                >
                  Add
                </Button>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={handleCancelEdit}>
              Cancel
            </Button>
            <Button
              onClick={handleSaveEdit}
              disabled={!editTitle.trim() || updateCardMutation.isPending}
            >
              {updateCardMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Card</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{card.title}"? This action cannot
              be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteCardMutation.isPending}
            >
              {deleteCardMutation.isPending ? "Deleting..." : "Delete Card"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
