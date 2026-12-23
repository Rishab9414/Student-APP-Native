import React from 'react';
import { router } from 'expo-router';
import { AnnouncementsScreen } from '@/components/screens/AnnouncementsScreen';
import { BehaviourScreen } from '@/components/screens/BehaviourScreen';
import { CommunicationScreen } from '@/components/screens/CommunicationScreen';
import { ExamsScreen } from '@/components/screens/ExamsScreen';
import { HolidaysScreen } from '@/components/screens/HolidaysScreen';
import { LibraryScreen } from '@/components/screens/LibraryScreen';
import { NotificationsScreen } from '@/components/screens/NotificationsScreen';
import { ProfileScreen } from '@/components/screens/ProfileScreen';
import { TeacherLeaveScreen } from '@/components/screens/TeacherLeaveScreen';
import { TeacherMyClassesScreen } from '@/components/screens/TeacherMyClassesScreen';
import { TeacherSectionShuffleScreen } from '@/components/screens/TeacherSectionShuffleScreen';
import { TeacherSelfAttendanceScreen } from '@/components/screens/TeacherSelfAttendanceScreen';
import { TimetableScreen } from '@/components/screens/TimetableScreen';
import { ModulePlaceholder } from '@/components/ui/ModulePlaceholder';

export interface RegisteredScreen {
  key: string;
  title: string;
  tabRoute?: string;
  render?: () => React.ReactNode;
}

const REGISTRY: Record<string, RegisteredScreen> = {
  dashboard: { key: 'dashboard', title: 'Dashboard', tabRoute: '/(tabs)' },
  attendance: { key: 'attendance', title: 'Attendance', tabRoute: '/(tabs)/attendance' },
  mark_attendance: { key: 'mark_attendance', title: 'Mark Attendance', tabRoute: '/(tabs)/attendance' },
  my_attendance: {
    key: 'my_attendance',
    title: 'My Attendance',
    render: () => <TeacherSelfAttendanceScreen />,
  },
  fees: { key: 'fees', title: 'Fee Details', tabRoute: '/(tabs)/fees' },
  homework: { key: 'homework', title: 'Assignments', tabRoute: '/(tabs)/homework' },
  homework_management: { key: 'homework_management', title: 'Assignments', tabRoute: '/(tabs)/homework' },
  more: { key: 'more', title: 'More', tabRoute: '/(tabs)/more' },

  timetable: { key: 'timetable', title: 'Timetable', render: () => <TimetableScreen /> },
  teacher_timetable: {
    key: 'teacher_timetable',
    title: 'My Timetable',
    render: () => <TimetableScreen />,
  },
  examinations: {
    key: 'examinations',
    title: 'Exams & Hall Tickets',
    render: () => <ExamsScreen initialTab="hall_tickets" />,
  },
  results: {
    key: 'results',
    title: 'Report Cards & Results',
    render: () => <ExamsScreen initialTab="report_cards" />,
  },
  library: { key: 'library', title: 'Library', render: () => <LibraryScreen /> },
  behaviour: { key: 'behaviour', title: 'Behaviour', render: () => <BehaviourScreen /> },
  notices: {
    key: 'notices',
    title: 'Notices & Announcements',
    render: () => <AnnouncementsScreen />,
  },
  events: { key: 'events', title: 'Upcoming Events', render: () => <HolidaysScreen /> },
  holidays: { key: 'holidays', title: 'Holidays', render: () => <HolidaysScreen /> },
  transport: { key: 'transport', title: 'Transport Details' },
  id_card: { key: 'id_card', title: 'Student ID Card' },
  leave_request: { key: 'leave_request', title: 'Leave Request' },
  teacher_leave: {
    key: 'teacher_leave',
    title: 'Leave Management',
    render: () => <TeacherLeaveScreen />,
  },
  downloads: { key: 'downloads', title: 'Downloads' },
  profile: { key: 'profile', title: 'Profile', render: () => <ProfileScreen /> },
  settings: { key: 'settings', title: 'Settings' },
  help_support: { key: 'help_support', title: 'Help & Support' },
  notifications: {
    key: 'notifications',
    title: 'Notifications',
    render: () => <NotificationsScreen />,
  },
  my_classes: {
    key: 'my_classes',
    title: 'My Classes',
    render: () => <TeacherMyClassesScreen />,
  },
  section_shuffle: {
    key: 'section_shuffle',
    title: 'Section Shuffling',
    render: () => <TeacherSectionShuffleScreen />,
  },
  marks_entry: {
    key: 'marks_entry',
    title: 'Marks Entry',
    render: () => <ExamsScreen initialTab="marks" />,
  },
  marks_summary: {
    key: 'marks_summary',
    title: 'Report Cards & Publish',
    render: () => <ExamsScreen initialTab="publish" />,
  },
  parent_communication: {
    key: 'parent_communication',
    title: 'Messages & Chat',
    render: () => <CommunicationScreen />,
  },
  my_children: { key: 'my_children', title: 'My Children' },
  ptm_booking: { key: 'ptm_booking', title: 'PTM Appointment Booking' },
  authorized_pickup: { key: 'authorized_pickup', title: 'Authorized Pickup Persons' },
};

export function isRegisteredScreen(key: string): boolean {
  return Boolean(REGISTRY[key]);
}

export function navigateToScreenKey(screenKey: string): void {
  const entry = REGISTRY[screenKey];
  if (!entry) return;
  if (entry.tabRoute) {
    router.push(entry.tabRoute as never);
    return;
  }
  router.push(`/screen/${screenKey}` as never);
}

export function renderRegisteredScreen(screenKey: string): React.ReactNode {
  const entry = REGISTRY[screenKey];
  if (!entry) {
    return (
      <ModulePlaceholder
        title="Screen Not Found"
        screenKey={screenKey}
        description="This screen key is not registered in the central ScreenRegistry."
      />
    );
  }
  if (entry.render) {
    return entry.render();
  }
  return <ModulePlaceholder title={entry.title} screenKey={entry.key} />;
}
