import React, { useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "@workspace/design-system/components/ui/sonner";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import {
  Card,
  CardContent,
  CardHeader,
} from "@workspace/design-system/components/ui/card";
import { Button } from "@workspace/design-system/components/ui/button";
import { Input } from "@workspace/design-system/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/design-system/components/ui/dialog";
import { Plus, MoreHorizontal, Edit, Trash2, X, Check } from "lucide-react";
import { List } from "@/lib/types";
import { DraggableCard } from "./draggable-card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@workspace/design-system/components/ui/dropdown-menu";
import { api } from "@/lib/api";

interface DroppableListProps {
  list: List;
  onCreateCard: () => void;
  boardId: string;
  isAdmin: boolean;
}

export function DroppableList({
  list,
  onCreateCard,
  boardId,
  isAdmin,
}: DroppableListProps) {
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editTitle, setEditTitle] = useState(list.title);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const queryClient = useQueryClient();

  const { setNodeRef, isOver } = useDroppable({
    id: list.id,
    data: {
      type: "list",
      list,
    },
  });

  // Update list mutation
  const updateListMutation = useMutation({
    mutationFn: async (data: { listId: string; title: string }) => {
      const response = await api.put(`/lists/${data.listId}`, {
        title: data.title,
      });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["board", boardId] });
      toast.success("List updated successfully");
    },
    onError: (error) => {
      console.error("Failed to update list:", error);
      toast.error("Failed to update list");
    },
  });

  // Delete list mutation
  const deleteListMutation = useMutation({
    mutationFn: async (listId: string) => {
      const response = await api.delete(`/lists/${listId}`);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["board", boardId] });
      toast.success("List deleted successfully");
    },
    onError: (error) => {
      console.error("Failed to delete list:", error);
      toast.error("Failed to delete list");
    },
  });

  const handleTitleEdit = () => {
    setIsEditingTitle(true);
    setEditTitle(list.title);
  };

  const handleTitleSave = () => {
    if (editTitle.trim() && editTitle !== list.title) {
      updateListMutation.mutate({
        listId: list.id,
        title: editTitle.trim(),
      });
    }
    setIsEditingTitle(false);
  };

  const handleTitleCancel = () => {
    setIsEditingTitle(false);
    setEditTitle(list.title);
  };

  const handleDeleteList = () => {
    setIsDeleteDialogOpen(true);
  };

  const confirmDeleteList = () => {
    deleteListMutation.mutate(list.id);
    setIsDeleteDialogOpen(false);
  };

  const cards = list.cards || [];

  return (
    <div className="min-w-80 max-w-80">
      <Card
        ref={setNodeRef}
        className={`bg-gray-100 h-full ${isOver ? "bg-gray-200" : ""} transition-colors`}
      >
        <CardHeader>
          <div className="flex items-center justify-between">
            {isEditingTitle ? (
              <div className="flex items-center space-x-2 flex-1">
                <Input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleTitleSave();
                    if (e.key === "Escape") handleTitleCancel();
                  }}
                  className="h-8 text-sm font-semibold"
                  autoFocus
                />
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 w-8 p-0"
                  onClick={handleTitleSave}
                  disabled={updateListMutation.isPending}
                >
                  <Check className="h-4 w-4" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 w-8 p-0"
                  onClick={handleTitleCancel}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <>
                <h3
                  className={`text-base font-semibold text-gray-800 flex-1 ${
                    isAdmin ? "cursor-pointer hover:text-gray-600" : ""
                  }`}
                  onClick={isAdmin ? handleTitleEdit : undefined}
                >
                  {list.title}
                </h3>
                {isAdmin && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={handleTitleEdit}>
                        <Edit className="h-4 w-4 mr-2" />
                        Edit title
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={handleDeleteList}
                        className="text-red-600"
                        disabled={deleteListMutation.isPending}
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        {deleteListMutation.isPending
                          ? "Deleting..."
                          : "Delete list"}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </>
            )}
          </div>
          {cards.length > 0 && (
            <p className="text-xs text-gray-500">
              {cards.length} card{cards.length !== 1 ? "s" : ""}
            </p>
          )}
        </CardHeader>

        <CardContent>
          <div className="space-y-2 min-h-[100px]">
            <SortableContext
              items={cards.map((card) => card.id)}
              strategy={verticalListSortingStrategy}
            >
              {cards.map((card) => (
                <div key={card.id} className="group">
                  <DraggableCard card={card} boardId={boardId} />
                </div>
              ))}
            </SortableContext>

            {/* Add card button */}
            <Button
              variant="ghost"
              className="w-full justify-start text-gray-600 hover:text-gray-800 hover:bg-gray-200"
              onClick={onCreateCard}
            >
              <Plus className="h-4 w-4 mr-2" />
              Add a card
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Delete confirmation dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete List</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{list.title}"? This action cannot
              be undone and will delete all cards in this list.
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
              onClick={confirmDeleteList}
              disabled={deleteListMutation.isPending}
            >
              {deleteListMutation.isPending ? "Deleting..." : "Delete List"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
