import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { router } from 'expo-router';
import {
  BookOpen,
  Calculator,
  Calendar,
  CalendarDays,
  Clock,
  FlaskConical,
  Globe,
  GraduationCap,
  Laptop,
  List,
  MapPin,
  User,
  X,
} from 'lucide-react-native';
import { AppHeader } from '@/components/ui/AppHeader';
import { ChildSelector } from '@/components/ui/ChildSelector';
import { CustomButton } from '@/components/ui/CustomButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorView } from '@/components/ui/ErrorView';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { DATA_SOURCE } from '@/config/environment';
import { BrandColors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { erpApi, timetableService } from '@/services';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';
import { DayOfWeekCode, ErpTimetableSlot, TimetableSubstitutionItem } from '@/types/common';

const DAYS: Array<{ code: DayOfWeekCode; label: string }> = [
  { code: 'MON', label: 'MON' },
  { code: 'TUE', label: 'TUE' },
  { code: 'WED', label: 'WED' },
  { code: 'THU', label: 'THU' },
  { code: 'FRI', label: 'FRI' },
  { code: 'SAT', label: 'SAT' },
];

function getTodayCode(): DayOfWeekCode {
  const jsDay = new Date().getDay();
  const map: DayOfWeekCode[] = ['MON', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  return map[jsDay] ?? 'MON';
}

function SubjectIcon({ subject, size = 14 }: { subject?: string; size?: number }) {
  const s = (subject ?? '').toLowerCase();
  if (s.includes('math')) return <Calculator size={size} color={BrandColors.primary} />;
  if (s.includes('sci') || s.includes('bio') || s.includes('chem') || s.includes('phys')) {
    return <FlaskConical size={size} color="#15803D" />;
  }
  if (s.includes('comp') || s.includes('it') || s.includes('code')) {
    return <Laptop size={size} color="#6D28D9" />;
  }
  if (s.includes('geo') || s.includes('hist') || s.includes('social') || s.includes('evs')) {
    return <Globe size={size} color="#B45309" />;
  }
  return <BookOpen size={size} color={BrandColors.primaryLight} />;
}

export function TimetableScreen() {
  const { role, user, children, selectedChildId, switchChild } = useAuthStore();
  const unreadNotifications = useAppStore((s) => s.unreadNotifications);

  const [viewMode, setViewMode] = useState<'grid' | 'day' | 'substitutions'>('grid');
  const [selectedDay, setSelectedDay] = useState<DayOfWeekCode>(getTodayCode);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [slots, setSlots] = useState<ErpTimetableSlot[]>([]);
  const [substitutions, setSubstitutions] = useState<TimetableSubstitutionItem[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<ErpTimetableSlot | null>(null);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      if (DATA_SOURCE === 'MOCK') {
        const mockSlots = await timetableService.getByClass('8-A');
        setSlots(
          mockSlots.map((s, idx) => ({
            id: idx + 1,
            class_id: 10,
            section_id: 1,
            day_of_week: (s.day.slice(0, 3).toUpperCase() as DayOfWeekCode) || 'MON',
            period_no: s.period,
            start_time: s.startTime,
            end_time: s.endTime,
            room_no: s.room,
            class_name: 'Grade 8',
            section_name: 'A',
            subject_name: s.subject,
            teacher_name: s.teacherName,
          }))
        );
        setSubstitutions([]);
        setLoading(false);
        setRefreshing(false);
        return;
      }

      const todayStr = new Date().toISOString().split('T')[0];
      const [ttRes, subRes] = await Promise.all([
        erpApi.timetable.getTimetable({
          teacher_user_id: role === 'teacher' && user?.id ? user.id : undefined,
        }),
        erpApi.timetable.getSubstitutions(todayStr).catch(() => []),
      ]);
      setSlots(ttRes);
      setSubstitutions(subRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load timetable');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [role, user?.id]);

  useEffect(() => {
    setLoading(true);
    loadData();
  }, [loadData]);

  // Unique sorted periods for the Weekly Matrix (e.g. P1..P6)
  const periodNumbers = useMemo(() => {
    const set = new Set<number>();
    for (const s of slots) {
      if (s.period_no) set.add(s.period_no);
    }
    if (set.size === 0) return [1, 2, 3, 4, 5];
    return Array.from(set).sort((a, b) => a - b);
  }, [slots]);

  // Lookup map: `${period_no}-${day_of_week}` -> ErpTimetableSlot
  const slotMap = useMemo(() => {
    const map = new Map<string, ErpTimetableSlot>();
    for (const s of slots) {
      map.set(`${s.period_no}-${s.day_of_week}`, s);
    }
    return map;
  }, [slots]);

  const daySlots = useMemo(
    () => slots.filter((s) => s.day_of_week === selectedDay),
    [slots, selectedDay]
  );

  return (
    <View style={styles.root}>
      <AppHeader
        title={role === 'teacher' ? 'My Timetable' : 'Timetable'}
        subtitle="Weekly schedule & substitutions"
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
        {role === 'parent' ? (
          <ChildSelector
            childrenList={children}
            selectedChildId={selectedChildId}
            onSelectChild={switchChild}
          />
        ) : null}

        {/* View Mode Switcher */}
        <View style={styles.tabRow}>
          <TouchableOpacity
            style={[styles.tabPill, viewMode === 'grid' && styles.tabPillActive]}
            onPress={() => setViewMode('grid')}
          >
            <CalendarDays
              size={14}
              color={viewMode === 'grid' ? BrandColors.white : BrandColors.textSecondary}
            />
            <Text style={[styles.tabText, viewMode === 'grid' && styles.tabTextActive]}>
              Weekly Grid
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabPill, viewMode === 'day' && styles.tabPillActive]}
            onPress={() => setViewMode('day')}
          >
            <List
              size={14}
              color={viewMode === 'day' ? BrandColors.white : BrandColors.textSecondary}
            />
            <Text style={[styles.tabText, viewMode === 'day' && styles.tabTextActive]}>
              Day View
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabPill, viewMode === 'substitutions' && styles.tabPillActive]}
            onPress={() => setViewMode('substitutions')}
          >
            <Calendar
              size={14}
              color={viewMode === 'substitutions' ? BrandColors.white : BrandColors.textSecondary}
            />
            <Text style={[styles.tabText, viewMode === 'substitutions' && styles.tabTextActive]}>
              Subst. ({substitutions.length})
            </Text>
          </TouchableOpacity>
        </View>

        {viewMode === 'day' ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.dayRow}
          >
            {DAYS.map((d) => {
              const active = selectedDay === d.code;
              return (
                <TouchableOpacity
                  key={d.code}
                  style={[styles.dayChip, active && styles.dayChipActive]}
                  onPress={() => setSelectedDay(d.code)}
                >
                  <Text style={[styles.dayText, active && styles.dayTextActive]}>{d.label}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        ) : null}

        {loading ? (
          <LoadingSkeleton lines={4} />
        ) : error ? (
          <ErrorView message={error} onRetry={loadData} />
        ) : viewMode === 'grid' ? (
          slots.length === 0 ? (
            <EmptyState
              title="No timetable found"
              description="No weekly periods are scheduled yet."
              icon={<Clock size={28} color={BrandColors.primary} />}
            />
          ) : (
            <View style={styles.matrixCard}>
              <ScrollView horizontal showsHorizontalScrollIndicator={true}>
                <View>
                  {/* Table Header */}
                  <View style={styles.matrixHeaderRow}>
                    <View style={styles.periodCol}>
                      <Text style={styles.matrixHeaderText}>PERIOD</Text>
                    </View>
                    {DAYS.map((d) => (
                      <View key={d.code} style={styles.dayCol}>
                        <Text style={styles.matrixHeaderText}>{d.label}</Text>
                      </View>
                    ))}
                  </View>

                  {/* Table Rows (P1..Pn) */}
                  {periodNumbers.map((pNo) => (
                    <View key={`p-${pNo}`} style={styles.matrixRow}>
                      <View style={styles.periodCol}>
                        <Text style={styles.periodLabel}>P{pNo}</Text>
                      </View>
                      {DAYS.map((d) => {
                        const slot = slotMap.get(`${pNo}-${d.code}`);
                        if (!slot) {
                          return (
                            <View key={`${pNo}-${d.code}`} style={styles.dayCol}>
                              <Text style={styles.emptyDash}>-</Text>
                            </View>
                          );
                        }
                        return (
                          <View key={`${pNo}-${d.code}`} style={styles.dayCol}>
                            <TouchableOpacity
                              activeOpacity={0.8}
                              style={styles.cellBox}
                              onPress={() => setSelectedSlot(slot)}
                            >
                              <View style={styles.cellSubjectRow}>
                                <SubjectIcon subject={slot.subject_name} size={13} />
                                <Text style={styles.cellSubject} numberOfLines={1}>
                                  {slot.subject_name ?? 'Subject'}
                                </Text>
                              </View>
                              <Text style={styles.cellClass} numberOfLines={1}>
                                {slot.class_name ?? 'Class'}
                                {slot.section_name ? ` - ${slot.section_name}` : ''}
                              </Text>
                              {slot.teacher_name ? (
                                <Text style={styles.cellTeacher} numberOfLines={1}>
                                  {slot.teacher_name}
                                </Text>
                              ) : null}
                              <Text style={styles.cellTime} numberOfLines={1}>
                                {slot.start_time}–{slot.end_time}
                              </Text>
                            </TouchableOpacity>
                          </View>
                        );
                      })}
                    </View>
                  ))}
                </View>
              </ScrollView>
            </View>
          )
        ) : viewMode === 'substitutions' ? (
          substitutions.length === 0 ? (
            <EmptyState
              title="No substitutions today"
              description="All regular periods are running as scheduled."
              icon={<Calendar size={28} color={BrandColors.primary} />}
            />
          ) : (
            substitutions.map((sub) => (
              <View key={sub.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={styles.subjectIconRow}>
                    <SubjectIcon subject={sub.subject_name} size={16} />
                    <Text style={styles.subject}>{sub.subject_name ?? 'Substitution'}</Text>
                  </View>
                  <View style={styles.periodBadge}>
                    <Text style={styles.periodBadgeText}>
                      {sub.period_no ? `Period ${sub.period_no}` : sub.substitution_date}
                    </Text>
                  </View>
                </View>
                <Text style={styles.metaText}>
                  {sub.class_name ?? ''}
                  {sub.section_name ? `-${sub.section_name}` : ''}
                  {sub.start_time ? ` • ${sub.start_time} - ${sub.end_time ?? ''}` : ''}
                </Text>
                <Text style={styles.metaText}>
                  Substitute: {sub.substitute_teacher_name ?? 'Assigned Teacher'}
                </Text>
              </View>
            ))
          )
        ) : daySlots.length === 0 ? (
          <EmptyState
            title="No classes scheduled"
            description={`No timetable periods found for ${selectedDay}.`}
            icon={<Clock size={28} color={BrandColors.primary} />}
          />
        ) : (
          daySlots.map((slot) => (
            <TouchableOpacity
              key={slot.id}
              activeOpacity={0.85}
              style={styles.card}
              onPress={() => setSelectedSlot(slot)}
            >
              <View style={styles.cardHeader}>
                <View style={styles.periodBadge}>
                  <Text style={styles.periodBadgeText}>Period {slot.period_no}</Text>
                </View>
                <View style={styles.timeRow}>
                  <Clock size={13} color={BrandColors.textSecondary} />
                  <Text style={styles.timeText}>
                    {slot.start_time} – {slot.end_time}
                  </Text>
                </View>
              </View>

              <View style={styles.subjectIconRow}>
                <SubjectIcon subject={slot.subject_name} size={17} />
                <Text style={styles.subject}>{slot.subject_name ?? 'Subject'}</Text>
              </View>

              <View style={styles.metaRow}>
                <View style={styles.metaItem}>
                  <GraduationCap size={13} color={BrandColors.textSecondary} />
                  <Text style={styles.metaText}>
                    {slot.class_name ?? 'Class'}
                    {slot.section_name ? ` - ${slot.section_name}` : ''}
                  </Text>
                </View>
                {slot.teacher_name ? (
                  <View style={styles.metaItem}>
                    <User size={13} color={BrandColors.textSecondary} />
                    <Text style={styles.metaText}>{slot.teacher_name}</Text>
                  </View>
                ) : null}
                {slot.room_no ? (
                  <View style={styles.metaItem}>
                    <MapPin size={13} color={BrandColors.textSecondary} />
                    <Text style={styles.metaText}>{slot.room_no}</Text>
                  </View>
                ) : null}
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* Period Detail Modal */}
      <Modal
        visible={Boolean(selectedSlot)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedSlot(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.cardHeader}>
              <View style={styles.subjectIconRow}>
                <SubjectIcon subject={selectedSlot?.subject_name} size={20} />
                <Text style={styles.modalTitle}>{selectedSlot?.subject_name ?? 'Period'}</Text>
              </View>
              <TouchableOpacity onPress={() => setSelectedSlot(null)} hitSlop={8}>
                <X size={20} color={BrandColors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.detailList}>
              <View style={styles.detailRow}>
                <Calendar size={15} color={BrandColors.primary} />
                <Text style={styles.detailText}>
                  {selectedSlot?.day_of_week} • Period {selectedSlot?.period_no}
                </Text>
              </View>
              <View style={styles.detailRow}>
                <Clock size={15} color={BrandColors.primary} />
                <Text style={styles.detailText}>
                  {selectedSlot?.start_time} – {selectedSlot?.end_time}
                </Text>
              </View>
              <View style={styles.detailRow}>
                <GraduationCap size={15} color={BrandColors.primary} />
                <Text style={styles.detailText}>
                  {selectedSlot?.class_name ?? 'Class'}
                  {selectedSlot?.section_name ? ` - ${selectedSlot.section_name}` : ''}
                </Text>
              </View>
              {selectedSlot?.teacher_name ? (
                <View style={styles.detailRow}>
                  <User size={15} color={BrandColors.primary} />
                  <Text style={styles.detailText}>{selectedSlot.teacher_name}</Text>
                </View>
              ) : null}
              {selectedSlot?.room_no ? (
                <View style={styles.detailRow}>
                  <MapPin size={15} color={BrandColors.primary} />
                  <Text style={styles.detailText}>{selectedSlot.room_no}</Text>
                </View>
              ) : null}
            </View>

            <CustomButton title="Close" onPress={() => setSelectedSlot(null)} />
          </View>
        </View>
      </Modal>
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
  tabPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: Radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  tabPillActive: { backgroundColor: BrandColors.primary },
  tabText: { fontSize: 12.5, fontWeight: '600', color: BrandColors.textSecondary },
  tabTextActive: { color: BrandColors.white },
  dayRow: { gap: 8, paddingVertical: 2 },
  dayChip: {
    backgroundColor: BrandColors.card,
    borderWidth: 1,
    borderColor: BrandColors.border,
    borderRadius: Radius.full,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  dayChipActive: { backgroundColor: BrandColors.primary, borderColor: BrandColors.primary },
  dayText: { fontSize: 12.5, fontWeight: '600', color: BrandColors.primary },
  dayTextActive: { color: BrandColors.white },
  matrixCard: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: BrandColors.divider,
    ...Shadows.card,
  },
  matrixHeaderRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: BrandColors.divider,
    paddingBottom: 8,
    marginBottom: 4,
  },
  matrixRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F6FA',
    paddingVertical: 6,
  },
  periodCol: {
    width: 56,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  dayCol: {
    width: 132,
    paddingHorizontal: 4,
    justifyContent: 'center',
  },
  matrixHeaderText: {
    fontSize: 11,
    fontWeight: '700',
    color: BrandColors.textSecondary,
    letterSpacing: 0.4,
  },
  periodLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: BrandColors.primary,
  },
  emptyDash: {
    fontSize: 14,
    color: BrandColors.textMuted,
    paddingLeft: 8,
  },
  cellBox: {
    backgroundColor: '#F0F6FF',
    borderWidth: 1,
    borderColor: '#CFE0FA',
    borderRadius: Radius.sm,
    padding: 8,
    gap: 2,
  },
  cellSubjectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cellSubject: {
    fontSize: 12,
    fontWeight: '700',
    color: BrandColors.primary,
    flexShrink: 1,
  },
  cellClass: {
    fontSize: 11,
    color: BrandColors.textSecondary,
  },
  cellTeacher: {
    fontSize: 11,
    fontWeight: '600',
    color: '#1D4ED8',
  },
  cellTime: {
    fontSize: 10,
    color: BrandColors.textMuted,
    marginTop: 1,
  },
  card: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: 6,
    borderWidth: 1,
    borderColor: BrandColors.divider,
    ...Shadows.card,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  periodBadge: {
    backgroundColor: BrandColors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  periodBadgeText: { fontSize: 11, fontWeight: '700', color: BrandColors.primary },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  timeText: { fontSize: 12, fontWeight: '600', color: BrandColors.textSecondary },
  subjectIconRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  subject: { fontSize: 16, fontWeight: '700', color: BrandColors.primary },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 12, color: BrandColors.textSecondary },
  modalOverlay: {
    flex: 1,
    backgroundColor: BrandColors.overlay,
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  modalCard: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  modalTitle: { ...Typography.h3, color: BrandColors.primary },
  detailList: { gap: 10 },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  detailText: { fontSize: 14, color: BrandColors.text, fontWeight: '500' },
});
