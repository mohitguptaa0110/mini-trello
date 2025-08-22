"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@workspace/design-system/components/ui/button";
import {
  Card,
  CardFooter,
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
import { Workspace } from "@/lib/types";
import {
  Plus,
  Search,
  Calendar,
  Folder,
  Filter,
  MoreHorizontal,
  Edit,
  Trash2,
} from "lucide-react";

export default function WorkspacesPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isUpdateDialogOpen, setIsUpdateDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [selectedWorkspace, setSelectedWorkspace] = useState<Workspace | null>(
    null
  );
  const [workspaceName, setWorkspaceName] = useState("");
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

  const queryClient = useQueryClient();

  // Fetch user's workspaces
  const {
    data: workspaces,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["workspaces"],
    queryFn: async () => {
      const response = await api.get("/workspaces");
      return response.data as Workspace[];
    },
  });

  // Create workspace mutation
  const createWorkspaceMutation = useMutation({
    mutationFn: async (name: string) => {
      const response = await api.post("/workspaces", { name });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      setIsCreateDialogOpen(false);
      setWorkspaceName("");
    },
  });

  // Update workspace mutation
  const updateWorkspaceMutation = useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const response = await api.put(`/workspaces/${id}`, { name });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      setIsUpdateDialogOpen(false);
      setSelectedWorkspace(null);
      setWorkspaceName("");
    },
  });

  // Delete workspace mutation
  const deleteWorkspaceMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await api.delete(`/workspaces/${id}`);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      setIsDeleteDialogOpen(false);
      setSelectedWorkspace(null);
    },
  });

  const handleCreateWorkspace = () => {
    if (workspaceName.trim()) {
      createWorkspaceMutation.mutate(workspaceName.trim());
    }
  };

  const handleUpdateWorkspace = () => {
    if (selectedWorkspace && workspaceName.trim()) {
      updateWorkspaceMutation.mutate({
        id: selectedWorkspace.id,
        name: workspaceName.trim(),
      });
    }
  };

  const handleDeleteWorkspace = () => {
    if (selectedWorkspace) {
      deleteWorkspaceMutation.mutate(selectedWorkspace.id);
    }
  };

  const openUpdateDialog = (workspace: Workspace) => {
    setSelectedWorkspace(workspace);
    setWorkspaceName(workspace.name);
    setIsUpdateDialogOpen(true);
    setOpenDropdownId(null); // Close dropdown
  };

  const openDeleteDialog = (workspace: Workspace) => {
    setSelectedWorkspace(workspace);
    setIsDeleteDialogOpen(true);
    setOpenDropdownId(null); // Close dropdown
  };

  // Filter workspaces based on search
  const filteredWorkspaces =
    workspaces?.filter((workspace) =>
      workspace.name.toLowerCase().includes(searchQuery.toLowerCase())
    ) || [];

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold text-gray-900">Your Workspaces</h1>
          <div className="w-32 h-10 bg-gray-200 animate-pulse rounded"></div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {[...Array(6)].map((_, i) => (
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
          Failed to load workspaces. Please try again.
        </p>
        <Button className="mt-4" onClick={() => window.location.reload()}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Your Workspaces</h1>
          <p className="text-gray-600 mt-1">
            {workspaces?.length || 0}{" "}
            {workspaces?.length === 1 ? "workspace" : "workspaces"} total
          </p>
        </div>
        <Button asChild size="lg">
          <Dialog
            open={isCreateDialogOpen}
            onOpenChange={setIsCreateDialogOpen}
          >
            <DialogTrigger asChild>
              <Button size="lg">
                <Plus className="h-4 w-4 mr-2" />
                Create New Workspace
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>Create New Workspace</DialogTitle>
                <DialogDescription>
                  Enter a name for your new workspace. You can change this
                  later.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="workspace-name" className="text-right">
                    Name
                  </Label>
                  <Input
                    id="workspace-name"
                    value={workspaceName}
                    onChange={(e) => setWorkspaceName(e.target.value)}
                    placeholder="Enter workspace name"
                    className="col-span-3"
                    onKeyPress={(e) => {
                      if (e.key === "Enter") {
                        handleCreateWorkspace();
                      }
                    }}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button
                  type="submit"
                  onClick={handleCreateWorkspace}
                  disabled={
                    !workspaceName.trim() || createWorkspaceMutation.isPending
                  }
                >
                  {createWorkspaceMutation.isPending
                    ? "Creating..."
                    : "Create Workspace"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </Button>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
          <Input
            placeholder="Search workspaces..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        {/* <Button variant="outline">
          <Filter className="h-4 w-4 mr-2" />
          Filter
        </Button> */}
      </div>

      {/* Workspaces Grid */}
      {filteredWorkspaces.length === 0 ? (
        <div className="text-center py-12">
          {searchQuery ? (
            <div>
              <p className="text-gray-500 mb-4">
                No workspaces found matching "{searchQuery}"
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
                No workspaces yet
              </h3>
              <p className="text-gray-500 mb-6">
                Create your first workspace to start organizing your boards and
                projects
              </p>
              <Button asChild>
                <Dialog
                  open={isCreateDialogOpen}
                  onOpenChange={setIsCreateDialogOpen}
                >
                  <DialogTrigger asChild>
                    <Button>
                      <Plus className="h-4 w-4 mr-2" />
                      Create Your First Workspace
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                      <DialogTitle>Create New Workspace</DialogTitle>
                      <DialogDescription>
                        Enter a name for your new workspace. You can change this
                        later.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="grid grid-cols-4 items-center gap-4">
                        <Label
                          htmlFor="workspace-name-empty"
                          className="text-right"
                        >
                          Name
                        </Label>
                        <Input
                          id="workspace-name-empty"
                          value={workspaceName}
                          onChange={(e) => setWorkspaceName(e.target.value)}
                          placeholder="Enter workspace name"
                          className="col-span-3"
                          onKeyPress={(e) => {
                            if (e.key === "Enter") {
                              handleCreateWorkspace();
                            }
                          }}
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button
                        type="submit"
                        onClick={handleCreateWorkspace}
                        disabled={
                          !workspaceName.trim() ||
                          createWorkspaceMutation.isPending
                        }
                      >
                        {createWorkspaceMutation.isPending
                          ? "Creating..."
                          : "Create Workspace"}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredWorkspaces.map((workspace) => (
            <div key={workspace.id} className="group">
              <Link href={`/workspaces/${workspace.id}/boards`}>
                <Card className="h-full hover:shadow-lg transition-shadow duration-200 cursor-pointer group-hover:border-blue-200 justify-between">
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <CardTitle className="text-lg group-hover:text-blue-600 transition-colors line-clamp-2 pr-8">
                        {workspace.name}
                      </CardTitle>

                      <DropdownMenu
                        open={openDropdownId === workspace.id}
                        onOpenChange={(open) =>
                          setOpenDropdownId(open ? workspace.id : null)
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
                              openUpdateDialog(workspace);
                            }}
                          >
                            <Edit className="mr-2 h-4 w-4" />
                            Update
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.preventDefault();
                              openDeleteDialog(workspace);
                            }}
                            className="text-red-600"
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </CardHeader>
                  <CardFooter>
                    <div className="flex flex-col justify-between w-full">
                      {/* Stats */}
                      <div className="flex items-center justify-between text-sm text-gray-500">
                        <div className="flex items-center">
                          <Calendar className="h-4 w-4 mr-1" />
                          {new Date(workspace.updatedAt).toLocaleDateString()}
                        </div>
                        {workspace.boards && workspace.boards.length >= 0 && (
                          <div className="flex items-center">
                            <Folder className="h-4 w-4 mr-1" />
                            {workspace.boards.length}{" "}
                            {workspace.boards.length === 1 ||
                            workspace.boards.length === 0
                              ? "board"
                              : "boards"}
                          </div>
                        )}
                      </div>
                    </div>
                  </CardFooter>
                </Card>
              </Link>
            </div>
          ))}
        </div>
      )}

      {/* Quick Actions */}
      {workspaces && workspaces.length > 0 && (
        <div className="mt-12">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">
            Quick Actions
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="p-4">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                  <Plus className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <h3 className="font-medium">Create Workspace</h3>
                  <p className="text-sm text-gray-600">
                    Start a new workspace for your team
                  </p>
                </div>
              </div>
            </Card>
            <Card className="p-4">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                  <Folder className="h-5 w-5 text-green-600" />
                </div>
                <div>
                  <h3 className="font-medium">Browse Templates</h3>
                  <p className="text-sm text-gray-600">
                    Get started with workspace templates
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* Update Workspace Dialog */}
      <Dialog open={isUpdateDialogOpen} onOpenChange={setIsUpdateDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Update Workspace</DialogTitle>
            <DialogDescription>
              Change the name of your workspace.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="update-workspace-name" className="text-right">
                Name
              </Label>
              <Input
                id="update-workspace-name"
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                placeholder="Enter workspace name"
                className="col-span-3"
                onKeyPress={(e) => {
                  if (e.key === "Enter") {
                    handleUpdateWorkspace();
                  }
                }}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsUpdateDialogOpen(false);
                setSelectedWorkspace(null);
                setWorkspaceName("");
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              onClick={handleUpdateWorkspace}
              disabled={
                !workspaceName.trim() || updateWorkspaceMutation.isPending
              }
            >
              {updateWorkspaceMutation.isPending
                ? "Updating..."
                : "Update Workspace"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Workspace Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Delete Workspace</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{selectedWorkspace?.name}"? This
              action cannot be undone and will delete all boards and data within
              this workspace.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsDeleteDialogOpen(false);
                setSelectedWorkspace(null);
              }}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteWorkspace}
              disabled={deleteWorkspaceMutation.isPending}
            >
              {deleteWorkspaceMutation.isPending
                ? "Deleting..."
                : "Delete Workspace"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
