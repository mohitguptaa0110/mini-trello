import { api } from "./api";
import { Comment } from "./types";

export const commentApi = {
  // Create a new comment for a card
  create: async (cardId: string, text: string): Promise<Comment> => {
    const response = await api.post(`/cards/${cardId}/comments`, { text });
    return response.data;
  },

  // Get all comments for a card
  getByCardId: async (cardId: string): Promise<Comment[]> => {
    const response = await api.get(`/cards/${cardId}/comments`);
    return response.data;
  },

  // Update a comment
  update: async (commentId: string, text: string): Promise<Comment> => {
    const response = await api.put(`/comments/${commentId}`, { text });
    return response.data;
  },

  // Delete a comment
  delete: async (commentId: string): Promise<void> => {
    await api.delete(`/comments/${commentId}`);
  },
};
