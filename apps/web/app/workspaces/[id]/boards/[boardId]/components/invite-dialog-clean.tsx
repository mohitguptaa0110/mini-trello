"use client";

import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@workspace/design-system/components/ui/dialog";
import { Button } from "@workspace/design-system/components/ui/button";
import { Input } from "@workspace/design-system/components/ui/input";
import { Badge } from "@workspace/design-system/components/ui/badge";
import { Card, CardContent } from "@workspace/design-system/components/ui/card";
import { toast } from "@workspace/design-system/components/ui/sonner";
import { UserPlus, Search, Crown, User, Eye, Trash2 } from "lucide-react";
import {
  inviteUserToBoard,
  getBoardMembers,
  removeBoardMember,
  searchUsersForInvite,
} from "@/lib/api";
import {
  BoardMember,
  User as UserType,
  BoardMembersResponse,
  SearchUsersResponse,
  InviteUserResponse,
} from "@/lib/types";

interface InviteDialogProps {
  isOpen: boolean;
  onClose: () => void;
  boardId: string;
  currentUserRole?: string;
}

export function InviteDialog({
  isOpen,
  onClose,
  boardId,
  currentUserRole,
}: InviteDialogProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRole, setSelectedRole] = useState<"member" | "viewer">(
    "member"
  );
  const [activeTab, setActiveTab] = useState<"invite" | "members">("invite");

  const queryClient = useQueryClient();

  // Reset dialog state when it closes
  useEffect(() => {
    if (!isOpen) {
      setSearchQuery("");
      setSelectedRole("member");
      setActiveTab("invite");
    }
  }, [isOpen]);

  // Check if current user is admin
  const isAdmin = currentUserRole === "admin";

  // Query for board members
  const { data: membersData, isLoading: loadingMembers } =
    useQuery<BoardMembersResponse>({
      queryKey: ["board-members", boardId],
      queryFn: () => getBoardMembers(boardId),
      enabled: isOpen,
    });

  // Query for all available users (when dialog opens)
  const { data: allUsersData, isLoading: loadingAllUsers } =
    useQuery<SearchUsersResponse>({
      queryKey: ["all-users", boardId],
      queryFn: () => searchUsersForInvite(boardId, ""), // Empty query to get all users
      enabled: isOpen && activeTab === "invite",
    });

  // Filter users based on search query
  const filteredUsers =
    allUsersData?.users.filter(
      (user) =>
        searchQuery.length === 0 ||
        user.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        user.email.toLowerCase().includes(searchQuery.toLowerCase())
    ) || [];

  // Invite user mutation
  const inviteMutation = useMutation({
    mutationFn: ({
      email,
      role,
    }: {
      email: string;
      role: "member" | "viewer";
    }) => inviteUserToBoard(boardId, { email, role }),
    onSuccess: (data: InviteUserResponse) => {
      toast.success(`Successfully invited ${data.member.user.name}`);
      queryClient.invalidateQueries({ queryKey: ["board-members", boardId] });
      queryClient.invalidateQueries({ queryKey: ["board", boardId] });
      queryClient.invalidateQueries({ queryKey: ["all-users", boardId] }); // Refresh available users
      setSearchQuery("");
      onClose(); // Close the dialog
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || "Failed to invite user");
    },
  });

  // Remove member mutation
  const removeMutation = useMutation({
    mutationFn: (memberId: string) => removeBoardMember(boardId, memberId),
    onSuccess: () => {
      toast.success("Member removed successfully");
      queryClient.invalidateQueries({ queryKey: ["board-members", boardId] });
      queryClient.invalidateQueries({ queryKey: ["board", boardId] });
      queryClient.invalidateQueries({ queryKey: ["all-users", boardId] }); // Refresh available users
      setActiveTab("invite"); // Switch to invite tab to show the user is now available
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || "Failed to remove member");
    },
  });

  const handleInviteUser = (user: UserType) => {
    inviteMutation.mutate({ email: user.email, role: selectedRole });
  };

  const handleRemoveMember = (member: BoardMember) => {
    if (member.role === "admin") {
      toast.error("Cannot remove admin members");
      return;
    }
    removeMutation.mutate(member.id);
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case "admin":
        return <Crown className="h-4 w-4 text-yellow-500" />;
      case "member":
        return <User className="h-4 w-4 text-blue-500" />;
      case "viewer":
        return <Eye className="h-4 w-4 text-gray-500" />;
      default:
        return null;
    }
  };

  const getRoleColor = (role: string) => {
    switch (role) {
      case "admin":
        return "bg-yellow-100 text-yellow-800 border-yellow-200";
      case "member":
        return "bg-blue-100 text-blue-800 border-blue-200";
      case "viewer":
        return "bg-gray-100 text-gray-800 border-gray-200";
      default:
        return "bg-gray-100 text-gray-800 border-gray-200";
    }
  };

  const getUserInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n.charAt(0))
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5" />
            Board Members
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Tab Navigation */}
          <div className="flex border-b">
            <button
              onClick={() => setActiveTab("invite")}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                activeTab === "invite"
                  ? "border-blue-500 text-blue-600"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
              disabled={!isAdmin}
            >
              Invite Users
            </button>
            <button
              onClick={() => setActiveTab("members")}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                activeTab === "members"
                  ? "border-blue-500 text-blue-600"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              Members ({membersData?.total || 0})
            </button>
          </div>

          {activeTab === "invite" && isAdmin && (
            <div className="space-y-4">
              {/* Role Selection */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">
                  Role for new members
                </label>
                <div className="flex gap-2">
                  <button
                    onClick={() => setSelectedRole("member")}
                    className={`flex items-center gap-2 px-3 py-2 text-sm border rounded-lg transition-colors ${
                      selectedRole === "member"
                        ? "border-blue-500 bg-blue-50 text-blue-700"
                        : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    <User className="h-4 w-4" />
                    <span>Member</span>
                    <span className="text-xs opacity-75">(can edit cards)</span>
                  </button>
                  <button
                    onClick={() => setSelectedRole("viewer")}
                    className={`flex items-center gap-2 px-3 py-2 text-sm border rounded-lg transition-colors ${
                      selectedRole === "viewer"
                        ? "border-blue-500 bg-blue-50 text-blue-700"
                        : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    <Eye className="h-4 w-4" />
                    <span>Viewer</span>
                    <span className="text-xs opacity-75">(read-only)</span>
                  </button>
                </div>
              </div>

              {/* User Search */}
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-2">
                  {filteredUsers.length > 0
                    ? "Search or browse users"
                    : "Search users by name or email"}
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder={
                      loadingAllUsers
                        ? "Loading users..."
                        : "Type to search or browse all users..."
                    }
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                    disabled={loadingAllUsers}
                  />
                </div>
              </div>

              {/* Available Users List */}
              <Card className="p-0">
                <div className="p-3 border-b bg-gray-50">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-medium text-gray-700">
                      {searchQuery ? "Search Results" : "Available Users"}
                    </h4>
                    {!loadingAllUsers && filteredUsers.length > 0 && (
                      <span className="text-xs text-gray-500">
                        {filteredUsers.length} user
                        {filteredUsers.length !== 1 ? "s" : ""}
                      </span>
                    )}
                  </div>
                </div>
                <CardContent className="p-0">
                  <div className="max-h-64 overflow-y-auto">
                    {loadingAllUsers ? (
                      <div className="p-6 text-center text-gray-500">
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500 mx-auto mb-2"></div>
                        Loading users...
                      </div>
                    ) : filteredUsers.length === 0 ? (
                      <div className="p-6 text-center text-gray-500">
                        {searchQuery ? (
                          <>
                            <Search className="h-8 w-8 mx-auto mb-2 text-gray-300" />
                            <p className="text-sm">
                              No users found matching "{searchQuery}"
                            </p>
                            <p className="text-xs mt-1">
                              Try a different search term
                            </p>
                          </>
                        ) : (
                          <>
                            <User className="h-8 w-8 mx-auto mb-2 text-gray-300" />
                            <p className="text-sm">
                              No users available to invite
                            </p>
                            <p className="text-xs mt-1">
                              All users may already be members
                            </p>
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="p-2 space-y-2">
                        {filteredUsers.map((user) => (
                          <div
                            key={user.id}
                            className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 transition-colors border border-transparent hover:border-gray-200"
                          >
                            <div className="flex items-center gap-3">
                              <div className="h-9 w-9 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 text-white flex items-center justify-center text-sm font-medium">
                                {getUserInitials(user.name)}
                              </div>
                              <div>
                                <p className="text-sm font-medium text-gray-900">
                                  {user.name}
                                </p>
                                <p className="text-xs text-gray-500">
                                  {user.email}
                                </p>
                              </div>
                            </div>
                            <Button
                              size="sm"
                              onClick={() => handleInviteUser(user)}
                              disabled={inviteMutation.isPending}
                              className="text-xs shrink-0"
                            >
                              {inviteMutation.isPending
                                ? "Inviting..."
                                : `Invite as ${selectedRole}`}
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === "members" && (
            <div className="space-y-4">
              <div className="max-h-80 overflow-y-auto">
                {loadingMembers ? (
                  <div className="p-4 text-center text-gray-500">
                    Loading members...
                  </div>
                ) : membersData?.members.length === 0 ? (
                  <div className="p-4 text-center text-gray-500">
                    No members found
                  </div>
                ) : (
                  <div className="space-y-2">
                    {membersData?.members.map((member) => (
                      <div
                        key={member.id}
                        className="flex items-center justify-between p-3 rounded-lg border hover:bg-gray-50 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-full bg-blue-500 text-white flex items-center justify-center text-sm font-medium">
                            {getUserInitials(member.user.name)}
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-900">
                              {member.user.name}
                            </p>
                            <p className="text-xs text-gray-500">
                              {member.user.email}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge
                            variant="outline"
                            className={getRoleColor(member.role)}
                          >
                            <div className="flex items-center gap-1">
                              {getRoleIcon(member.role)}
                              <span className="capitalize">{member.role}</span>
                            </div>
                          </Badge>
                          {isAdmin && member.role !== "admin" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleRemoveMember(member)}
                              disabled={removeMutation.isPending}
                              className="text-red-600 border-red-200 hover:bg-red-50 h-8 w-8 p-0"
                            >
                              {removeMutation.isPending ? (
                                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-red-600"></div>
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {!isAdmin && activeTab === "invite" && (
            <div className="text-center py-8 text-gray-500">
              <UserPlus className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <p className="text-sm">
                Only board admins can invite new members.
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
