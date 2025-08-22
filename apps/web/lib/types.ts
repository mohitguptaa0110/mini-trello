export interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  createdAt: string;
}

export interface BoardMember {
  id: string;
  role: "admin" | "member" | "viewer";
  boardId: string;
  userId: string;
  user: User;
  createdAt: string;
}

export interface Workspace {
  id: string;
  name: string;
  boards?: Board[];
  createdAt: string;
  updatedAt: string;
}

export interface Board {
  id: string;
  title: string;
  visibility: "private" | "workspace";
  backgroundImage?: string;
  workspaceId: string;
  workspace?: Workspace;
  lists?: List[];
  members?: BoardMember[];
  createdAt: string;
  updatedAt: string;
}

export interface List {
  id: string;
  title: string;
  boardId: string;
  position: number;
  cards?: Card[];
  createdAt: string;
  updatedAt: string;
}

export interface Card {
  id: string;
  title: string;
  description?: string;
  dueDate?: string;
  labels: string[];
  listId: string;
  position: number;
  list?: {
    id: string;
    title: string;
  };
  assignees?: CardAssignee[];
  comments?: Comment[];
  createdAt: string;
  updatedAt: string;
}

export interface CardAssignee {
  id: string;
  cardId: string;
  userId: string;
  user: {
    id: string;
    name: string;
    email: string;
  };
  createdAt: string;
}

export interface Comment {
  id: string;
  text: string;
  cardId: string;
  authorId: string;
  author: {
    id: string;
    name: string;
    email: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface BoardMember {
  id: string;
  role: "admin" | "member" | "viewer";
  boardId: string;
  userId: string;
  user: User;
  createdAt: string;
}

export interface UnsplashImage {
  id: string;
  urls: {
    raw: string;
    full: string;
    regular: string;
    small: string;
    thumb: string;
  };
  alt_description: string | null;
  description: string | null;
  user: {
    name: string;
    username: string;
  };
}

export interface Activity {
  id: string;
  type: string;
  data?: any;
  boardId: string;
  createdAt: string;
}

export interface AuthResponse {
  message: string;
  user: User;
  token: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface SignupRequest {
  name: string;
  email: string;
  password: string;
}

export interface InviteUserRequest {
  email: string;
  role: "member" | "viewer";
}

export interface InviteUserResponse {
  message: string;
  member: BoardMember;
  board: {
    id: string;
    title: string;
    workspace: {
      id: string;
      name: string;
    };
  };
}

export interface BoardMembersResponse {
  members: BoardMember[];
  total: number;
  boardId: string;
}

export interface SearchUsersResponse {
  users: User[];
  query: string;
  total: number;
}
