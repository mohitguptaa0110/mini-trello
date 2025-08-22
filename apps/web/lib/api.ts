import axios from "axios";

export const api = axios.create({
  baseURL: "http://localhost:8000/api",
  headers: {
    "Content-Type": "application/json",
  },
});

// Add auth token to requests if available
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

// Board invite functions
export const inviteUserToBoard = async (
  boardId: string,
  data: { email: string; role: "member" | "viewer" }
) => {
  const response = await api.post(`/boards/${boardId}/invite`, data);
  return response.data;
};

export const getBoardMembers = async (boardId: string) => {
  const response = await api.get(`/boards/${boardId}/members`);
  return response.data;
};

export const removeBoardMember = async (boardId: string, memberId: string) => {
  const response = await api.delete(`/boards/${boardId}/members/${memberId}`);
  return response.data;
};

export const searchUsersForInvite = async (boardId: string, query: string) => {
  const response = await api.get(
    `/boards/${boardId}/users/search?q=${encodeURIComponent(query)}`
  );
  return response.data;
};
