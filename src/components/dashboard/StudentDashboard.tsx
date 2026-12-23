import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  Bell,
  Calendar,
  CalendarCheck,
  ChevronRight,
  ClipboardList,
  School,
  Trophy,
  Wallet,
} from 'lucide-react-native';
import { DynamicIcon } from '@/components/ui/DynamicIcon';
import { BrandColors, Radius, Shadows, Spacing } from '@/constants/theme';
import { navigateToScreenKey } from '@/navigation/ScreenRegistry';
import { useAppStore } from '@/store/useAppStore';
import { DashboardWidgetConfig } from '@/types/dashboard';
import { StudentProfile } from '@/types/user';

export interface LiveStudentDashboardData {
  fullName: string;
  classLabel: string;
  rollNo: string;
  attendancePct: number;
  pendingAssignments: number;
  upcomingExams: number;
  pendingFeeAmount: number;
  todaysTimetable: Array<{ id: string; time: string; subject: string }>;
  upcomingEvents: Array<{ id: string; title: string; date: string }>;
  latestNotices: Array<{ id: string; title: string; date: string }>;
}

interface StudentDashboardProps {
  student: StudentProfile;
  widgets: DashboardWidgetConfig[];
  liveData?: LiveStudentDashboardData | null;
}

export function StudentDashboard({ student, widgets, liveData }: StudentDashboardProps) {
  const dashboardMenus = useAppStore((s) => s.dashboardMenus);

  const displayName = liveData?.fullName || student.name;
  const classLabel =
    liveData?.classLabel ||
    [student.className, student.section].filter(Boolean).join('-') ||
    'Student';
  const rollNo = liveData?.rollNo || (student.rollNumber ? String(student.rollNumber) : '-');
  const attendancePct = liveData?.attendancePct ?? student.attendancePercentage ?? 0;
  const pendingAssignments = liveData?.pendingAssignments ?? 0;
  const upcomingExams = liveData?.upcomingExams ?? 0;
  const pendingFeeAmount = liveData?.pendingFeeAmount ?? 0;
  const todaysSlots = liveData?.todaysTimetable ?? [];
  const upcomingEvents = liveData?.upcomingEvents ?? [];
  const latestNotices = liveData?.latestNotices ?? [];

  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase() || 'GT';

  const renderWidget = (widget: DashboardWidgetConfig) => {
    switch (widget.type) {
      case 'welcome':
        return (
          <TouchableOpacity
            key={widget.id}
            activeOpacity={0.9}
            onPress={() => navigateToScreenKey('profile')}
            style={styles.welcomeBanner}
          >
            <View style={styles.avatarRing}>
              <Text style={styles.avatarRingText}>{initials}</Text>
            </View>
            <View style={styles.welcomeTextWrap}>
              <Text style={styles.goodMorning}>Good Morning,</Text>
              <Text style={styles.studentName} numberOfLines={1}>
                {displayName} 👋
              </Text>
              <Text style={styles.classMeta}>
                Class {classLabel}  |  Roll No. {rollNo}
              </Text>
            </View>
            <View style={styles.schoolArt}>
              <School size={44} color="#7EA8DB" />
            </View>
          </TouchableOpacity>
        );

      case 'summary_grid':
        return (
          <View key={widget.id} style={styles.kpiRow}>
            <TouchableOpacity
              activeOpacity={0.85}
              style={[styles.kpiCard, { backgroundColor: '#EDF9F2' }]}
              onPress={() => navigateToScreenKey('attendance')}
            >
              <View style={[styles.kpiIconBox, { backgroundColor: '#D6F3E2' }]}>
                <CalendarCheck size={17} color="#16A34A" />
              </View>
              <Text style={styles.kpiLabel} numberOfLines={1}>
                Attendance
              </Text>
              <Text style={styles.kpiValue}>{attendancePct}%</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              style={[styles.kpiCard, { backgroundColor: '#FFF7ED' }]}
              onPress={() => navigateToScreenKey('homework')}
            >
              <View style={[styles.kpiIconBox, { backgroundColor: '#FFEDD5' }]}>
                <ClipboardList size={17} color="#EA580C" />
              </View>
              <Text style={styles.kpiLabel} numberOfLines={1}>
                Assignments
              </Text>
              <Text style={[styles.kpiValue, { color: BrandColors.primary }]}>
                {pendingAssignments}
              </Text>
              <Text style={styles.kpiSub}>Active</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              style={[styles.kpiCard, { backgroundColor: '#F4F1FF' }]}
              onPress={() => navigateToScreenKey('examinations')}
            >
              <View style={[styles.kpiIconBox, { backgroundColor: '#E9E2FF' }]}>
                <Calendar size={17} color="#7C3AED" />
              </View>
              <Text style={styles.kpiLabel} numberOfLines={1}>
                Exams
              </Text>
              <Text style={[styles.kpiValue, { color: BrandColors.primary }]}>
                {upcomingExams}
              </Text>
              <Text style={styles.kpiSub}>Records</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              style={[styles.kpiCard, { backgroundColor: '#FFF0F1' }]}
              onPress={() => navigateToScreenKey('fees')}
            >
              <View style={[styles.kpiIconBox, { backgroundColor: '#FFE0E3' }]}>
                <Wallet size={17} color="#DC2626" />
              </View>
              <Text style={styles.kpiLabel} numberOfLines={1}>
                Fees
              </Text>
              <Text style={styles.kpiValueSmall} numberOfLines={1}>
                {pendingFeeAmount > 0
                  ? `₹${pendingFeeAmount.toLocaleString('en-IN')}`
                  : 'Paid'}
              </Text>
              <Text
                style={[
                  styles.kpiSub,
                  { color: pendingFeeAmount > 0 ? '#DC2626' : '#16A34A' },
                ]}
              >
                {pendingFeeAmount > 0 ? 'Due' : 'Cleared'}
              </Text>
            </TouchableOpacity>
          </View>
        );

      case 'quick_module_grid':
        if (dashboardMenus.length === 0) return null;
        return (
          <View key={widget.id} style={styles.moduleGrid}>
            {dashboardMenus.map((mod) => {
              const iconColor = mod.color || BrandColors.primary;
              const iconBg = `${iconColor}18`;
              return (
                <TouchableOpacity
                  key={mod.id}
                  activeOpacity={0.8}
                  style={styles.moduleCard}
                  onPress={() => navigateToScreenKey(mod.screenKey)}
                >
                  <View style={[styles.moduleIconWrap, { backgroundColor: iconBg }]}>
                    <DynamicIcon name={mod.icon} size={20} color={iconColor} />
                  </View>
                  <Text style={styles.moduleLabel} numberOfLines={2}>
                    {mod.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        );

      case 'timetable_events_split':
        return (
          <View key={widget.id} style={styles.splitRow}>
            <View style={styles.splitCard}>
              <View style={styles.splitHeader}>
                <View style={styles.splitTitleRow}>
                  <Calendar size={15} color={BrandColors.primary} />
                  <Text style={styles.splitTitle} numberOfLines={1}>
                    Today&apos;s Timetable
                  </Text>
                </View>
                <TouchableOpacity onPress={() => navigateToScreenKey('timetable')}>
                  <Text style={styles.viewAll}>View All</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.ttList}>
                {todaysSlots.length === 0 ? (
                  <Text style={styles.emptyText}>No classes today</Text>
                ) : (
                  todaysSlots.slice(0, 4).map((slot) => (
                    <TouchableOpacity
                      key={slot.id}
                      activeOpacity={0.8}
                      style={styles.ttRow}
                      onPress={() => navigateToScreenKey('timetable')}
                    >
                      <Text style={styles.ttTime}>{slot.time}</Text>
                      <View style={styles.ttSubjectPill}>
                        <Text style={styles.ttSubject} numberOfLines={1}>
                          {slot.subject}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  ))
                )}
              </View>
            </View>

            <View style={styles.splitCard}>
              <View style={styles.splitHeader}>
                <View style={styles.splitTitleRow}>
                  <Calendar size={15} color={BrandColors.primary} />
                  <Text style={styles.splitTitle} numberOfLines={1}>
                    Upcoming Events
                  </Text>
                </View>
              </View>

              <View style={styles.eventList}>
                {upcomingEvents.length === 0 ? (
                  <Text style={styles.emptyText}>No upcoming events</Text>
                ) : (
                  upcomingEvents.slice(0, 2).map((evt) => (
                    <TouchableOpacity
                      key={evt.id}
                      activeOpacity={0.8}
                      style={styles.eventRow}
                      onPress={() => navigateToScreenKey('events')}
                    >
                      <View style={styles.eventIconBox}>
                        <Trophy size={16} color="#D97706" />
                      </View>
                      <View style={styles.eventInfo}>
                        <Text style={styles.eventTitle} numberOfLines={1}>
                          {evt.title}
                        </Text>
                        <Text style={styles.eventDate} numberOfLines={1}>
                          {evt.date}
                        </Text>
                      </View>
                      <ChevronRight size={14} color={BrandColors.textMuted} />
                    </TouchableOpacity>
                  ))
                )}
              </View>
            </View>
          </View>
        );

      case 'recent_notices':
        return (
          <View key={widget.id} style={styles.noticeCard}>
            <View style={styles.splitHeader}>
              <View style={styles.splitTitleRow}>
                <Bell size={16} color={BrandColors.primary} />
                <Text style={styles.noticeHeaderTitle}>Latest Notices</Text>
              </View>
              <TouchableOpacity onPress={() => navigateToScreenKey('notices')}>
                <Text style={styles.viewAll}>View All</Text>
              </TouchableOpacity>
            </View>

            {latestNotices.length === 0 ? (
              <Text style={styles.emptyText}>No recent notices</Text>
            ) : (
              latestNotices.slice(0, 2).map((n) => (
                <TouchableOpacity
                  key={n.id}
                  activeOpacity={0.8}
                  style={styles.noticeRow}
                  onPress={() => navigateToScreenKey('notices')}
                >
                  <View style={styles.redDot} />
                  <View style={styles.noticeTextWrap}>
                    <Text style={styles.noticeTitle} numberOfLines={2}>
                      {n.title}
                    </Text>
                    <Text style={styles.noticeDate}>{n.date}</Text>
                  </View>
                  <ChevronRight size={18} color={BrandColors.textMuted} />
                </TouchableOpacity>
              ))
            )}
          </View>
        );

      default:
        return null;
    }
  };

  return <View style={styles.container}>{widgets.map(renderWidget)}</View>;
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.md,
  },
  welcomeBanner: {
    backgroundColor: '#E6F0FC',
    borderRadius: Radius.lg,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderWidth: 1,
    borderColor: '#D2E3F8',
    ...Shadows.card,
  },
  avatarRing: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: BrandColors.primary,
    borderWidth: 3,
    borderColor: BrandColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarRingText: {
    color: BrandColors.white,
    fontSize: 19,
    fontWeight: '700',
  },
  welcomeTextWrap: {
    flex: 1,
    gap: 2,
  },
  goodMorning: {
    fontSize: 13,
    color: BrandColors.textSecondary,
    fontWeight: '500',
  },
  studentName: {
    fontSize: 18,
    fontWeight: '800',
    color: BrandColors.primary,
  },
  classMeta: {
    fontSize: 12,
    color: BrandColors.textSecondary,
    fontWeight: '500',
  },
  schoolArt: {
    opacity: 0.85,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
  },
  kpiCard: {
    flex: 1,
    borderRadius: Radius.md,
    padding: 10,
    alignItems: 'flex-start',
    gap: 3,
    borderWidth: 1,
    borderColor: '#E8EEF5',
    ...Shadows.card,
  },
  kpiIconBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: BrandColors.textSecondary,
  },
  kpiValue: {
    fontSize: 17,
    fontWeight: '800',
    color: BrandColors.primary,
  },
  kpiValueSmall: {
    fontSize: 14,
    fontWeight: '800',
    color: BrandColors.primary,
  },
  kpiSub: {
    fontSize: 10,
    fontWeight: '600',
    color: BrandColors.textSecondary,
  },
  moduleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  moduleCard: {
    width: '18.5%',
    backgroundColor: BrandColors.white,
    borderRadius: Radius.md,
    paddingVertical: 10,
    paddingHorizontal: 4,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: BrandColors.divider,
    ...Shadows.card,
  },
  moduleIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moduleLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: BrandColors.primary,
    textAlign: 'center',
    lineHeight: 13,
  },
  splitRow: {
    flexDirection: 'row',
    gap: 10,
  },
  splitCard: {
    flex: 1,
    backgroundColor: BrandColors.white,
    borderRadius: Radius.lg,
    padding: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: BrandColors.divider,
    ...Shadows.card,
  },
  splitHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  splitTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  splitTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: BrandColors.primary,
  },
  viewAll: {
    fontSize: 11,
    fontWeight: '700',
    color: BrandColors.primaryLight,
  },
  ttList: {
    gap: 7,
  },
  ttRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ttTime: {
    fontSize: 10,
    color: BrandColors.textSecondary,
    fontWeight: '600',
    width: 48,
  },
  ttSubjectPill: {
    flex: 1,
    backgroundColor: BrandColors.primarySoft,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 5,
  },
  ttSubject: {
    fontSize: 11,
    fontWeight: '600',
    color: BrandColors.primary,
  },
  eventList: {
    gap: 8,
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFD',
    borderRadius: Radius.sm,
    padding: 8,
  },
  eventIconBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#FFF5E6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventInfo: {
    flex: 1,
    gap: 1,
  },
  eventTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: BrandColors.primary,
  },
  eventDate: {
    fontSize: 10,
    color: BrandColors.textSecondary,
  },
  noticeCard: {
    backgroundColor: BrandColors.white,
    borderRadius: Radius.lg,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: BrandColors.divider,
    ...Shadows.card,
  },
  noticeHeaderTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: BrandColors.primary,
  },
  noticeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFD',
    borderRadius: Radius.md,
    padding: 10,
  },
  redDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: BrandColors.danger,
  },
  noticeTextWrap: {
    flex: 1,
    gap: 2,
  },
  noticeTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: BrandColors.primary,
  },
  noticeDate: {
    fontSize: 11,
    color: BrandColors.textSecondary,
  },
  emptyText: {
    fontSize: 12,
    color: BrandColors.textMuted,
    fontStyle: 'italic',
  },
});
