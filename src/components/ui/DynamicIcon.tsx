import React from 'react';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Bus,
  Calendar,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CalendarOff,
  ClipboardCheck,
  Clock,
  Download,
  FileEdit,
  FileSpreadsheet,
  FolderOpen,
  GraduationCap,
  HelpCircle,
  Home,
  IdCard,
  LayoutGrid,
  Library,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Settings,
  ShieldCheck,
  User,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react-native';

const ICON_MAP: Record<string, React.ComponentType<{ size?: number; color?: string }>> = {
  Home,
  Calendar,
  CalendarCheck,
  Wallet,
  BookOpen,
  LayoutGrid,
  Clock,
  GraduationCap,
  FileSpreadsheet,
  FolderOpen,
  Award,
  Library,
  Megaphone,
  CalendarDays,
  Bus,
  IdCard,
  CalendarOff,
  Download,
  User,
  Settings,
  HelpCircle,
  ClipboardCheck,
  Users,
  FileEdit,
  BarChart3,
  MessageCircle,
  MessageSquare,
  CalendarClock,
  ShieldCheck,
  UserCheck,
  Bell,
};

interface DynamicIconProps {
  name: string;
  size?: number;
  color?: string;
}

export function DynamicIcon({ name, size = 20, color = '#00326d' }: DynamicIconProps) {
  const IconComponent = ICON_MAP[name] ?? LayoutGrid;
  return <IconComponent size={size} color={color} />;
}
