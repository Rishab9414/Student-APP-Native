import { apiClient, ApiEnvelope } from '@/api/axios';
import { ENDPOINTS } from '@/api/endpoints';
import { ErpNotificationsResponse } from '@/types/common';

export const notificationApiService = {
  async getMyNotifications(limit = 40): Promise<ErpNotificationsResponse> {
    const { data } = await apiClient.get<ApiEnvelope<ErpNotificationsResponse>>(
      ENDPOINTS.NOTIFICATIONS.MY_LIST,
      { params: { limit } }
    );
    return data.data ?? { unread_count: 0, items: [] };
  },

  async markRead(payload: { keys?: string[]; mark_all?: boolean }): Promise<void> {
    await apiClient.post(ENDPOINTS.NOTIFICATIONS.MARK_READ, payload);
  },

  async registerPushToken(
    platform: 'android' | 'ios' | 'web_pwa',
    deviceToken: string
  ): Promise<void> {
    await apiClient.post(ENDPOINTS.NOTIFICATIONS.PUSH_REGISTER, {
      platform,
      device_token: deviceToken,
    });
  },
};
