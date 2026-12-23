import { MOCK_MENUS } from '@/mock/menus';
import { MenuService } from '@/services/interfaces';
import { delay } from '@/services/mock/storage';
import { UserRole } from '@/types/auth';
import { MenuItem } from '@/types/menu';

export const menuMockService: MenuService = {
  async getMenus(role: UserRole): Promise<MenuItem[]> {
    await delay(100);
    const items = MOCK_MENUS[role] ?? [];
    return items
      .filter((item) => item.visible)
      .sort((a, b) => a.order - b.order)
      .map((item) => ({
        ...item,
        submenus: item.submenus
          ?.filter((sub) => sub.visible)
          .sort((a, b) => a.order - b.order),
      }));
  },

  async getBottomNavigation(role: UserRole): Promise<MenuItem[]> {
    await delay(100);
    const items = MOCK_MENUS[role] ?? [];
    return items
      .filter((item) => item.visible && item.showInBottomTab)
      .sort((a, b) => a.order - b.order);
  },
};
