export interface CreateCardRequest {
  title: string;
  description?: string;
}

export interface ApiResponse<T = any> {
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginationOptions {
  page?: number;
  limit?: number;
}

export interface UserSelect {
  id: true;
  name: true;
  email: true;
}
