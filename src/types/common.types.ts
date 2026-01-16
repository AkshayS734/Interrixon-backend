/**
 * Shared TypeScript types and interfaces
 * Used across the application
 */

// Common API response types
export interface ApiError {
  statusCode: number;
  error: string;
  message: string;
}

export interface ApiSuccess<T = unknown> {
  success: true;
  data: T;
}

// Pagination types (for future use)
export interface PaginationParams {
  page: number;
  limit: number;
  sort?: 'asc' | 'desc';
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// Timestamp interface for models
export interface Timestamps {
  createdAt: Date;
  updatedAt: Date;
}

// Generic ID type
export type EntityId = string;
