import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Linking, Platform } from 'react-native';
import { apiClient, ApiEnvelope } from '@/api/axios';
import { ENDPOINTS } from '@/api/endpoints';
import { tokenStore } from '@/api/tokenStore';
import { APP_CONFIG } from '@/config/environment';

export interface PopupMediaItem {
  media_type: 'image' | 'gif' | 'video' | string;
  media_path: string;
}

export interface ActivePopupItem {
  id: string | number;
  popup_type: 'birthday' | 'custom' | string;
  title: string;
  message?: string | null;
  media_type?: string | null;
  media_path?: string | null;
  media_items?: PopupMediaItem[];
  priority: number;
  target_audience: string;
  start_date?: string | null;
  end_date?: string | null;
}

export const popupApiService = {
  async getActivePopups(studentId?: string | number): Promise<ActivePopupItem[]> {
    const { data } = await apiClient.get<ApiEnvelope<ActivePopupItem[]>>(ENDPOINTS.POPUPS.ACTIVE, {
      params: studentId ? { student_id: studentId } : undefined,
    });
    const list = Array.isArray(data.data) ? data.data : [];
    return list.slice().sort((a, b) => Number(a.priority ?? 0) - Number(b.priority ?? 0));
  },

  getMediaDownloadUrl(path: string): string {
    if (/^https?:\/\//i.test(path)) return path;
    return `${APP_CONFIG.apiBaseUrl}${ENDPOINTS.POPUPS.MEDIA_DOWNLOAD}?path=${encodeURIComponent(
      path
    )}`;
  },

  async getAuthHeaders(): Promise<Record<string, string>> {
    const [token, campusId] = await Promise.all([
      tokenStore.getAccessToken(),
      tokenStore.getCampusId(),
    ]);
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (campusId && /^\d+$/.test(campusId)) headers['X-Campus-ID'] = campusId;
    return headers;
  },

  async openVideoOnNative(path: string): Promise<void> {
    const url = this.getMediaDownloadUrl(path);
    const headers = await this.getAuthHeaders();

    if (Platform.OS === 'web') {
      await Linking.openURL(url);
      return;
    }

    const rawName = path.split('/').pop() || `popup_video_${Date.now()}.mp4`;
    const safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const destFile = new File(Paths.cache, safeName);
    const downloaded = await File.downloadFileAsync(url, destFile, {
      headers,
      idempotent: true,
    });

    const canPreview = await File.canPreview(downloaded).catch(() => false);
    if (canPreview) {
      await File.preview(downloaded);
      return;
    }
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(downloaded.uri, { dialogTitle: rawName });
      return;
    }
    await Linking.openURL(downloaded.uri);
  },
};
