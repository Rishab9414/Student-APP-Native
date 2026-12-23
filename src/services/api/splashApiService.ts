import { apiClient, ApiEnvelope } from '@/api/axios';
import { ENDPOINTS } from '@/api/endpoints';
import { APP_CONFIG } from '@/config/environment';

export interface AppSplashSlide {
  id: number;
  title?: string;
  subtitle?: string;
  image_path?: string;
  image_url: string;
  display_order: number;
  display_duration_sec: number;
  is_enabled: boolean;
}

export interface AppSplashResponse {
  is_enabled: boolean;
  count: number;
  items: AppSplashSlide[];
  title?: string;
  subtitle?: string;
  display_duration_sec?: number;
  image_url?: string;
}

export const splashApiService = {
  async getAppSplash(): Promise<AppSplashResponse> {
    const { data } = await apiClient.get<ApiEnvelope<AppSplashResponse>>(
      ENDPOINTS.PUBLIC.APP_SPLASH
    );
    const payload = data.data ?? { is_enabled: false, count: 0, items: [] };
    const items = Array.isArray(payload.items)
      ? payload.items
          .filter((item) => item && item.is_enabled !== false)
          .slice()
          .sort((a, b) => Number(a.display_order ?? 0) - Number(b.display_order ?? 0))
      : [];
    return {
      ...payload,
      is_enabled: Boolean(payload.is_enabled) && items.length > 0,
      count: items.length,
      items,
    };
  },

  resolveImageUrl(imageUrl?: string | null): string | null {
    if (!imageUrl) return null;
    if (/^https?:\/\//i.test(imageUrl)) return imageUrl;
    if (imageUrl.startsWith('/api/v1/erp')) {
      const apiHost = APP_CONFIG.apiBaseUrl.replace(/\/api\/v1\/erp\/?$/i, '');
      return `${apiHost}${imageUrl}`;
    }
    if (imageUrl.startsWith('/')) {
      return `${APP_CONFIG.apiBaseUrl}${imageUrl}`;
    }
    return `${APP_CONFIG.apiBaseUrl}/${imageUrl}`;
  },
};
