"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@workspace/design-system/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/design-system/components/ui/card";
import { Input } from "@workspace/design-system/components/ui/input";
import { Badge } from "@workspace/design-system/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/design-system/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@workspace/design-system/components/ui/dropdown-menu";
import { Label } from "@workspace/design-system/components/ui/label";
import { api } from "@/lib/api";
import { Board, Workspace, UnsplashImage } from "@/lib/types";
import {
  Plus,
  Search,
  Calendar,
  Users,
  Filter,
  ArrowLeft,
  Folder,
  MoreHorizontal,
  Edit,
  Trash2,
} from "lucide-react";

export default function WorkspaceBoardsPage() {
  const params = useParams();
  const workspaceId = params.id as string;
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isUpdateDialogOpen, setIsUpdateDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [selectedBoard, setSelectedBoard] = useState<Board | null>(null);
  const [boardTitle, setBoardTitle] = useState("");
  const [boardVisibility, setBoardVisibility] = useState<
    "private" | "workspace"
  >("workspace");
  const [selectedBackgroundImage, setSelectedBackgroundImage] = useState<
    string | null
  >(null);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

  const queryClient = useQueryClient();

  // Fetch workspace details
  const { data: workspace, isLoading: workspaceLoading } = useQuery({
    queryKey: ["workspace", workspaceId],
    queryFn: async () => {
      const response = await api.get(`/workspaces/${workspaceId}`);
      return response.data as Workspace;
    },
  });

  // Fetch boards in this workspace
  const {
    data: boardsData,
    isLoading: boardsLoading,
    error,
  } = useQuery({
    queryKey: ["workspace-boards", workspaceId],
    queryFn: async () => {
      const response = await api.get(`/boards?workspaceId=${workspaceId}`);
      return response.data;
    },
  });

  const boards = boardsData?.boards || [];

  // Fetch Unsplash images for background selection
  const { data: unsplashImages, isLoading: imagesLoading } = useQuery({
    queryKey: ["unsplash-images"],
    queryFn: async () => {
      const response = await api.get("/boards/images");
      return response.data.images as UnsplashImage[];
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Create board mutation
  const createBoardMutation = useMutation({
    mutationFn: async (data: {
      title: string;
      visibility: string;
      workspaceId: string;
      backgroundImage?: string | null;
    }) => {
      const response = await api.post("/boards", data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["workspace-boards", workspaceId],
      });
      setIsCreateDialogOpen(false);
      setBoardTitle("");
      setBoardVisibility("workspace");
      setSelectedBackgroundImage(null);
    },
  });

  // Update board mutation
  const updateBoardMutation = useMutation({
    mutationFn: async ({
      id,
      title,
      visibility,
      backgroundImage,
    }: {
      id: string;
      title: string;
      visibility: string;
      backgroundImage?: string | null;
    }) => {
      const response = await api.put(`/boards/${id}`, {
        title,
        visibility,
        backgroundImage,
      });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["workspace-boards", workspaceId],
      });
      setIsUpdateDialogOpen(false);
      setSelectedBoard(null);
      setBoardTitle("");
      setBoardVisibility("workspace");
      setSelectedBackgroundImage(null);
    },
  });

  // Delete board mutation
  const deleteBoardMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await api.delete(`/boards/${id}`);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["workspace-boards", workspaceId],
      });
      setIsDeleteDialogOpen(false);
      setSelectedBoard(null);
    },
  });

  const handleCreateBoard = () => {
    if (boardTitle.trim()) {
      createBoardMutation.mutate({
        title: boardTitle.trim(),
        visibility: boardVisibility,
        workspaceId,
        backgroundImage: selectedBackgroundImage,
      });
    }
  };

  const handleUpdateBoard = () => {
    if (selectedBoard && boardTitle.trim()) {
      updateBoardMutation.mutate({
        id: selectedBoard.id,
        title: boardTitle.trim(),
        visibility: boardVisibility,
        backgroundImage: selectedBackgroundImage,
      });
    }
  };

  const handleDeleteBoard = () => {
    if (selectedBoard) {
      deleteBoardMutation.mutate(selectedBoard.id);
    }
  };

  const openUpdateDialog = (board: Board) => {
    setSelectedBoard(board);
    setBoardTitle(board.title);
    setBoardVisibility(board.visibility);
    setSelectedBackgroundImage(board.backgroundImage || null);
    setIsUpdateDialogOpen(true);
    setOpenDropdownId(null); // Close dropdown
  };

  const openDeleteDialog = (board: Board) => {
    setSelectedBoard(board);
    setIsDeleteDialogOpen(true);
    setOpenDropdownId(null); // Close dropdown
  };

  // Filter boards based on search
  const filteredBoards =
    boards?.filter((board: Board) =>
      board.title.toLowerCase().includes(searchQuery.toLowerCase())
    ) || [];

  const isLoading = workspaceLoading || boardsLoading;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <div className="w-32 h-8 bg-gray-200 animate-pulse rounded mb-2"></div>
            <div className="w-24 h-6 bg-gray-200 animate-pulse rounded"></div>
          </div>
          <div className="w-32 h-10 bg-gray-200 animate-pulse rounded"></div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {[...Array(8)].map((_, i) => (
            <div
              key={i}
              className="h-32 bg-gray-200 animate-pulse rounded-lg"
            ></div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">
          Failed to load boards. Please try again.
        </p>
        <Button className="mt-4" onClick={() => window.location.reload()}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center space-x-2 text-sm text-gray-600">
        <Link
          href="/workspaces"
          className="hover:text-gray-900 flex items-center"
        >
          <ArrowLeft className="h-4 w-4 mr-1" />
          Workspaces
        </Link>
        <span>/</span>
        <span className="text-gray-900 font-medium">{workspace?.name}</span>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            {workspace?.name}
          </h1>
          <p className="text-gray-600 mt-1">
            {boards?.length || 0} {boards?.length === 1 ? "board" : "boards"} in
            this workspace
          </p>
        </div>
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button size="lg">
              <Plus className="h-4 w-4 mr-2" />
              Create New Board
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Create New Board</DialogTitle>
              <DialogDescription>
                Create a new board in this workspace to organize your tasks and
                projects.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="board-title" className="text-right">
                  Title
                </Label>
                <Input
                  id="board-title"
                  value={boardTitle}
                  onChange={(e) => setBoardTitle(e.target.value)}
                  placeholder="Enter board title"
                  className="col-span-3"
                  onKeyPress={(e) => {
                    if (e.key === "Enter") {
                      handleCreateBoard();
                    }
                  }}
                />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="board-visibility" className="text-right">
                  Visibility
                </Label>
                <div className="col-span-3">
                  <select
                    id="board-visibility"
                    value={boardVisibility}
                    onChange={(e) =>
                      setBoardVisibility(
                        e.target.value as "private" | "workspace"
                      )
                    }
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                  >
                    <option value="workspace">Workspace</option>
                    <option value="private">Private</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-4 items-start gap-4">
                <Label className="text-right mt-2">Background</Label>
                <div className="col-span-3">
                  <div className="space-y-2">
                    <div className="grid grid-cols-3 gap-2">
                      {!imagesLoading &&
                        unsplashImages?.map((image) => (
                          <button
                            key={image.id}
                            type="button"
                            onClick={() =>
                              setSelectedBackgroundImage(image.urls.regular)
                            }
                            className={`aspect-video rounded-md bg-cover bg-center border-2 transition-all ${
                              selectedBackgroundImage === image.urls.regular
                                ? "border-blue-500 ring-2 ring-blue-200"
                                : "border-gray-200 hover:border-gray-300"
                            }`}
                            style={{
                              backgroundImage: `url(${image.urls.thumb})`,
                            }}
                            title={
                              image.alt_description ||
                              image.description ||
                              "Background image"
                            }
                          />
                        ))}
                      {imagesLoading && (
                        <>
                          {[...Array(5)].map((_, i) => (
                            <div
                              key={i}
                              className="aspect-video rounded-md bg-gray-200 animate-pulse"
                            />
                          ))}
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedBackgroundImage(null)}
                      className={`w-full py-2 px-3 text-sm rounded-md border transition-all ${
                        selectedBackgroundImage === null
                          ? "border-blue-500 bg-blue-50 text-blue-700"
                          : "border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      No background
                    </button>
                  </div>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button
                type="submit"
                onClick={handleCreateBoard}
                disabled={!boardTitle.trim() || createBoardMutation.isPending}
              >
                {createBoardMutation.isPending ? "Creating..." : "Create Board"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
          <Input
            placeholder="Search boards..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <Button variant="outline">
          <Filter className="h-4 w-4 mr-2" />
          Filter
        </Button>
      </div>

      {/* Boards Grid */}
      {filteredBoards.length === 0 ? (
        <div className="text-center py-12">
          {searchQuery ? (
            <div>
              <p className="text-gray-500 mb-4">
                No boards found matching "{searchQuery}"
              </p>
              <Button variant="outline" onClick={() => setSearchQuery("")}>
                Clear search
              </Button>
            </div>
          ) : (
            <div>
              <div className="mx-auto w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                <Folder className="h-8 w-8 text-gray-400" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                No boards yet
              </h3>
              <p className="text-gray-500 mb-6">
                Create your first board in this workspace to start organizing
                your projects
              </p>
              <Button onClick={() => setIsCreateDialogOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Create Your First Board
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredBoards.map((board: Board) => (
            <div key={board.id} className="group">
              <Link href={`/workspaces/${workspaceId}/boards/${board.id}`}>
                <Card
                  className="h-full hover:shadow-lg transition-shadow duration-200 cursor-pointer group-hover:border-blue-200 overflow-hidden"
                  style={
                    board.backgroundImage
                      ? {
                          backgroundImage: `linear-gradient(rgba(0, 0, 0, 0.4), rgba(0, 0, 0, 0.4)), url(${board.backgroundImage})`,
                          backgroundSize: "cover",
                          backgroundPosition: "center",
                        }
                      : undefined
                  }
                >
                  <CardHeader
                    className={`pb-3 ${board.backgroundImage ? "text-white" : ""}`}
                  >
                    <div className="flex items-start justify-between">
                      <CardTitle
                        className={`text-lg transition-colors line-clamp-2 pr-8 ${
                          board.backgroundImage
                            ? "text-white group-hover:text-blue-200"
                            : "group-hover:text-blue-600"
                        }`}
                      >
                        {board.title}
                      </CardTitle>

                      <DropdownMenu
                        open={openDropdownId === board.id}
                        onOpenChange={(open) =>
                          setOpenDropdownId(open ? board.id : null)
                        }
                      >
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={(e) => e.preventDefault()}
                          >
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.preventDefault();
                              openUpdateDialog(board);
                            }}
                          >
                            <Edit className="mr-2 h-4 w-4" />
                            Update
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.preventDefault();
                              openDeleteDialog(board);
                            }}
                            className="text-red-600"
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <Badge
                      variant={
                        board.visibility === "private" ? "secondary" : "default"
                      }
                      className={
                        board.backgroundImage
                          ? "bg-white/80 text-gray-900 hover:bg-white/90"
                          : ""
                      }
                    >
                      {board.visibility}
                    </Badge>
                  </CardHeader>
                  <CardContent
                    className={`pt-0 ${board.backgroundImage ? "text-white" : ""}`}
                  >
                    <div className="space-y-3">
                      {/* Lists count */}
                      {board.lists && (
                        <div
                          className={`flex items-center justify-between text-sm ${
                            board.backgroundImage
                              ? "text-white/80"
                              : "text-gray-500"
                          }`}
                        >
                          <div>
                            {board.lists.length}{" "}
                            {board.lists.length === 1 ? "list" : "lists"}
                          </div>

                          {board.members && board.members.length > 0 && (
                            <div className="flex items-center">
                              <Users className="h-4 w-4 mr-1" />
                              {board.members.length}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Created date */}
                      <div
                        className={`text-xs ${
                          board.backgroundImage
                            ? "text-white/60"
                            : "text-gray-400"
                        }`}
                      >
                        Created {new Date(board.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            </div>
          ))}
        </div>
      )}

      {/* Workspace Info */}
      {workspace && (
        <div className="mt-12">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">
            Workspace Information
          </h2>
          <Card>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <h3 className="font-medium text-gray-900 mb-2">Created</h3>
                  <p className="text-gray-600">
                    {new Date(workspace.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div>
                  <h3 className="font-medium text-gray-900 mb-2">
                    Last Updated
                  </h3>
                  <p className="text-gray-600">
                    {new Date(workspace.updatedAt).toLocaleDateString()}
                  </p>
                </div>
                <div>
                  <h3 className="font-medium text-gray-900 mb-2">
                    Total Boards
                  </h3>
                  <p className="text-gray-600">{boards?.length || 0}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Update Board Dialog */}
      <Dialog open={isUpdateDialogOpen} onOpenChange={setIsUpdateDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Update Board</DialogTitle>
            <DialogDescription>
              Change the title or visibility of your board.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="update-board-title" className="text-right">
                Title
              </Label>
              <Input
                id="update-board-title"
                value={boardTitle}
                onChange={(e) => setBoardTitle(e.target.value)}
                placeholder="Enter board title"
                className="col-span-3"
                onKeyPress={(e) => {
                  if (e.key === "Enter") {
                    handleUpdateBoard();
                  }
                }}
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="update-board-visibility" className="text-right">
                Visibility
              </Label>
              <div className="col-span-3">
                <select
                  id="update-board-visibility"
                  value={boardVisibility}
                  onChange={(e) =>
                    setBoardVisibility(
                      e.target.value as "private" | "workspace"
                    )
                  }
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                >
                  <option value="workspace">Workspace</option>
                  <option value="private">Private</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-4 items-start gap-4">
              <Label className="text-right mt-2">Background</Label>
              <div className="col-span-3">
                <div className="space-y-2">
                  <div className="grid grid-cols-3 gap-2">
                    {!imagesLoading &&
                      unsplashImages?.map((image) => (
                        <button
                          key={image.id}
                          type="button"
                          onClick={() =>
                            setSelectedBackgroundImage(image.urls.regular)
                          }
                          className={`aspect-video rounded-md bg-cover bg-center border-2 transition-all ${
                            selectedBackgroundImage === image.urls.regular
                              ? "border-blue-500 ring-2 ring-blue-200"
                              : "border-gray-200 hover:border-gray-300"
                          }`}
                          style={{
                            backgroundImage: `url(${image.urls.thumb})`,
                          }}
                          title={
                            image.alt_description ||
                            image.description ||
                            "Background image"
                          }
                        />
                      ))}
                    {imagesLoading && (
                      <>
                        {[...Array(5)].map((_, i) => (
                          <div
                            key={i}
                            className="aspect-video rounded-md bg-gray-200 animate-pulse"
                          />
                        ))}
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedBackgroundImage(null)}
                    className={`w-full py-2 px-3 text-sm rounded-md border transition-all ${
                      selectedBackgroundImage === null
                        ? "border-blue-500 bg-blue-50 text-blue-700"
                        : "border-gray-200 hover:border-gray-300"
                    }`}
                  >
                    No background
                  </button>
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsUpdateDialogOpen(false);
                setSelectedBoard(null);
                setBoardTitle("");
                setBoardVisibility("workspace");
                setSelectedBackgroundImage(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              onClick={handleUpdateBoard}
              disabled={!boardTitle.trim() || updateBoardMutation.isPending}
            >
              {updateBoardMutation.isPending ? "Updating..." : "Update Board"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Board Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Delete Board</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{selectedBoard?.title}"? This
              action cannot be undone and will delete all lists, cards, and data
              within this board.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsDeleteDialogOpen(false);
                setSelectedBoard(null);
              }}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteBoard}
              disabled={deleteBoardMutation.isPending}
            >
              {deleteBoardMutation.isPending ? "Deleting..." : "Delete Board"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
