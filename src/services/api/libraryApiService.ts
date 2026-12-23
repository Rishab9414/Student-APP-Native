import { apiClient, ApiEnvelope } from '@/api/axios';
import { ENDPOINTS } from '@/api/endpoints';

export interface LibraryPortalResponse {
  issued: Record<string, unknown>[];
  history: Record<string, unknown>[];
  pending_fines: Record<string, unknown>[];
  catalog: Record<string, unknown>[];
  available_copies: Record<string, unknown>[];
}

export const libraryApiService = {
  async getPortal(): Promise<LibraryPortalResponse> {
    const { data } = await apiClient.get<ApiEnvelope<LibraryPortalResponse>>(
      ENDPOINTS.LIBRARY.PORTAL
    );
    return (
      data.data ?? {
        issued: [],
        history: [],
        pending_fines: [],
        catalog: [],
        available_copies: [],
      }
    );
  },

  async searchBooks(q?: string): Promise<Record<string, unknown>[]> {
    const { data } = await apiClient.get<ApiEnvelope<unknown>>(ENDPOINTS.LIBRARY.BOOKS, {
      params: q ? { q } : undefined,
    });
    if (Array.isArray(data.data)) return data.data as Record<string, unknown>[];
    if (data.data && typeof data.data === 'object') {
      const obj = data.data as Record<string, unknown>;
      const list = obj.books ?? obj.items ?? obj.rows;
      if (Array.isArray(list)) return list as Record<string, unknown>[];
    }
    return [];
  },

  async getCopies(bookId: number | string, status = 'available'): Promise<Record<string, unknown>[]> {
    const { data } = await apiClient.get<ApiEnvelope<unknown>>(ENDPOINTS.LIBRARY.COPIES, {
      params: { book_id: bookId, status },
    });
    if (Array.isArray(data.data)) return data.data as Record<string, unknown>[];
    if (data.data && typeof data.data === 'object') {
      const obj = data.data as Record<string, unknown>;
      const list = obj.copies ?? obj.items ?? obj.rows;
      if (Array.isArray(list)) return list as Record<string, unknown>[];
    }
    return [];
  },

  async getCirculation(params?: {
    status?: 'issued' | 'returned' | 'overdue';
    q?: string;
  }): Promise<Record<string, unknown>[]> {
    const { data } = await apiClient.get<ApiEnvelope<unknown>>(ENDPOINTS.LIBRARY.CIRCULATION, {
      params,
    });
    if (Array.isArray(data.data)) return data.data as Record<string, unknown>[];
    if (data.data && typeof data.data === 'object') {
      const obj = data.data as Record<string, unknown>;
      const list = obj.circulation ?? obj.items ?? obj.rows;
      if (Array.isArray(list)) return list as Record<string, unknown>[];
    }
    return [];
  },

  async getSettings(): Promise<Record<string, unknown>> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.LIBRARY.SETTINGS
    );
    return data.data ?? {};
  },
};
