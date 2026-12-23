import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Linking, Platform } from 'react-native';
import { apiClient, ApiEnvelope } from '@/api/axios';
import { ENDPOINTS } from '@/api/endpoints';
import { tokenStore } from '@/api/tokenStore';
import { APP_CONFIG } from '@/config/environment';

export interface CreateConversationPayload {
  conversation_type: 'one_to_one' | 'department' | 'group';
  recipient_kind:
    | 'class_teacher'
    | 'subject_teacher'
    | 'department'
    | 'admin_principal'
    | 'group';
  student_id?: number | null;
  subject_id?: number | null;
  department_id?: number | null;
  category_id?: number | null;
  target_employee_id?: number | null;
  target_user_id?: number | null;
  subject: string;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  initial_message: string;
}

export const chatApiService = {
  async getOptions(studentId?: string | number): Promise<Record<string, unknown>> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.CHAT.OPTIONS,
      { params: studentId ? { student_id: studentId } : undefined }
    );
    return data.data ?? {};
  },

  async getDashboard(): Promise<Record<string, unknown>> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.CHAT.DASHBOARD
    );
    return data.data ?? {};
  },

  async getMyConversations(params?: {
    status_filter?: string;
    department_id?: number;
    student_id?: string | number;
    search?: string;
    archived?: boolean;
    unread_only?: boolean;
    limit?: number;
    offset?: number;
  }): Promise<Record<string, unknown>[]> {
    const { data } = await apiClient.get<ApiEnvelope<unknown>>(
      ENDPOINTS.CHAT.MY_CONVERSATIONS,
      { params }
    );
    if (Array.isArray(data.data)) return data.data as Record<string, unknown>[];
    if (data.data && typeof data.data === 'object') {
      const obj = data.data as Record<string, unknown>;
      const list = obj.conversations ?? obj.items ?? obj.rows;
      if (Array.isArray(list)) return list as Record<string, unknown>[];
    }
    return [];
  },

  async createConversation(payload: CreateConversationPayload): Promise<Record<string, unknown>> {
    const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.CHAT.CONVERSATIONS,
      payload
    );
    return data.data ?? {};
  },

  async getConversationDetail(
    conversationId: string | number,
    params?: { limit?: number; before_id?: number }
  ): Promise<Record<string, unknown>> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.CHAT.CONVERSATION_DETAIL(conversationId),
      { params }
    );
    return data.data ?? {};
  },

  async sendMessage(
    conversationId: string | number,
    payload: {
      message_content: string;
      message_type?: 'text' | 'attachment' | 'internal_note';
      reply_to_message_id?: number | null;
      attachment_ids?: number[];
      client_message_uid?: string;
    }
  ): Promise<Record<string, unknown>> {
    const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.CHAT.MESSAGES(conversationId),
      payload
    );
    return data.data ?? {};
  },

  async uploadAttachment(
    conversationId: string | number,
    asset: DocumentPicker.DocumentPickerAsset
  ): Promise<number> {
    const [token, campusId] = await Promise.all([
      tokenStore.getAccessToken(),
      tokenStore.getCampusId(),
    ]);

    const form = new FormData();
    if (Platform.OS === 'web' && asset.file) {
      form.append('file', asset.file);
    } else {
      form.append('file', {
        uri: asset.uri,
        name: asset.name || `attachment_${Date.now()}`,
        type: asset.mimeType || 'application/octet-stream',
      } as unknown as Blob);
    }

    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (campusId && /^\d+$/.test(campusId)) headers['X-Campus-ID'] = campusId;

    const url = `${APP_CONFIG.apiBaseUrl}${ENDPOINTS.CHAT.ATTACHMENTS(conversationId)}`;
    const res = await fetch(url, { method: 'POST', headers, body: form });
    const json = (await res.json().catch(() => ({}))) as {
      data?: Record<string, unknown>;
      detail?: string;
    };
    if (!res.ok) {
      throw new Error(json.detail || `Attachment upload failed (${res.status})`);
    }
    const attId = Number(json.data?.id ?? json.data?.attachment_id ?? 0);
    if (!attId) throw new Error('Invalid attachment ID returned by server.');
    return attId;
  },

  async downloadAttachment(attachmentId: string | number, filename = 'attachment'): Promise<void> {
    const url = `${APP_CONFIG.apiBaseUrl}${ENDPOINTS.CHAT.ATTACHMENT_DOWNLOAD(attachmentId)}`;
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
    if (campusId && /^\d+$/.test(campusId)) headers['X-Campus-ID'] = campusId;

    const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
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
      await Sharing.shareAsync(downloaded.uri, { dialogTitle: filename });
      return;
    }

    await Linking.openURL(downloaded.uri);
  },

  async updateStatus(
    conversationId: string | number,
    payload: { status: string; remarks?: string; escalate?: boolean }
  ) {
    const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.CHAT.STATUS(conversationId),
      payload
    );
    return data.data ?? {};
  },

  async updatePreferences(
    conversationId: string | number,
    payload: { is_muted: boolean; is_archived: boolean }
  ) {
    const { data } = await apiClient.put<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.CHAT.PREFERENCES(conversationId),
      payload
    );
    return data.data ?? {};
  },

  async getAvailability(): Promise<Record<string, unknown>> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.CHAT.AVAILABILITY
    );
    return data.data ?? {};
  },

  async updateAvailability(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
    const { data } = await apiClient.put<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.CHAT.AVAILABILITY,
      payload
    );
    return data.data ?? {};
  },

  getWebSocketUrl(token: string): string {
    const wsBase = APP_CONFIG.apiBaseUrl.replace(/^http/i, 'ws');
    return `${wsBase}/chat/ws?token=${encodeURIComponent(token)}`;
  },
};
