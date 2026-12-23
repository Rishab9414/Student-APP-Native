import { apiClient, ApiEnvelope } from '@/api/axios';
import { ENDPOINTS } from '@/api/endpoints';
import { MOCK_MENUS } from '@/mock/menus';
import { MenuService } from '@/services/interfaces';
import { UserRole } from '@/types/auth';
import { AppMenusResponseData, BackendAppMenuItem, MenuItem } from '@/types/menu';

function resolveScreenKey(item: BackendAppMenuItem): string {
  const haystack = `${item.menu_code} ${item.route_path ?? ''} ${item.api_endpoint ?? ''}`.toLowerCase();

  if (haystack.includes('dashboard')) return 'dashboard';
  if (haystack.includes('shuffle')) return 'section_shuffle';
  if (
    haystack.includes('my_classes') ||
    haystack.includes('my-classes') ||
    haystack.includes('my_class') ||
    haystack.includes('my-class') ||
    haystack.includes('teachers/my-classes')
  ) {
    return 'my_classes';
  }
  if (
    haystack.includes('attendance/teachers/my') ||
    haystack.includes('my_attendance') ||
    haystack.includes('my-attendance') ||
    haystack.includes('self_attendance')
  ) {
    return 'my_attendance';
  }
  if (haystack.includes('mark') && haystack.includes('attendance')) return 'mark_attendance';
  if (haystack.includes('attendance')) return 'attendance';
  if (haystack.includes('homework') || haystack.includes('assignment')) return 'homework';
  if (haystack.includes('timetable') && haystack.includes('teacher')) return 'teacher_timetable';
  if (haystack.includes('timetable')) return 'timetable';
  if (haystack.includes('fee')) return 'fees';
  if (haystack.includes('hall-ticket') || haystack.includes('exam')) return 'examinations';
  if (haystack.includes('report-card') || haystack.includes('result')) return 'results';
  if (haystack.includes('marks')) return 'marks_entry';
  if (haystack.includes('leave') && item.user_type.includes('teacher')) return 'teacher_leave';
  if (haystack.includes('leave')) return 'leave_request';
  if (haystack.includes('ptm')) return 'ptm_booking';
  if (haystack.includes('pickup') || haystack.includes('visitor')) return 'authorized_pickup';
  if (haystack.includes('chat') || haystack.includes('message')) return 'parent_communication';
  if (haystack.includes('family') || haystack.includes('children') || haystack.includes('sibling')) {
    return 'my_children';
  }
  if (haystack.includes('notice') || haystack.includes('announcement') || haystack.includes('circular')) {
    return 'notices';
  }
  if (haystack.includes('behav')) return 'behaviour';
  if (haystack.includes('holiday')) return 'holidays';
  if (haystack.includes('event')) return 'events';
  if (haystack.includes('library')) return 'library';
  if (haystack.includes('transport') || haystack.includes('bus')) return 'transport';
  if (haystack.includes('material') || haystack.includes('download')) return 'downloads';
  if (haystack.includes('id-card') || haystack.includes('id_card')) return 'id_card';
  if (haystack.includes('class')) return 'my_classes';
  if (haystack.includes('notification')) return 'notifications';
  if (haystack.includes('profile')) return 'profile';
  if (haystack.includes('setting')) return 'settings';
  if (haystack.includes('help') || haystack.includes('support')) return 'help_support';

  return item.menu_code.toLowerCase();
}

function mapBackendMenu(item: BackendAppMenuItem): MenuItem {
  return {
    id: String(item.id),
    code: item.menu_code,
    name: item.menu_name,
    subtitle: item.subtitle,
    icon: item.icon_name || 'LayoutGrid',
    color: item.color,
    routePath: item.route_path,
    screenKey: resolveScreenKey(item),
    order: item.display_order ?? 0,
    visible: true,
    module_code: item.module_code,
    badgeText: item.badge_text,
  } as MenuItem;
}

export const menuApiService: MenuService & {
  getAppMenus: (userType?: string) => Promise<{
    dashboardMenus: MenuItem[];
    allMenus: MenuItem[];
  }>;
} = {
  async getAppMenus(userType?: string) {
    const { data } = await apiClient.get<ApiEnvelope<AppMenusResponseData>>(
      ENDPOINTS.MOBILE.APP_MENUS,
      { params: userType ? { user_type: userType } : undefined }
    );

    const payload = data.data;
    const dashboardMenus = (payload?.dashboard_menus ?? [])
      .slice()
      .sort((a, b) => a.display_order - b.display_order)
      .map(mapBackendMenu);

    const allMenus = (payload?.all_menus ?? [])
      .slice()
      .sort((a, b) => a.display_order - b.display_order)
      .map(mapBackendMenu);

    return { dashboardMenus, allMenus };
  },

  async getMenus(role: UserRole): Promise<MenuItem[]> {
    const { allMenus } = await this.getAppMenus(role);
    return allMenus;
  },

  async getBottomNavigation(role: UserRole): Promise<MenuItem[]> {
    // Bottom tabs map to the 5 Expo Router tab files (index, attendance, fees, homework, more)
    const fallbackTabs = (MOCK_MENUS[role] ?? []).filter(
      (item) => item.visible && item.showInBottomTab
    );
    return fallbackTabs.sort((a, b) => a.order - b.order);
  },
};
