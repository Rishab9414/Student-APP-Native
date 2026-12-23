import { AuthSession, DemoAccountInfo, LoginCredentials, UserRole } from '@/types/auth';
import { DashboardWidgetConfig } from '@/types/dashboard';
import { MenuItem } from '@/types/menu';
import { AnyUserProfile } from '@/types/user';

export interface AuthService {
  login(credentials: LoginCredentials): Promise<{ session: AuthSession; user: AnyUserProfile }>;
  loginAsDemo(role: UserRole): Promise<{ session: AuthSession; user: AnyUserProfile }>;
  logout(): Promise<void>;
  getCurrentUser(): Promise<{ session: AuthSession; user: AnyUserProfile } | null>;
  getDemoAccounts(): Promise<DemoAccountInfo[]>;
}

export interface MenuService {
  getMenus(role: UserRole): Promise<MenuItem[]>;
  getBottomNavigation(role: UserRole): Promise<MenuItem[]>;
}

export interface DashboardService {
  getDashboardConfiguration(role: UserRole): Promise<DashboardWidgetConfig[]>;
}
