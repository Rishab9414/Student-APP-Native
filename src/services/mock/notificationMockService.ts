import { MOCK_EVENTS } from '@/mock/events';
import { MOCK_NOTICES } from '@/mock/notices';
import { delay, getMockState, persistMockMutations } from '@/services/mock/storage';
import { UserRole } from '@/types/auth';

export const notificationMockService = {
  async getNotifications(role: UserRole) {
    await delay(150);
    return getMockState().notifications.filter((n) => n.role === role);
  },

  async getUnreadCount(role: UserRole) {
    await delay(50);
    return getMockState().notifications.filter((n) => n.role === role && !n.read).length;
  },

  async markAsRead(id: string) {
    const item = getMockState().notifications.find((n) => n.id === id);
    if (item) {
      item.read = true;
      await persistMockMutations();
    }
  },

  async getNotices(role: UserRole) {
    await delay(150);
    return MOCK_NOTICES.filter((n) => n.targetRoles.includes(role));
  },

  async getEvents() {
    await delay(150);
    return MOCK_EVENTS;
  },
};
