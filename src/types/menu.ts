import { UserRole } from './auth';

export interface BackendAppMenuItem {
  id: number;
  user_type: string;
  menu_placement: 'dashboard' | 'all' | 'both' | string;
  menu_code: string;
  menu_name: string;
  subtitle?: string | null;
  icon_name: string;
  color?: string | null;
  route_path?: string | null;
  api_endpoint?: string | null;
  module_code?: string | null;
  badge_text?: string | null;
  display_order: number;
}

export interface AppMenusResponseData {
  user_type: string;
  dashboard_menus: BackendAppMenuItem[];
  all_menus: BackendAppMenuItem[];
}

export interface SubmenuItem {
  id: string;
  code: string;
  name: string;
  icon: string;
  screenKey: string;
  order: number;
  visible: boolean;
  permission?: string;
}

export interface MenuItem {
  id: string;
  code: string;
  name: string;
  subtitle?: string | null;
  icon: string;
  color?: string | null;
  routePath?: string | null;
  screenKey: string;
  order: number;
  visible: boolean;
  permission?: string;
  showInBottomTab?: boolean;
  tabRoute?: string;
  badgeCount?: number;
  badgeText?: string | null;
  submenus?: SubmenuItem[];
}

export type RoleMenuConfig = Record<UserRole, MenuItem[]>;
