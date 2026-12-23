import { create } from 'zustand';
import { DATA_SOURCE } from '@/config/environment';
import { dashboardService, menuService, notificationService } from '@/services';
import { menuApiService } from '@/services/api/menuApiService';
import { notificationApiService } from '@/services/api/notificationApiService';
import { resetDemoData } from '@/services/mock/storage';
import { UserRole } from '@/types/auth';
import { DashboardWidgetConfig } from '@/types/dashboard';
import { MenuItem } from '@/types/menu';

interface AppState {
  menus: MenuItem[];
  dashboardMenus: MenuItem[];
  bottomTabs: MenuItem[];
  dashboardConfig: DashboardWidgetConfig[];
  unreadNotifications: number;
  isLoadingConfig: boolean;
  dataVersion: number;

  loadRoleConfig: (role: UserRole) => Promise<void>;
  refreshUnreadCount: (role: UserRole) => Promise<void>;
  resetAllDemoData: (role?: UserRole | null) => Promise<void>;
  clearRoleConfig: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  menus: [],
  dashboardMenus: [],
  bottomTabs: [],
  dashboardConfig: [],
  unreadNotifications: 0,
  isLoadingConfig: false,
  dataVersion: 0,

  loadRoleConfig: async (role) => {
    set({ isLoadingConfig: true });
    try {
      if (DATA_SOURCE === 'API') {
        const [{ dashboardMenus, allMenus }, bottomTabs, dashboardConfig, notifRes] =
          await Promise.all([
            menuApiService.getAppMenus(),
            menuService.getBottomNavigation(role),
            dashboardService.getDashboardConfiguration(role),
            notificationApiService.getMyNotifications(40).catch(() => ({
              unread_count: 0,
              items: [],
            })),
          ]);
        set({
          menus: allMenus,
          dashboardMenus,
          bottomTabs,
          dashboardConfig,
          unreadNotifications: notifRes.unread_count ?? 0,
          isLoadingConfig: false,
        });
        return;
      }

      const [menus, bottomTabs, dashboardConfig, unreadNotifications] = await Promise.all([
        menuService.getMenus(role),
        menuService.getBottomNavigation(role),
        dashboardService.getDashboardConfiguration(role),
        notificationService.getUnreadCount(role),
      ]);
      set({
        menus,
        dashboardMenus: menus.filter((m) => !m.showInBottomTab).slice(0, 10),
        bottomTabs,
        dashboardConfig,
        unreadNotifications,
        isLoadingConfig: false,
      });
    } catch {
      set({ isLoadingConfig: false });
    }
  },

  refreshUnreadCount: async (role) => {
    if (DATA_SOURCE === 'API') {
      try {
        const res = await notificationApiService.getMyNotifications(40);
        set({ unreadNotifications: res.unread_count ?? 0 });
      } catch {
        // Ignore transient errors
      }
      return;
    }
    const count = await notificationService.getUnreadCount(role);
    set({ unreadNotifications: count });
  },

  resetAllDemoData: async (role) => {
    await resetDemoData();
    set((s) => ({ dataVersion: s.dataVersion + 1 }));
    if (role && DATA_SOURCE === 'MOCK') {
      const unreadNotifications = await notificationService.getUnreadCount(role);
      set({ unreadNotifications });
    }
  },

  clearRoleConfig: () =>
    set({
      menus: [],
      dashboardMenus: [],
      bottomTabs: [],
      dashboardConfig: [],
      unreadNotifications: 0,
    }),
}));
