import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import {
  LiveStudentDashboardData,
  StudentDashboard,
} from '@/components/dashboard/StudentDashboard';
import { AchievementBanner } from '@/components/ui/AchievementBanner';
import { ActivePopupModal } from '@/components/ui/ActivePopupModal';
import { AppHeader } from '@/components/ui/AppHeader';
import { ChildSelector } from '@/components/ui/ChildSelector';
import { DashboardSummaryCard } from '@/components/ui/DashboardSummaryCard';
import { DynamicIcon } from '@/components/ui/DynamicIcon';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import {
  ParentProfileCard,
  StudentProfileCard,
  TeacherProfileCard,
} from '@/components/ui/StudentProfileCard';
import { DATA_SOURCE } from '@/config/environment';
import { BrandColors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { MOCK_EVENTS } from '@/mock/events';
import { MOCK_EXAMINATIONS } from '@/mock/examinations';
import { MOCK_HOMEWORK } from '@/mock/homework';
import { MOCK_NOTICES } from '@/mock/notices';
import { MOCK_TEACHER_CLASSES } from '@/mock/teachers';
import { MOCK_TIMETABLE } from '@/mock/timetable';
import { navigateToScreenKey } from '@/navigation/ScreenRegistry';
import { erpApi } from '@/services';
import { ActivePopupItem } from '@/services/api/popupApiService';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';
import { DayOfWeekCode } from '@/types/common';
import { DashboardWidgetConfig, QuickActionItem, SummaryCardData } from '@/types/dashboard';
import { ParentProfile, StudentProfile, TeacherProfile } from '@/types/user';

function getTodayDayCode(): DayOfWeekCode {
  const map: DayOfWeekCode[] = ['MON', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  return map[new Date().getDay()] ?? 'MON';
}

function calcAttendancePct(rows: Array<Record<string, unknown>>): number {
  if (!rows.length) return 0;
  const presentCount = rows.filter((r) => {
    const st = String(r.status ?? '').toLowerCase();
    return st === 'present' || st === 'late';
  }).length;
  return Math.round((presentCount / rows.length) * 100);
}

export default function DynamicDashboardScreen() {
  const { user, role, children, selectedChildId, switchChild } = useAuthStore();
  const { dashboardConfig, dashboardMenus, isLoadingConfig, unreadNotifications, loadRoleConfig } =
    useAppStore();

  const [liveLoading, setLiveLoading] = useState(false);
  const [liveStudentData, setLiveStudentData] = useState<LiveStudentDashboardData | null>(null);
  const [liveTeacherData, setLiveTeacherData] = useState<{
    classesCount: number;
    studentsCount: number;
    homeworkCount: number;
    classesList: Array<{ id: string; title: string; subtitle: string }>;
    timetable: Array<{ id: string; subject: string; time: string; room: string; period: number }>;
  } | null>(null);
  const [liveParentChildData, setLiveParentChildData] = useState<{
    attendancePct: number;
    feePending: number;
    homeworkCount: number;
    examsCount: number;
    timetable: Array<{ id: string; subject: string; time: string; room: string; period: number }>;
  } | null>(null);

  const [activePopups, setActivePopups] = useState<ActivePopupItem[]>([]);

  const selectedChild = useMemo(
    () => children.find((c) => c.id === selectedChildId) ?? children[0] ?? null,
    [children, selectedChildId]
  );

  const popupStorageKey = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    return `gyantutor_dismissed_popups_${today}_${user?.id ?? 'u'}_${role ?? 'r'}_${
      role === 'parent' ? (selectedChild?.id ?? 'none') : 'self'
    }`;
  }, [user?.id, role, selectedChild?.id]);

  const loadActivePopups = useCallback(async () => {
    if (DATA_SOURCE !== 'API' || !role) return;
    try {
      const studentParam = role === 'parent' ? selectedChild?.id : undefined;
      const [items, rawDismissed] = await Promise.all([
        erpApi.popups.getActivePopups(studentParam).catch(() => []),
        AsyncStorage.getItem(popupStorageKey).catch(() => null),
      ]);
      const dismissedSet = new Set<string>(
        rawDismissed ? (JSON.parse(rawDismissed) as string[]) : []
      );
      setActivePopups(items.filter((p) => !dismissedSet.has(String(p.id))));
    } catch {
      // Ignore popup fetch errors
    }
  }, [role, selectedChild?.id, popupStorageKey]);

  useFocusEffect(
    useCallback(() => {
      loadActivePopups();
    }, [loadActivePopups])
  );

  const handleDismissPopup = useCallback(
    async (popupId: string | number) => {
      setActivePopups((prev) => prev.filter((p) => String(p.id) !== String(popupId)));
      try {
        const raw = await AsyncStorage.getItem(popupStorageKey);
        const list: string[] = raw ? JSON.parse(raw) : [];
        if (!list.includes(String(popupId))) {
          list.push(String(popupId));
          await AsyncStorage.setItem(popupStorageKey, JSON.stringify(list));
        }
      } catch {
        // Ignore storage error
      }
    },
    [popupStorageKey]
  );

  const handleDismissAllPopups = useCallback(async () => {
    const ids = activePopups.map((p) => String(p.id));
    setActivePopups([]);
    try {
      const raw = await AsyncStorage.getItem(popupStorageKey);
      const list: string[] = raw ? JSON.parse(raw) : [];
      const merged = Array.from(new Set([...list, ...ids]));
      await AsyncStorage.setItem(popupStorageKey, JSON.stringify(merged));
    } catch {
      // Ignore storage error
    }
  }, [activePopups, popupStorageKey]);

  const fetchLiveDashboard = useCallback(async () => {
    if (DATA_SOURCE !== 'API' || !role) return;
    setLiveLoading(true);
    try {
      const todayCode = getTodayDayCode();

      if (role === 'student') {
        const [dash, assignmentsList, announcementsList, ttList, attRecords] = await Promise.all([
          erpApi.student.getDashboard().catch(() => ({} as Record<string, unknown>)),
          erpApi.assignments.list().catch(() => []),
          erpApi.student.getAnnouncements().catch(() => []),
          erpApi.timetable.getTimetable({ day_of_week: todayCode }).catch(() => []),
          erpApi.attendance.getRecords().catch(() => []),
        ]);

        const stuObj = (dash.student as Record<string, unknown>) ?? {};
        const enrObj = (dash.enrollment as Record<string, unknown>) ?? {};
        const dashAtt = Array.isArray(dash.attendance)
          ? (dash.attendance as Array<Record<string, unknown>>)
          : [];
        const dashHw = Array.isArray(dash.homework)
          ? (dash.homework as Array<Record<string, unknown>>)
          : [];
        const dashResults = Array.isArray(dash.results)
          ? (dash.results as Array<Record<string, unknown>>)
          : [];
        const dashInvoices = Array.isArray(dash.invoices)
          ? (dash.invoices as Array<Record<string, unknown>>)
          : [];
        const dashTt = Array.isArray(dash.timetable)
          ? (dash.timetable as Array<Record<string, unknown>>)
          : [];

        const fullName =
          [stuObj.first_name, stuObj.last_name].filter(Boolean).join(' ').trim() ||
          user?.name ||
          'Student';
        const classLabel =
          [enrObj.class_name ?? stuObj.class_name, enrObj.section_name ?? stuObj.section_name]
            .filter(Boolean)
            .join('-') || 'Class';
        const rollNo = String(enrObj.roll_no ?? stuObj.roll_no ?? '-');

        const attSource = attRecords.length > 0 ? (attRecords as unknown as Array<Record<string, unknown>>) : dashAtt;
        const attendancePct = calcAttendancePct(attSource);

        const pendingFeeAmount = dashInvoices.reduce((sum, inv) => {
          const total = Number(inv.total_amount ?? 0);
          const paid = Number(inv.paid_amount ?? 0);
          return sum + Math.max(0, total - paid);
        }, 0);

        const mappedTt =
          ttList.length > 0
            ? ttList.map((t) => ({
                id: String(t.id),
                time: t.start_time,
                subject: t.subject_name ?? 'Subject',
              }))
            : dashTt.map((t, idx) => ({
                id: String(t.id ?? idx),
                time: String(t.start_time ?? ''),
                subject: String(t.subject_name ?? 'Subject'),
              }));

        const mappedNotices = (announcementsList as Array<Record<string, unknown>>).map((n, idx) => ({
          id: String(n.id ?? idx),
          title: String(n.title ?? n.subject ?? 'Announcement'),
          date: String(n.published_at ?? n.created_at ?? '').slice(0, 10),
        }));

        setLiveStudentData({
          fullName,
          classLabel,
          rollNo,
          attendancePct,
          pendingAssignments: assignmentsList.length > 0 ? assignmentsList.length : dashHw.length,
          upcomingExams: dashResults.length,
          pendingFeeAmount,
          todaysTimetable: mappedTt,
          upcomingEvents: [],
          latestNotices: mappedNotices,
        });
      } else if (role === 'teacher') {
        const [dash, ttList] = await Promise.all([
          erpApi.teacher.getDashboard().catch(() => ({} as Record<string, unknown>)),
          erpApi.timetable
            .getTimetable({
              day_of_week: todayCode,
              teacher_user_id: user?.id,
            })
            .catch(() => []),
        ]);

        const classes = Array.isArray(dash.classes)
          ? (dash.classes as Array<Record<string, unknown>>)
          : [];
        const students = Array.isArray(dash.students)
          ? (dash.students as Array<Record<string, unknown>>)
          : [];
        const hw = Array.isArray(dash.homework)
          ? (dash.homework as Array<Record<string, unknown>>)
          : [];

        setLiveTeacherData({
          classesCount: classes.length,
          studentsCount: students.length,
          homeworkCount: hw.length,
          classesList: classes.map((c, idx) => ({
            id: String(c.id ?? idx),
            title: `${c.class_name ?? 'Class'}${c.section_name ? `-${c.section_name}` : ''}`,
            subtitle: String(c.subject_name ?? c.room_no ?? 'Assigned Class'),
          })),
          timetable: ttList.map((t) => ({
            id: String(t.id),
            subject: `${t.subject_name ?? 'Subject'} (${t.class_name ?? ''}${t.section_name ? `-${t.section_name}` : ''})`,
            time: `${t.start_time} – ${t.end_time}`,
            room: t.room_no ?? '',
            period: t.period_no,
          })),
        });
      } else if (role === 'parent') {
        const childId = selectedChild?.id;
        const dash = childId
          ? await erpApi.parent.getChildOverview(childId).catch(() => ({} as Record<string, unknown>))
          : await erpApi.parent.getDashboard().catch(() => ({} as Record<string, unknown>));

        const activeBundle = (dash.active_child as Record<string, unknown>) ?? dash;
        const att = Array.isArray(activeBundle.attendance)
          ? (activeBundle.attendance as Array<Record<string, unknown>>)
          : [];
        const invs = Array.isArray(activeBundle.invoices)
          ? (activeBundle.invoices as Array<Record<string, unknown>>)
          : [];
        const hw = Array.isArray(activeBundle.homework)
          ? (activeBundle.homework as Array<Record<string, unknown>>)
          : [];
        const exams = Array.isArray(activeBundle.results)
          ? (activeBundle.results as Array<Record<string, unknown>>)
          : [];
        const tt = Array.isArray(activeBundle.timetable)
          ? (activeBundle.timetable as Array<Record<string, unknown>>)
          : [];

        const feePending = invs.reduce((sum, inv) => {
          return sum + Math.max(0, Number(inv.total_amount ?? 0) - Number(inv.paid_amount ?? 0));
        }, 0);

        setLiveParentChildData({
          attendancePct: calcAttendancePct(att),
          feePending,
          homeworkCount: hw.length,
          examsCount: exams.length,
          timetable: tt.map((t, idx) => ({
            id: String(t.id ?? idx),
            subject: String(t.subject_name ?? 'Subject'),
            time: `${t.start_time ?? ''} – ${t.end_time ?? ''}`,
            room: String(t.room_no ?? ''),
            period: Number(t.period_no ?? idx + 1),
          })),
        });
      }
    } finally {
      setLiveLoading(false);
    }
  }, [role, user?.id, user?.name, selectedChild?.id]);

  useEffect(() => {
    fetchLiveDashboard();
  }, [fetchLiveDashboard]);

  const summaryCards: SummaryCardData[] = useMemo(() => {
    if (role === 'teacher') {
      return [
        {
          id: 't1',
          title: 'My Classes',
          value: String(
            DATA_SOURCE === 'API' ? (liveTeacherData?.classesCount ?? 0) : MOCK_TEACHER_CLASSES.length
          ),
          subtitle: 'Assigned',
          icon: 'Users',
          tone: 'default',
          navigationTarget: 'my_classes',
        },
        {
          id: 't2',
          title: 'Total Students',
          value: String(DATA_SOURCE === 'API' ? (liveTeacherData?.studentsCount ?? 0) : 120),
          subtitle: 'In scope',
          icon: 'GraduationCap',
          tone: 'info',
          navigationTarget: 'my_classes',
        },
        {
          id: 't3',
          title: "Today's Classes",
          value: String(DATA_SOURCE === 'API' ? (liveTeacherData?.timetable.length ?? 0) : 5),
          subtitle: 'Scheduled',
          icon: 'Clock',
          tone: 'success',
          navigationTarget: 'teacher_timetable',
        },
        {
          id: 't4',
          title: 'Assignments',
          value: String(DATA_SOURCE === 'API' ? (liveTeacherData?.homeworkCount ?? 0) : 12),
          subtitle: 'Managed',
          icon: 'ClipboardCheck',
          tone: 'warning',
          navigationTarget: 'homework_management',
        },
      ];
    }

    const child = selectedChild;
    const attPct =
      DATA_SOURCE === 'API'
        ? (liveParentChildData?.attendancePct ?? 0)
        : (child?.attendancePercentage ?? 92);
    const feePending =
      DATA_SOURCE === 'API'
        ? (liveParentChildData?.feePending ?? 0)
        : child?.feeStatus === 'Pending'
          ? 12000
          : 0;
    const hwCount =
      DATA_SOURCE === 'API'
        ? (liveParentChildData?.homeworkCount ?? 0)
        : (child?.pendingHomeworkCount ?? 0);
    const examCount =
      DATA_SOURCE === 'API'
        ? (liveParentChildData?.examsCount ?? 0)
        : (child?.upcomingExamsCount ?? 0);

    return [
      {
        id: 'p1',
        title: 'Attendance',
        value: `${attPct}%`,
        subtitle: child?.classSection ?? 'Child',
        icon: 'CalendarCheck',
        tone: 'success',
        navigationTarget: 'attendance',
      },
      {
        id: 'p2',
        title: 'Fee Status',
        value: feePending > 0 ? `₹${feePending.toLocaleString('en-IN')}` : 'Paid',
        subtitle: feePending > 0 ? 'Due' : 'No dues',
        icon: 'Wallet',
        tone: feePending > 0 ? 'danger' : 'info',
        navigationTarget: 'fees',
      },
      {
        id: 'p3',
        title: 'Assignments',
        value: `${hwCount}`,
        subtitle: 'Active',
        icon: 'BookOpen',
        tone: 'warning',
        navigationTarget: 'homework',
      },
      {
        id: 'p4',
        title: 'Exams',
        value: `${examCount}`,
        subtitle: 'Results',
        icon: 'FileSpreadsheet',
        tone: 'default',
        navigationTarget: 'examinations',
      },
    ];
  }, [role, selectedChild, liveTeacherData, liveParentChildData]);

  const quickActions: QuickActionItem[] = useMemo(() => {
    if (role === 'teacher') {
      return [
        { id: 'qa1', label: 'Mark Attendance', icon: 'ClipboardCheck', navigationTarget: 'mark_attendance' },
        { id: 'qa2', label: 'Assignments', icon: 'BookOpen', navigationTarget: 'homework_management' },
        { id: 'qa3', label: 'Enter Marks', icon: 'FileEdit', navigationTarget: 'marks_entry' },
        { id: 'qa4', label: 'My Timetable', icon: 'Clock', navigationTarget: 'teacher_timetable' },
      ];
    }
    if (role === 'parent') {
      return [
        { id: 'qa1', label: 'Pay Fees', icon: 'Wallet', navigationTarget: 'fees' },
        { id: 'qa2', label: 'Attendance', icon: 'CalendarCheck', navigationTarget: 'attendance' },
        { id: 'qa3', label: 'Assignments', icon: 'BookOpen', navigationTarget: 'homework' },
        { id: 'qa4', label: 'Timetable', icon: 'Clock', navigationTarget: 'timetable' },
      ];
    }
    return [];
  }, [role]);

  const activeClassLabel = useMemo(() => {
    if (role === 'student') {
      const s = user as StudentProfile;
      return `${s?.className ?? '8'}-${s?.section ?? 'A'}`;
    }
    if (role === 'parent' && selectedChild) {
      return `${selectedChild.className}-${selectedChild.section}`;
    }
    return '8-A';
  }, [role, user, selectedChild]);

  const renderWidget = (widget: DashboardWidgetConfig) => {
    switch (widget.type) {
      case 'welcome':
        if (role === 'student' && user) {
          return (
            <StudentProfileCard
              key={widget.id}
              student={user as StudentProfile}
              onPress={() => navigateToScreenKey('profile')}
            />
          );
        }
        if (role === 'teacher' && user) {
          return (
            <TeacherProfileCard
              key={widget.id}
              teacher={user as TeacherProfile}
              onPress={() => navigateToScreenKey('profile')}
            />
          );
        }
        if (role === 'parent' && user) {
          return (
            <ParentProfileCard
              key={widget.id}
              parent={user as ParentProfile}
              onPress={() => navigateToScreenKey('profile')}
            />
          );
        }
        return null;

      case 'child_selector':
        return (
          <ChildSelector
            key={widget.id}
            childrenList={children}
            selectedChildId={selectedChildId}
            onSelectChild={switchChild}
          />
        );

      case 'achievement_banner':
        return (
          <AchievementBanner
            key={widget.id}
            onPress={() => widget.navigationTarget && navigateToScreenKey(widget.navigationTarget)}
          />
        );

      case 'summary_grid':
        return (
          <View key={widget.id} style={styles.summaryGrid}>
            {summaryCards.map((card) => (
              <DashboardSummaryCard
                key={card.id}
                item={card}
                onPress={() => navigateToScreenKey(card.navigationTarget)}
              />
            ))}
          </View>
        );

      case 'quick_actions': {
        const items =
          dashboardMenus.length > 0
            ? dashboardMenus.map((m) => ({
                id: m.id,
                label: m.name,
                icon: m.icon,
                color: m.color,
                navigationTarget: m.screenKey,
              }))
            : quickActions.map((qa) => ({ ...qa, color: BrandColors.primary }));
        if (items.length === 0) return null;
        return (
          <View key={widget.id} style={styles.section}>
            <Text style={styles.sectionTitle}>{widget.title}</Text>
            <View style={styles.quickGrid}>
              {items.map((qa) => (
                <TouchableOpacity
                  key={qa.id}
                  activeOpacity={0.85}
                  style={styles.quickBtn}
                  onPress={() => navigateToScreenKey(qa.navigationTarget)}
                >
                  <View
                    style={[
                      styles.quickIcon,
                      { backgroundColor: `${qa.color || BrandColors.primary}18` },
                    ]}
                  >
                    <DynamicIcon
                      name={qa.icon}
                      size={20}
                      color={qa.color || BrandColors.primary}
                    />
                  </View>
                  <Text style={styles.quickLabel} numberOfLines={2}>
                    {qa.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        );
      }

      case 'upcoming_events':
        if (DATA_SOURCE === 'API') return null;
        return (
          <View key={widget.id} style={styles.section}>
            <SectionHeader
              title={widget.title}
              onViewAll={() => navigateToScreenKey('events')}
            />
            {MOCK_EVENTS.slice(0, 2).map((evt) => (
              <TouchableOpacity
                key={evt.id}
                activeOpacity={0.85}
                style={styles.listCard}
                onPress={() => navigateToScreenKey('events')}
              >
                <View style={styles.listCardLeft}>
                  <Text style={styles.listTitle}>{evt.title}</Text>
                  <Text style={styles.listMeta}>
                    {evt.date}, {evt.time} • {evt.venue}
                  </Text>
                </View>
                <ChevronRight size={18} color={BrandColors.textSecondary} />
              </TouchableOpacity>
            ))}
          </View>
        );

      case 'todays_timetable': {
        const slots =
          DATA_SOURCE === 'API'
            ? role === 'teacher'
              ? (liveTeacherData?.timetable ?? [])
              : (liveParentChildData?.timetable ?? [])
            : (role === 'teacher'
                ? MOCK_TIMETABLE.filter((t) => t.teacherId === user?.id)
                : MOCK_TIMETABLE.filter((t) => t.classLabel === activeClassLabel)
              ).map((s) => ({
                id: s.id,
                subject: s.subject,
                time: `${s.startTime} – ${s.endTime}`,
                room: s.room,
                period: s.period,
              }));

        return (
          <View key={widget.id} style={styles.section}>
            <SectionHeader
              title={widget.title}
              onViewAll={() =>
                navigateToScreenKey(role === 'teacher' ? 'teacher_timetable' : 'timetable')
              }
            />
            {slots.length === 0 ? (
              <View style={styles.listCard}>
                <Text style={styles.listMeta}>No periods scheduled today</Text>
              </View>
            ) : (
              slots.slice(0, 3).map((slot) => (
                <View key={slot.id} style={styles.listCard}>
                  <View style={styles.listCardLeft}>
                    <Text style={styles.listTitle}>{slot.subject}</Text>
                    <Text style={styles.listMeta}>
                      {slot.time}
                      {slot.room ? ` • ${slot.room}` : ''}
                    </Text>
                  </View>
                  <Text style={styles.pill}>P{slot.period}</Text>
                </View>
              ))
            )}
          </View>
        );
      }

      case 'my_classes': {
        const classes =
          DATA_SOURCE === 'API'
            ? (liveTeacherData?.classesList ?? [])
            : MOCK_TEACHER_CLASSES.map((c) => ({
                id: c.id,
                title: `Class ${c.classLabel} — ${c.subject}`,
                subtitle: `${c.studentCount} Students • ${c.roomNumber}`,
              }));
        return (
          <View key={widget.id} style={styles.section}>
            <SectionHeader
              title={widget.title}
              onViewAll={() => navigateToScreenKey('my_classes')}
            />
            {classes.map((cls) => (
              <TouchableOpacity
                key={cls.id}
                style={styles.listCard}
                onPress={() => navigateToScreenKey('my_classes')}
              >
                <View style={styles.listCardLeft}>
                  <Text style={styles.listTitle}>{cls.title}</Text>
                  <Text style={styles.listMeta}>{cls.subtitle}</Text>
                </View>
                <ChevronRight size={18} color={BrandColors.textSecondary} />
              </TouchableOpacity>
            ))}
          </View>
        );
      }

      case 'recent_homework': {
        if (DATA_SOURCE === 'API') return null;
        const [cls, sec] = activeClassLabel.split('-');
        const hw = MOCK_HOMEWORK.filter((h) => h.className === cls && h.section === sec).slice(0, 2);
        return (
          <View key={widget.id} style={styles.section}>
            <SectionHeader
              title={widget.title}
              onViewAll={() => navigateToScreenKey('homework')}
            />
            {hw.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.listCard}
                onPress={() => navigateToScreenKey('homework')}
              >
                <View style={styles.listCardLeft}>
                  <Text style={styles.listTitle}>{item.title}</Text>
                  <Text style={styles.listMeta}>
                    {item.subject} • Due {item.dueDate}
                  </Text>
                </View>
                <Text style={styles.pill}>{item.status}</Text>
              </TouchableOpacity>
            ))}
          </View>
        );
      }

      case 'upcoming_exams': {
        if (DATA_SOURCE === 'API') return null;
        const exams = MOCK_EXAMINATIONS.filter((e) =>
          role === 'teacher'
            ? ['8-A', '9-A', '10-B'].includes(e.classLabel)
            : e.classLabel === activeClassLabel
        ).slice(0, 2);
        return (
          <View key={widget.id} style={styles.section}>
            <SectionHeader
              title={widget.title}
              onViewAll={() => navigateToScreenKey('examinations')}
            />
            {exams.map((ex) => (
              <View key={ex.id} style={styles.listCard}>
                <View style={styles.listCardLeft}>
                  <Text style={styles.listTitle}>
                    {ex.subject} ({ex.title})
                  </Text>
                  <Text style={styles.listMeta}>
                    {ex.date} • {ex.startTime} • {ex.room}
                  </Text>
                </View>
                <Text style={styles.pill}>{ex.classLabel}</Text>
              </View>
            ))}
          </View>
        );
      }

      case 'recent_notices': {
        if (DATA_SOURCE === 'API') return null;
        const notices = MOCK_NOTICES.filter((n) => !role || n.targetRoles.includes(role)).slice(0, 2);
        return (
          <View key={widget.id} style={styles.section}>
            <SectionHeader
              title={widget.title}
              onViewAll={() => navigateToScreenKey('notices')}
            />
            {notices.map((n) => (
              <TouchableOpacity
                key={n.id}
                style={styles.listCard}
                onPress={() => navigateToScreenKey('notices')}
              >
                <View style={styles.listCardLeft}>
                  <Text style={styles.listTitle}>{n.title}</Text>
                  <Text style={styles.listMeta} numberOfLines={1}>
                    {n.summary}
                  </Text>
                </View>
                <ChevronRight size={18} color={BrandColors.textSecondary} />
              </TouchableOpacity>
            ))}
          </View>
        );
      }

      default:
        return (
          <TouchableOpacity
            key={widget.id}
            style={styles.listCard}
            onPress={() => widget.navigationTarget && navigateToScreenKey(widget.navigationTarget)}
          >
            <View style={styles.listCardLeft}>
              <Text style={styles.listTitle}>{widget.title}</Text>
              <Text style={styles.listMeta}>Tap to open {widget.title.toLowerCase()}</Text>
            </View>
            <ChevronRight size={18} color={BrandColors.textSecondary} />
          </TouchableOpacity>
        );
    }
  };

  const avatarInitials = useMemo(() => {
    const name = liveStudentData?.fullName || user?.name;
    if (!name) return 'GT';
    return name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0])
      .join('')
      .toUpperCase();
  }, [liveStudentData?.fullName, user?.name]);

  return (
    <View style={styles.root}>
      <AppHeader
        title="GyanTutor"
        erpBrand
        subtitle={
          role === 'student'
            ? 'Student Dashboard'
            : role === 'teacher'
              ? 'Teacher Dashboard'
              : 'Parent Dashboard'
        }
        avatarInitials={avatarInitials}
        showMenu
        unreadCount={unreadNotifications}
        onMenuPress={() => navigateToScreenKey('more')}
        onNotificationPress={() => navigateToScreenKey('notifications')}
        onAvatarPress={() => navigateToScreenKey('profile')}
      />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={isLoadingConfig || liveLoading}
            onRefresh={() => {
              if (role) loadRoleConfig(role);
              fetchLiveDashboard();
            }}
          />
        }
      >
        {(isLoadingConfig || liveLoading) && dashboardConfig.length === 0 ? (
          <LoadingSkeleton lines={4} />
        ) : role === 'student' && user ? (
          <StudentDashboard
            student={user as StudentProfile}
            widgets={dashboardConfig}
            liveData={liveStudentData}
          />
        ) : (
          dashboardConfig.map(renderWidget)
        )}
      </ScrollView>
      <ActivePopupModal
        popups={activePopups}
        onDismissCurrent={handleDismissPopup}
        onDismissAll={handleDismissAllPopups}
      />
    </View>
  );
}

function SectionHeader({ title, onViewAll }: { title: string; onViewAll: () => void }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <TouchableOpacity onPress={onViewAll}>
        <Text style={styles.viewAll}>View all</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: BrandColors.background,
  },
  scroll: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  section: {
    gap: Spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    ...Typography.subtitle,
  },
  viewAll: {
    fontSize: 13,
    fontWeight: '600',
    color: BrandColors.primary,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  quickBtn: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: BrandColors.card,
    borderRadius: Radius.md,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    ...Shadows.card,
  },
  quickIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: BrandColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: BrandColors.text,
  },
  listCard: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.md,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    ...Shadows.card,
  },
  listCardLeft: {
    flex: 1,
    gap: 2,
  },
  listTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: BrandColors.text,
  },
  listMeta: {
    fontSize: 12,
    color: BrandColors.textSecondary,
  },
  pill: {
    fontSize: 11,
    fontWeight: '600',
    color: BrandColors.primaryDark,
    backgroundColor: BrandColors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.xs,
    textTransform: 'capitalize',
  },
});
