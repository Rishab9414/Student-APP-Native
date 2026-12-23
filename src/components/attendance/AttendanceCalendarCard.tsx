import React, { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Calendar, RefreshCw } from 'lucide-react-native';
import { BrandColors, Radius, Shadows, Spacing } from '@/constants/theme';
import { ErpAttendanceRecord } from '@/types/student';

const WEEKDAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

type CalendarDayStatus = 'present' | 'absent' | 'late' | 'excused' | 'holiday';

const CELL_STYLES: Record<
  CalendarDayStatus,
  { bg: string; border: string; text: string; shortLabel: string }
> = {
  present: { bg: '#DCFCE7', border: '#86EFAC', text: '#15803D', shortLabel: 'Present' },
  absent: { bg: '#FEE2E2', border: '#FCA5A5', text: '#DC2626', shortLabel: 'Absent' },
  late: { bg: '#FEF3C7', border: '#FCD34D', text: '#B45309', shortLabel: 'Late' },
  excused: { bg: '#DBEAFE', border: '#93C5FD', text: '#1D4ED8', shortLabel: 'Excused' },
  holiday: { bg: '#F3E8FF', border: '#D8B4FE', text: '#7E22CE', shortLabel: 'Holiday' },
};

interface AttendanceCalendarCardProps {
  year: number;
  monthIndex: number; // 0-11
  monthLabel: string;
  records: ErpAttendanceRecord[];
  holidayDates?: string[];
  onRefresh: () => void;
  onSelectMarkedDay: (record: ErpAttendanceRecord) => void;
}

export function AttendanceCalendarCard({
  year,
  monthIndex,
  monthLabel,
  records,
  holidayDates = [],
  onRefresh,
  onSelectMarkedDay,
}: AttendanceCalendarCardProps) {
  const cells = useMemo(() => {
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    // JS getDay(): 0 = Sun, 1 = Mon ... 6 = Sat -> convert to Mon=0 .. Sun=6
    const firstJsDay = new Date(year, monthIndex, 1).getDay();
    const leadingEmpty = (firstJsDay + 6) % 7;

    const recordByDate = new Map<string, ErpAttendanceRecord>();
    for (const r of records) {
      recordByDate.set(r.attendance_date, r);
    }
    const holidaySet = new Set(holidayDates);

    const grid: Array<{
      key: string;
      day: number | null;
      record?: ErpAttendanceRecord;
      isHoliday?: boolean;
    }> = [];

    for (let i = 0; i < leadingEmpty; i++) {
      grid.push({ key: `empty-${i}`, day: null });
    }

    const mm = String(monthIndex + 1).padStart(2, '0');
    for (let d = 1; d <= daysInMonth; d++) {
      const dd = String(d).padStart(2, '0');
      const dateStr = `${year}-${mm}-${dd}`;
      grid.push({
        key: dateStr,
        day: d,
        record: recordByDate.get(dateStr),
        isHoliday: holidaySet.has(dateStr),
      });
    }

    // Pad trailing cells so rows stay aligned in 7 columns
    while (grid.length % 7 !== 0) {
      grid.push({ key: `trail-${grid.length}`, day: null });
    }

    return grid;
  }, [year, monthIndex, records, holidayDates]);

  const rows = useMemo(() => {
    const chunked: typeof cells[] = [];
    for (let i = 0; i < cells.length; i += 7) {
      chunked.push(cells.slice(i, i + 7));
    }
    return chunked;
  }, [cells]);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.title}>My Attendance Calendar</Text>
          <Text style={styles.subtitle}>
            Tap any marked day to request an attendance correction
          </Text>
        </View>
        <View style={styles.headerActions}>
          <View style={styles.monthPill}>
            <Text style={styles.monthPillText}>{monthLabel}</Text>
            <Calendar size={13} color={BrandColors.primary} />
          </View>
          <TouchableOpacity onPress={onRefresh} style={styles.refreshBtn} activeOpacity={0.8}>
            <RefreshCw size={13} color={BrandColors.white} />
            <Text style={styles.refreshText}>Refresh</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Weekday Header */}
      <View style={styles.weekRow}>
        {WEEKDAYS.map((day) => (
          <Text key={day} style={styles.weekText}>
            {day}
          </Text>
        ))}
      </View>

      {/* 7-Column Calendar Grid */}
      <View style={styles.grid}>
        {rows.map((row, rIdx) => (
          <View key={`row-${rIdx}`} style={styles.gridRow}>
            {row.map((cell) => {
              if (!cell.day) {
                return <View key={cell.key} style={styles.emptyCell} />;
              }

              const statusKey: CalendarDayStatus | null = cell.record
                ? cell.record.status
                : cell.isHoliday
                  ? 'holiday'
                  : null;

              const styleSpec = statusKey ? CELL_STYLES[statusKey] : null;

              return (
                <TouchableOpacity
                  key={cell.key}
                  activeOpacity={cell.record ? 0.75 : 1}
                  disabled={!cell.record}
                  onPress={() => cell.record && onSelectMarkedDay(cell.record)}
                  style={[
                    styles.dayCell,
                    styleSpec
                      ? { backgroundColor: styleSpec.bg, borderColor: styleSpec.border }
                      : null,
                  ]}
                >
                  <Text
                    style={[
                      styles.dayNum,
                      styleSpec ? { color: styleSpec.text } : null,
                    ]}
                  >
                    {cell.day}
                  </Text>
                  <Text
                    style={[
                      styles.dayStatus,
                      styleSpec ? { color: styleSpec.text } : null,
                    ]}
                    numberOfLines={1}
                  >
                    {styleSpec ? styleSpec.shortLabel : '-'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        ))}
      </View>

      {/* Legend */}
      <View style={styles.legend}>
        {(['present', 'absent', 'late', 'excused', 'holiday'] as CalendarDayStatus[]).map(
          (key) => {
            const spec = CELL_STYLES[key];
            return (
              <View key={key} style={styles.legendItem}>
                <View
                  style={[
                    styles.legendDot,
                    { backgroundColor: spec.bg, borderColor: spec.border },
                  ]}
                />
                <Text style={styles.legendText}>{spec.shortLabel}</Text>
              </View>
            );
          }
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.md,
    borderWidth: 1,
    borderColor: BrandColors.divider,
    ...Shadows.card,
  },
  header: {
    gap: 8,
  },
  headerLeft: {
    gap: 2,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: BrandColors.primary,
  },
  subtitle: {
    fontSize: 11.5,
    color: BrandColors.textSecondary,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  monthPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: BrandColors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: BrandColors.white,
  },
  monthPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: BrandColors.primary,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: BrandColors.primary,
    borderRadius: Radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  refreshText: {
    fontSize: 12,
    fontWeight: '700',
    color: BrandColors.white,
  },
  weekRow: {
    flexDirection: 'row',
    gap: 4,
  },
  weekText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 10,
    fontWeight: '700',
    color: BrandColors.textSecondary,
  },
  grid: {
    gap: 4,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 4,
  },
  emptyCell: {
    flex: 1,
    minHeight: 48,
  },
  dayCell: {
    flex: 1,
    minHeight: 48,
    backgroundColor: '#F5F7FA',
    borderRadius: Radius.xs,
    borderWidth: 1,
    borderColor: '#E8EEF5',
    padding: 4,
    justifyContent: 'space-between',
  },
  dayNum: {
    fontSize: 11,
    fontWeight: '700',
    color: BrandColors.primary,
  },
  dayStatus: {
    fontSize: 8.5,
    fontWeight: '700',
    color: BrandColors.textMuted,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingTop: 4,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 11,
    height: 11,
    borderRadius: 3,
    borderWidth: 1,
  },
  legendText: {
    fontSize: 11,
    color: BrandColors.textSecondary,
    fontWeight: '500',
  },
});
