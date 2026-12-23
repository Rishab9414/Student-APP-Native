import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { router } from 'expo-router';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  UserCheck,
} from 'lucide-react-native';
import { AppHeader } from '@/components/ui/AppHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorView } from '@/components/ui/ErrorView';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { BrandColors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { erpApi } from '@/services';
import { useAppStore } from '@/store/useAppStore';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const STATUS_COLORS: Record<string, { bg: string; fg: string }> = {
  present: { bg: BrandColors.successSoft, fg: BrandColors.success },
  absent: { bg: BrandColors.dangerSoft, fg: BrandColors.danger },
  late: { bg: BrandColors.warningSoft, fg: BrandColors.warning },
  half_day: { bg: BrandColors.warningSoft, fg: BrandColors.warning },
  on_leave: { bg: BrandColors.primarySoft, fg: BrandColors.primary },
};

export function TeacherSelfAttendanceScreen() {
  const unreadNotifications = useAppStore((s) => s.unreadNotifications);

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [monthIndex, setMonthIndex] = useState(now.getMonth());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [employee, setEmployee] = useState<Record<string, unknown> | null>(null);
  const [summary, setSummary] = useState<Record<string, unknown> | null>(null);
  const [records, setRecords] = useState<Record<string, unknown>[]>([]);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const res = await erpApi.attendance.getTeacherMyAttendance({
        year,
        month: monthIndex + 1,
      });
      setEmployee((res.employee as Record<string, unknown>) ?? null);
      setSummary((res.summary as Record<string, unknown>) ?? null);
      setRecords(Array.isArray(res.records) ? (res.records as Record<string, unknown>[]) : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your attendance');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [year, monthIndex]);

  useEffect(() => {
    setLoading(true);
    loadData();
  }, [loadData]);

  const changeMonth = (delta: number) => {
    let nextMonth = monthIndex + delta;
    let nextYear = year;
    if (nextMonth < 0) {
      nextMonth = 11;
      nextYear -= 1;
    } else if (nextMonth > 11) {
      nextMonth = 0;
      nextYear += 1;
    }
    setMonthIndex(nextMonth);
    setYear(nextYear);
  };

  return (
    <View style={styles.root}>
      <AppHeader
        title="My Attendance"
        subtitle={`${MONTH_NAMES[monthIndex]} ${year}`}
        showBack
        unreadCount={unreadNotifications}
        onBackPress={() => router.back()}
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadData();
            }}
          />
        }
      >
        <View style={styles.monthBar}>
          <TouchableOpacity onPress={() => changeMonth(-1)} style={styles.monthBtn}>
            <ChevronLeft size={20} color={BrandColors.primary} />
          </TouchableOpacity>
          <View style={styles.monthLabelWrap}>
            <Calendar size={16} color={BrandColors.primary} />
            <Text style={styles.monthLabel}>
              {MONTH_NAMES[monthIndex]} {year}
            </Text>
          </View>
          <TouchableOpacity onPress={() => changeMonth(1)} style={styles.monthBtn}>
            <ChevronRight size={20} color={BrandColors.primary} />
          </TouchableOpacity>
        </View>

        {loading ? (
          <LoadingSkeleton lines={4} />
        ) : error ? (
          <ErrorView message={error} onRetry={loadData} />
        ) : (
          <>
            {employee ? (
              <View style={styles.card}>
                <View style={styles.empRow}>
                  <View style={styles.empIcon}>
                    <UserCheck size={20} color={BrandColors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.empName}>{String(employee.full_name ?? 'Teacher')}</Text>
                    <Text style={styles.metaText}>
                      {String(employee.employee_code ?? '')}
                      {employee.email ? ` • ${employee.email}` : ''}
                    </Text>
                  </View>
                </View>
              </View>
            ) : null}

            {summary ? (
              <View style={styles.kpiGrid}>
                <View style={[styles.kpiBox, { backgroundColor: '#EFF6FF' }]}>
                  <Text style={[styles.kpiVal, { color: BrandColors.primary }]}>
                    {String(summary.attendance_percentage ?? 0)}%
                  </Text>
                  <Text style={styles.kpiLbl}>Attendance</Text>
                </View>
                <View style={[styles.kpiBox, { backgroundColor: BrandColors.successSoft }]}>
                  <Text style={[styles.kpiVal, { color: BrandColors.success }]}>
                    {String(summary.present_days ?? 0)}
                  </Text>
                  <Text style={styles.kpiLbl}>Present</Text>
                </View>
                <View style={[styles.kpiBox, { backgroundColor: BrandColors.dangerSoft }]}>
                  <Text style={[styles.kpiVal, { color: BrandColors.danger }]}>
                    {String(summary.absent_days ?? 0)}
                  </Text>
                  <Text style={styles.kpiLbl}>Absent</Text>
                </View>
                <View style={[styles.kpiBox, { backgroundColor: BrandColors.warningSoft }]}>
                  <Text style={[styles.kpiVal, { color: BrandColors.warning }]}>
                    {String(summary.late_days ?? 0)}
                  </Text>
                  <Text style={styles.kpiLbl}>Late</Text>
                </View>
              </View>
            ) : null}

            {records.length === 0 ? (
              <EmptyState
                title="No attendance records"
                description={`No records found for ${MONTH_NAMES[monthIndex]} ${year}.`}
              />
            ) : (
              records.map((rec, idx) => {
                const stKey = String(rec.status ?? 'present').toLowerCase();
                const palette = STATUS_COLORS[stKey] ?? STATUS_COLORS.present;
                return (
                  <View key={String(rec.id ?? idx)} style={styles.card}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.dateTitle}>{String(rec.attendance_date ?? '-')}</Text>
                      <View style={[styles.badgePill, { backgroundColor: palette.bg }]}>
                        <Text style={[styles.badgeText, { color: palette.fg }]}>
                          {stKey.replace('_', ' ').toUpperCase()}
                        </Text>
                      </View>
                    </View>
                    {rec.check_in_at || rec.check_out_at ? (
                      <View style={styles.timeRow}>
                        <Clock size={13} color={BrandColors.textSecondary} />
                        <Text style={styles.metaText}>
                          {rec.check_in_at ? `In: ${String(rec.check_in_at).slice(11, 16) || rec.check_in_at}` : ''}
                          {rec.check_out_at
                            ? `  •  Out: ${String(rec.check_out_at).slice(11, 16) || rec.check_out_at}`
                            : ''}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                );
              })
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BrandColors.background },
  scroll: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xxxl },
  monthBar: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.md,
    padding: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...Shadows.card,
  },
  monthBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.sm,
    backgroundColor: BrandColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthLabelWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  monthLabel: { ...Typography.subtitle, color: BrandColors.primary },
  card: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: 6,
    borderWidth: 1,
    borderColor: BrandColors.divider,
    ...Shadows.card,
  },
  empRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  empIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: BrandColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empName: { fontSize: 15, fontWeight: '700', color: BrandColors.primary },
  metaText: { fontSize: 12, color: BrandColors.textSecondary },
  kpiGrid: { flexDirection: 'row', gap: 8 },
  kpiBox: {
    flex: 1,
    borderRadius: Radius.md,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 2,
  },
  kpiVal: { fontSize: 16, fontWeight: '800' },
  kpiLbl: { fontSize: 11, fontWeight: '600', color: BrandColors.textSecondary },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dateTitle: { fontSize: 14, fontWeight: '700', color: BrandColors.primary },
  badgePill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.full },
  badgeText: { fontSize: 10.5, fontWeight: '700' },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
});
