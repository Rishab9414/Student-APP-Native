import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Calendar, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react-native';
import { AppHeader } from '@/components/ui/AppHeader';
import { ChildSelector } from '@/components/ui/ChildSelector';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorView } from '@/components/ui/ErrorView';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { SearchBar } from '@/components/ui/SearchBar';
import { DATA_SOURCE } from '@/config/environment';
import { BrandColors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { erpApi } from '@/services';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';
import { ErpHolidayItem } from '@/types/common';

const WEEKDAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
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

function getHolidayDate(item: ErpHolidayItem): string {
  return String(item.holiday_date ?? item.start_date ?? item.date ?? '').slice(0, 10);
}

function getHolidayTitle(item: ErpHolidayItem): string {
  return item.title ?? item.holiday_name ?? item.name ?? 'School Holiday';
}

export function HolidaysScreen() {
  const { role, children, selectedChildId, switchChild } = useAuthStore();
  const unreadNotifications = useAppStore((s) => s.unreadNotifications);

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [monthIndex, setMonthIndex] = useState(now.getMonth());
  const [tab, setTab] = useState<'calendar' | 'year'>('calendar');
  const [search, setSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [monthHolidays, setMonthHolidays] = useState<ErpHolidayItem[]>([]);
  const [yearHolidays, setYearHolidays] = useState<ErpHolidayItem[]>([]);

  const studentIdParam = role === 'parent' ? selectedChildId ?? undefined : undefined;
  const audienceParam = role === 'teacher' ? 'teacher' : undefined;

  const loadHolidays = useCallback(async () => {
    setError(null);
    if (DATA_SOURCE === 'MOCK') {
      setMonthHolidays([]);
      setYearHolidays([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      const [calRes, listRes] = await Promise.all([
        erpApi.holidays.getCalendar({
          year,
          month: monthIndex + 1,
          student_id: studentIdParam,
          audience: audienceParam,
        }),
        erpApi.holidays
          .list({
            year,
            student_id: studentIdParam,
            audience: audienceParam,
            active_only: true,
          })
          .catch(() => []),
      ]);
      setMonthHolidays(calRes);
      setYearHolidays(listRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load holidays');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [year, monthIndex, studentIdParam, audienceParam]);

  useEffect(() => {
    setLoading(true);
    loadHolidays();
  }, [loadHolidays]);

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

  const holidayDateMap = useMemo(() => {
    const map = new Map<string, ErpHolidayItem>();
    for (const h of monthHolidays) {
      const d = getHolidayDate(h);
      if (d) map.set(d, h);
    }
    return map;
  }, [monthHolidays]);

  const calendarRows = useMemo(() => {
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const firstJsDay = new Date(year, monthIndex, 1).getDay();
    const leadingEmpty = (firstJsDay + 6) % 7;

    const cells: Array<{ key: string; day: number | null; holiday?: ErpHolidayItem }> = [];
    for (let i = 0; i < leadingEmpty; i++) {
      cells.push({ key: `e-${i}`, day: null });
    }
    const mm = String(monthIndex + 1).padStart(2, '0');
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${mm}-${String(d).padStart(2, '0')}`;
      cells.push({ key: dateStr, day: d, holiday: holidayDateMap.get(dateStr) });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ key: `t-${cells.length}`, day: null });
    }

    const rows: typeof cells[] = [];
    for (let i = 0; i < cells.length; i += 7) {
      rows.push(cells.slice(i, i + 7));
    }
    return rows;
  }, [year, monthIndex, holidayDateMap]);

  const filteredYearHolidays = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return yearHolidays;
    return yearHolidays.filter(
      (h) =>
        getHolidayTitle(h).toLowerCase().includes(q) ||
        getHolidayDate(h).includes(q) ||
        (h.holiday_type ?? h.category ?? '').toLowerCase().includes(q)
    );
  }, [yearHolidays, search]);

  const activeList = tab === 'calendar' ? monthHolidays : filteredYearHolidays;

  return (
    <View style={styles.root}>
      <AppHeader
        title="Holidays"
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
              loadHolidays();
            }}
          />
        }
      >
        {role === 'parent' ? (
          <ChildSelector
            childrenList={children}
            selectedChildId={selectedChildId}
            onSelectChild={switchChild}
          />
        ) : null}

        <View style={styles.tabRow}>
          <TouchableOpacity
            style={[styles.tabPill, tab === 'calendar' && styles.tabPillActive]}
            onPress={() => setTab('calendar')}
          >
            <Text style={[styles.tabText, tab === 'calendar' && styles.tabTextActive]}>
              Month Calendar
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabPill, tab === 'year' && styles.tabPillActive]}
            onPress={() => setTab('year')}
          >
            <Text style={[styles.tabText, tab === 'year' && styles.tabTextActive]}>
              Full Year ({year})
            </Text>
          </TouchableOpacity>
        </View>

        {tab === 'calendar' ? (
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
        ) : (
          <SearchBar
            value={search}
            onChangeText={setSearch}
            placeholder="Search holidays by name or date..."
          />
        )}

        {loading ? (
          <LoadingSkeleton lines={4} />
        ) : error ? (
          <ErrorView message={error} onRetry={loadHolidays} />
        ) : (
          <>
            {tab === 'calendar' ? (
              <View style={styles.calCard}>
                <View style={styles.weekRow}>
                  {WEEKDAYS.map((w) => (
                    <Text key={w} style={styles.weekText}>
                      {w}
                    </Text>
                  ))}
                </View>
                <View style={styles.grid}>
                  {calendarRows.map((row, rIdx) => (
                    <View key={`r-${rIdx}`} style={styles.gridRow}>
                      {row.map((cell) => {
                        if (!cell.day) return <View key={cell.key} style={styles.emptyCell} />;
                        const isHol = Boolean(cell.holiday);
                        return (
                          <View
                            key={cell.key}
                            style={[styles.dayCell, isHol && styles.holidayCell]}
                          >
                            <Text style={[styles.dayNum, isHol && styles.holidayNum]}>
                              {cell.day}
                            </Text>
                            <Text
                              style={[styles.dayStatus, isHol && styles.holidayStatus]}
                              numberOfLines={1}
                            >
                              {isHol ? 'Holiday' : '-'}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {activeList.length === 0 ? (
              <EmptyState
                title="No holidays"
                description={
                  tab === 'calendar'
                    ? `No holidays scheduled in ${MONTH_NAMES[monthIndex]} ${year}.`
                    : `No holidays found for ${year}.`
                }
                icon={<Sparkles size={28} color={BrandColors.primary} />}
              />
            ) : (
              activeList.map((item) => (
                <View key={item.id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={styles.holidayIcon}>
                      <Sparkles size={16} color="#7E22CE" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle}>{getHolidayTitle(item)}</Text>
                      <Text style={styles.cardDate}>
                        {getHolidayDate(item)}
                        {item.end_date && item.end_date !== getHolidayDate(item)
                          ? ` → ${item.end_date.slice(0, 10)}`
                          : ''}
                      </Text>
                    </View>
                    {item.holiday_type || item.category ? (
                      <View style={styles.typeBadge}>
                        <Text style={styles.typeText}>
                          {item.holiday_type ?? item.category}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  {item.description ? (
                    <Text style={styles.descText}>{item.description}</Text>
                  ) : null}
                </View>
              ))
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
  tabRow: {
    flexDirection: 'row',
    backgroundColor: BrandColors.card,
    borderRadius: Radius.md,
    padding: 4,
    gap: 4,
    ...Shadows.card,
  },
  tabPill: { flex: 1, paddingVertical: 9, borderRadius: Radius.sm, alignItems: 'center' },
  tabPillActive: { backgroundColor: BrandColors.primary },
  tabText: { fontSize: 13, fontWeight: '600', color: BrandColors.textSecondary },
  tabTextActive: { color: BrandColors.white },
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
  calCard: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: 8,
    borderWidth: 1,
    borderColor: BrandColors.divider,
    ...Shadows.card,
  },
  weekRow: { flexDirection: 'row', gap: 4 },
  weekText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 10,
    fontWeight: '700',
    color: BrandColors.textSecondary,
  },
  grid: { gap: 4 },
  gridRow: { flexDirection: 'row', gap: 4 },
  emptyCell: { flex: 1, minHeight: 44 },
  dayCell: {
    flex: 1,
    minHeight: 44,
    backgroundColor: '#F5F7FA',
    borderRadius: Radius.xs,
    borderWidth: 1,
    borderColor: '#E8EEF5',
    padding: 4,
    justifyContent: 'space-between',
  },
  holidayCell: {
    backgroundColor: '#F3E8FF',
    borderColor: '#D8B4FE',
  },
  dayNum: { fontSize: 11, fontWeight: '700', color: BrandColors.primary },
  holidayNum: { color: '#7E22CE' },
  dayStatus: { fontSize: 8.5, fontWeight: '700', color: BrandColors.textMuted },
  holidayStatus: { color: '#7E22CE' },
  card: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: 6,
    borderWidth: 1,
    borderColor: BrandColors.divider,
    ...Shadows.card,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  holidayIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F3E8FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { fontSize: 14.5, fontWeight: '700', color: BrandColors.primary },
  cardDate: { fontSize: 12, color: BrandColors.textSecondary },
  typeBadge: {
    backgroundColor: '#F3E8FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  typeText: { fontSize: 10.5, fontWeight: '700', color: '#7E22CE' },
  descText: { fontSize: 12.5, color: BrandColors.textSecondary, lineHeight: 18 },
});
