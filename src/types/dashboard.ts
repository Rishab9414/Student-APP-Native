import { UserRole } from './auth';

export type DashboardWidgetType =
  | 'welcome'
  | 'child_selector'
  | 'achievement_banner'
  | 'summary_grid'
  | 'quick_actions'
  | 'quick_module_grid'
  | 'timetable_events_split'
  | 'upcoming_events'
  | 'todays_timetable'
  | 'upcoming_exams'
  | 'recent_homework'
  | 'learning_progress'
  | 'recent_notices'
  | 'my_classes'
  | 'attendance_pending'
  | 'homework_evaluation'
  | 'leave_status'
  | 'parent_messages'
  | 'latest_results'
  | 'transport_info';

export interface SummaryCardData {
  id: string;
  title: string;
  value: string;
  subtitle?: string;
  icon: string;
  tone: 'default' | 'success' | 'warning' | 'danger' | 'info';
  navigationTarget: string;
}

export interface QuickActionItem {
  id: string;
  label: string;
  icon: string;
  navigationTarget: string;
}

export interface DashboardWidgetConfig {
  id: string;
  code: string;
  title: string;
  type: DashboardWidgetType;
  order: number;
  visible: boolean;
  navigationTarget?: string;
  sampleData?: Record<string, unknown>;
}

export type RoleDashboardConfig = Record<UserRole, DashboardWidgetConfig[]>;
