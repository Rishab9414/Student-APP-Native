import { MOCK_DASHBOARD_CONFIG } from '@/mock/dashboard';
import { DashboardService } from '@/services/interfaces';
import { delay } from '@/services/mock/storage';
import { UserRole } from '@/types/auth';
import { DashboardWidgetConfig } from '@/types/dashboard';

export const dashboardMockService: DashboardService = {
  async getDashboardConfiguration(role: UserRole): Promise<DashboardWidgetConfig[]> {
    await delay(150);
    const widgets = MOCK_DASHBOARD_CONFIG[role] ?? [];
    return widgets.filter((w) => w.visible).sort((a, b) => a.order - b.order);
  },
};
