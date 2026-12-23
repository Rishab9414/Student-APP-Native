import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Linking, Platform } from 'react-native';
import { apiClient, ApiEnvelope } from '@/api/axios';
import { ENDPOINTS } from '@/api/endpoints';
import { tokenStore } from '@/api/tokenStore';
import { APP_CONFIG } from '@/config/environment';
import { CreateAnnouncementPayload, ErpAnnouncementItem } from '@/types/common';

function normalizePaths(raw: Record<string, unknown>): string[] {
  const candidate =
    raw.attachments_json ??
    raw.attachment_paths_json ??
    raw.attachment_paths ??
    raw.attachments ??
    raw.file_paths ??
    raw.files ??
    [];
  let list: unknown[] = [];
  if (Array.isArray(candidate)) {
    list = candidate;
  } else if (typeof candidate === 'string' && candidate.trim()) {
    try {
      const parsed = JSON.parse(candidate);
      list = Array.isArray(parsed) ? parsed : [candidate];
    } catch {
      list = [candidate];
    }
  }
  return list
    .map((entry) => {
      if (typeof entry === 'string') return entry.trim();
      if (entry && typeof entry === 'object') {
        const obj = entry as Record<string, unknown>;
        return String(obj.path ?? obj.file_path ?? obj.url ?? '').trim();
      }
      return '';
    })
    .filter(Boolean);
}

function normalizeItem(item: ErpAnnouncementItem): ErpAnnouncementItem {
  return {
    ...item,
    attachment_paths: normalizePaths(item as unknown as Record<string, unknown>),
  };
}

export const announcementApiService = {
  async list(): Promise<ErpAnnouncementItem[]> {
    const { data } = await apiClient.get<ApiEnvelope<ErpAnnouncementItem[]>>(
      ENDPOINTS.ANNOUNCEMENTS.LIST
    );
    return (data.data ?? []).map(normalizeItem);
  },

  async create(payload: CreateAnnouncementPayload): Promise<ErpAnnouncementItem> {
    const { data } = await apiClient.post<ApiEnvelope<ErpAnnouncementItem>>(
      ENDPOINTS.ANNOUNCEMENTS.CREATE,
      payload
    );
    return normalizeItem(data.data);
  },

  async update(
    announcementId: string | number,
    payload: Partial<CreateAnnouncementPayload>
  ): Promise<ErpAnnouncementItem> {
    const { data } = await apiClient.patch<ApiEnvelope<ErpAnnouncementItem>>(
      ENDPOINTS.ANNOUNCEMENTS.UPDATE(announcementId),
      payload
    );
    return normalizeItem(data.data);
  },

  async getPublishPolicy() {
    const { data } = await apiClient.get<
      ApiEnvelope<{ publish_requires_otp?: boolean; requires_otp_to_publish?: boolean }>
    >(ENDPOINTS.ANNOUNCEMENTS.PUBLISH_POLICY);
    return data.data ?? {};
  },

  async publishWithOtp(announcementId: string | number, otp: string): Promise<ErpAnnouncementItem> {
    const { data } = await apiClient.post<ApiEnvelope<ErpAnnouncementItem>>(
      ENDPOINTS.ANNOUNCEMENTS.PUBLISH_OTP(announcementId),
      { otp }
    );
    return normalizeItem(data.data);
  },

  getAttachmentDownloadUrl(path: string): string {
    if (/^https?:\/\//i.test(path)) return path;
    return `${APP_CONFIG.apiBaseUrl}${ENDPOINTS.ANNOUNCEMENTS.DOWNLOAD_ATTACHMENT}?path=${encodeURIComponent(path)}`;
  },

  async downloadAndOpenAttachment(path: string): Promise<void> {
    const url = this.getAttachmentDownloadUrl(path);
    if (Platform.OS === 'web') {
      await Linking.openURL(url);
      return;
    }

    const [token, campusId] = await Promise.all([
      tokenStore.getAccessToken(),
      tokenStore.getCampusId(),
    ]);

    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (campusId) headers['X-Campus-ID'] = campusId;

    const rawName = path.split('/').pop() || `circular_${Date.now()}.pdf`;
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
      await Sharing.shareAsync(downloaded.uri, {
        mimeType: safeName.toLowerCase().endsWith('.pdf') ? 'application/pdf' : undefined,
        dialogTitle: rawName,
      });
      return;
    }

    await Linking.openURL(downloaded.uri);
  },
};
