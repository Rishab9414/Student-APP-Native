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
import {
  Bell,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileEdit,
  Plus,
  X,
} from 'lucide-react-native';
import { AttendanceCalendarCard } from '@/components/attendance/AttendanceCalendarCard';
import { AppHeader } from '@/components/ui/AppHeader';
import { ChildSelector } from '@/components/ui/ChildSelector';
import { SuccessModal } from '@/components/ui/ConfirmationModal';
import { CustomButton } from '@/components/ui/CustomButton';
import { CustomInput } from '@/components/ui/CustomInput';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorView } from '@/components/ui/ErrorView';
import { FilterBottomSheet } from '@/components/ui/FilterBottomSheet';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { DATA_SOURCE } from '@/config/environment';
import { BrandColors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { navigateToScreenKey } from '@/navigation/ScreenRegistry';
import { attendanceService, erpApi } from '@/services';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';
import {
  AttendanceCorrectionItem,
  ErpAttendanceRecord,
  MarkAttendanceEntry,
} from '@/types/student';

type AttendanceStatusValue = 'present' | 'absent' | 'late' | 'excused';
type StudentTab = 'records' | 'corrections' | 'alerts';
type TeacherTab = 'mark' | 'records' | 'corrections';

interface TeacherClassOption {
  class_id: number;
  section_id: number | null;
  label: string;
}

interface TeacherStudentRaw {
  student_id: number;
  class_id?: number;
  section_id?: number | null;
  name: string;
  roll_no: string;
}

interface TeacherStudentRow {
  student_id: number;
  name: string;
  roll_no: string;
  status: AttendanceStatusValue;
  remarks: string;
}

const STATUS_STYLE: Record<
  AttendanceStatusValue,
  { bg: string; fg: string; label: string }
> = {
  present: { bg: BrandColors.successSoft, fg: BrandColors.success, label: 'Present' },
  absent: { bg: BrandColors.dangerSoft, fg: BrandColors.danger, label: 'Absent' },
  late: { bg: BrandColors.warningSoft, fg: BrandColors.warning, label: 'Late' },
  excused: { bg: BrandColors.primarySoft, fg: BrandColors.primary, label: 'Excused' },
};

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

function formatDateRange(year: number, monthIndex: number) {
  const mm = String(monthIndex + 1).padStart(2, '0');
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  return {
    start_date: `${year}-${mm}-01`,
    end_date: `${year}-${mm}-${String(lastDay).padStart(2, '0')}`,
  };
}

export default function AttendanceScreen() {
  const { role, user, children, selectedChildId, switchChild } = useAuthStore();
  const unreadNotifications = useAppStore((s) => s.unreadNotifications);

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [monthIndex, setMonthIndex] = useState(now.getMonth());
  const [studentTab, setStudentTab] = useState<StudentTab>('records');
  const [teacherTab, setTeacherTab] = useState<TeacherTab>('mark');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [records, setRecords] = useState<ErpAttendanceRecord[]>([]);
  const [holidayDates, setHolidayDates] = useState<string[]>([]);
  const [corrections, setCorrections] = useState<AttendanceCorrectionItem[]>([]);
  const [alerts, setAlerts] = useState<Record<string, unknown>[]>([]);

  // Teacher state
  const [teacherClasses, setTeacherClasses] = useState<TeacherClassOption[]>([]);
  const [selectedClassIdx, setSelectedClassIdx] = useState(0);
  const [showClassDropdown, setShowClassDropdown] = useState(false);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [markDate, setMarkDate] = useState(now.toISOString().split('T')[0]);
  const [allTeacherStudents, setAllTeacherStudents] = useState<TeacherStudentRaw[]>([]);
  const [markRows, setMarkRows] = useState<TeacherStudentRow[]>([]);
  const [submittingMark, setSubmittingMark] = useState(false);

  // Correction modal state
  const [correctionFilter, setCorrectionFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [showCorrectionModal, setShowCorrectionModal] = useState(false);
  const [correctionTarget, setCorrectionTarget] = useState<ErpAttendanceRecord | null>(null);
  const [requestedStatus, setRequestedStatus] = useState<AttendanceStatusValue>('present');
  const [correctionReason, setCorrectionReason] = useState('');
  const [submittingCorrection, setSubmittingCorrection] = useState(false);

  // Teacher decision modal state
  const [decisionTarget, setDecisionTarget] = useState<{
    item: AttendanceCorrectionItem;
    decision: 'approved' | 'rejected';
  } | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [submittingDecision, setSubmittingDecision] = useState(false);

  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const activeStudentId =
    role === 'parent' ? selectedChildId : user?.id ?? undefined;

  const loadData = useCallback(async () => {
    setError(null);
    const { start_date, end_date } = formatDateRange(year, monthIndex);

    try {
      if (DATA_SOURCE === 'MOCK') {
        const sid = activeStudentId ?? 'stu-aarav';
        const mockRecs = await attendanceService.getRecords(sid);
        setRecords(
          mockRecs.map((r, i) => ({
            id: Number(r.id.replace(/\D/g, '')) || i + 1,
            tenant_id: 1,
            student_id: 101,
            class_id: 10,
            section_id: 1,
            subject_id: null,
            attendance_date: r.date,
            status: (r.status === 'holiday' ? 'excused' : r.status) as AttendanceStatusValue,
            remarks: r.remarks ?? '',
            first_name: 'Aarav',
            last_name: 'Sharma',
            admission_no: 'ADM20240012',
            class_name: 'Grade 8',
            section_name: 'A',
            subject_name: r.subject ?? null,
          }))
        );
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (role === 'teacher') {
        const [scopeRes, dashRes, recRes, corrRes] = await Promise.all([
          erpApi.profile.getTeacherScope().catch(() => ({} as Record<string, unknown>)),
          erpApi.teacher.getDashboard().catch(() => ({} as Record<string, unknown>)),
          erpApi.attendance.getRecords({ start_date, end_date }).catch(() => []),
          erpApi.attendance.getCorrections('pending').catch(() => []),
        ]);

        const scopeObj = scopeRes as Record<string, unknown>;
        const dashObj = dashRes as Record<string, unknown>;
        const allocations = Array.isArray(scopeObj.allocations)
          ? (scopeObj.allocations as Record<string, unknown>[])
          : [];
        const rawClassSources =
          allocations.length > 0
            ? allocations
            : Array.isArray(scopeObj.class_sections) && scopeObj.class_sections.length > 0
              ? (scopeObj.class_sections as Record<string, unknown>[])
              : Array.isArray(scopeObj.classes) && scopeObj.classes.length > 0
                ? (scopeObj.classes as Record<string, unknown>[])
                : Array.isArray(dashObj.classes)
                  ? (dashObj.classes as Record<string, unknown>[])
                  : [];

        const classMap = new Map<string, TeacherClassOption>();
        for (const c of rawClassSources) {
          const cid = Number(c.class_id ?? c.id ?? 0);
          if (!cid) continue;
          const sid = c.section_id != null ? Number(c.section_id) : null;
          const key = `${cid}-${sid ?? 0}`;
          if (!classMap.has(key)) {
            const cName = String(
              c.class_name ?? c.name ?? c.title ?? c.class_label ?? `Class ${cid}`
            );
            const sName = c.section_name ?? c.section ?? '';
            const label = String(
              c.label ?? c.class_section_name ?? (sName ? `${cName} - ${sName}` : cName)
            );
            classMap.set(key, { class_id: cid, section_id: sid, label });
          }
        }
        // Remove generic section_id=null entries if a specific section exists for that class_id
        const classesWithSection = new Set<number>();
        for (const opt of classMap.values()) {
          if (opt.section_id != null) classesWithSection.add(opt.class_id);
        }
        const dedupedClasses = Array.from(classMap.values()).filter(
          (opt) => opt.section_id != null || !classesWithSection.has(opt.class_id)
        );
        setTeacherClasses(dedupedClasses);

        const rawStudents = Array.isArray(dashObj.students)
          ? (dashObj.students as Record<string, unknown>[])
          : [];
        setAllTeacherStudents(
          rawStudents.map((s) => ({
            student_id: Number(s.student_id ?? s.id),
            class_id: s.class_id != null ? Number(s.class_id) : undefined,
            section_id: s.section_id != null ? Number(s.section_id) : null,
            name:
              String(s.full_name ?? `${s.first_name ?? ''} ${s.last_name ?? ''}`.trim()) ||
              `Student #${s.id}`,
            roll_no: String(s.roll_no ?? '-'),
          }))
        );

        setRecords(recRes);
        setCorrections(corrRes);
      } else {
        const [recRes, corrRes, alertRes, holRes] = await Promise.all([
          erpApi.attendance.getRecords({
            start_date,
            end_date,
            student_id: role === 'parent' ? activeStudentId ?? undefined : undefined,
          }),
          erpApi.attendance.getCorrections().catch(() => []),
          role === 'parent' && activeStudentId
            ? erpApi.attendance.getParentNotifications(activeStudentId).catch(() => [])
            : Promise.resolve([]),
          erpApi.holidays
            .getCalendar({
              year,
              month: monthIndex + 1,
              student_id: role === 'parent' ? activeStudentId ?? undefined : undefined,
            })
            .catch(() => []),
        ]);
        setRecords(recRes);
        setCorrections(corrRes);
        setAlerts(alertRes);
        setHolidayDates(
          holRes
            .map((h) => String(h.holiday_date ?? h.start_date ?? h.date ?? '').slice(0, 10))
            .filter(Boolean)
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load attendance');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [year, monthIndex, role, activeStudentId]);

  useEffect(() => {
    setLoading(true);
    loadData();
  }, [loadData]);

  // Sync markRows whenever selected class or markDate changes
  useEffect(() => {
    if (role !== 'teacher') return;
    let cancelled = false;
    const cls = teacherClasses[selectedClassIdx];

    const buildRows = async () => {
      let classStudents: TeacherStudentRaw[] = [];
      if (cls && DATA_SOURCE === 'API') {
        const localFiltered = allTeacherStudents.filter(
          (s) =>
            s.class_id === cls.class_id &&
            (cls.section_id == null || s.section_id == null || s.section_id === cls.section_id)
        );
        if (localFiltered.length > 0) {
          classStudents = localFiltered;
        } else {
          setLoadingRoster(true);
          try {
            const fetched = await erpApi.behaviour.getStudents({
              class_id: cls.class_id,
              section_id: cls.section_id ?? undefined,
            });
            classStudents = fetched.map((s) => ({
              student_id: Number(s.student_id ?? s.id),
              class_id: cls.class_id,
              section_id: cls.section_id,
              name:
                String(s.full_name ?? `${s.first_name ?? ''} ${s.last_name ?? ''}`.trim()) ||
                `Student #${s.id}`,
              roll_no: String(s.roll_no ?? '-'),
            }));
          } catch {
            classStudents = [];
          } finally {
            if (!cancelled) setLoadingRoster(false);
          }
        }
      } else {
        classStudents = allTeacherStudents;
      }

      if (cancelled) return;

      const existingMap = new Map<number, ErpAttendanceRecord>();
      for (const r of records) {
        if (
          r.attendance_date === markDate &&
          (!cls || r.class_id === cls.class_id)
        ) {
          existingMap.set(r.student_id, r);
        }
      }

      setMarkRows(
        classStudents.map((s) => {
          const prev = existingMap.get(s.student_id);
          return {
            student_id: s.student_id,
            name: s.name,
            roll_no: s.roll_no,
            status: prev?.status ?? 'present',
            remarks: prev?.remarks ?? '',
          };
        })
      );
    };

    buildRows();
    return () => {
      cancelled = true;
    };
  }, [role, teacherClasses, selectedClassIdx, allTeacherStudents, records, markDate]);

  const shiftMarkDate = (deltaDays: number) => {
    const d = new Date(`${markDate}T00:00:00`);
    d.setDate(d.getDate() + deltaDays);
    setMarkDate(d.toISOString().split('T')[0]);
  };

  const stats = useMemo(() => {
    const counts = { present: 0, absent: 0, late: 0, excused: 0 };
    for (const r of records) {
      if (r.status in counts) counts[r.status] += 1;
    }
    const total = records.length;
    const pct = total > 0 ? Math.round(((counts.present + counts.late) / total) * 100) : 0;
    return { ...counts, total, pct };
  }, [records]);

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

  const handleSaveTeacherAttendance = async () => {
    const cls = teacherClasses[selectedClassIdx];
    if (!cls || markRows.length === 0) return;

    setSubmittingMark(true);
    try {
      const entries: MarkAttendanceEntry[] = markRows.map((r) => ({
        student_id: r.student_id,
        status: r.status,
        remarks: r.remarks,
      }));
      const res = await erpApi.attendance.upsertAttendance({
        attendance_date: markDate,
        class_id: cls.class_id,
        section_id: cls.section_id,
        subject_id: null,
        academic_year_id: 1,
        entries,
      });
      setSuccessMsg(
        `Saved attendance for ${res.marked_count} students. Parent notifications sent: ${res.notifications_sent}.`
      );
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save attendance');
    } finally {
      setSubmittingMark(false);
    }
  };

  const filteredCorrections = useMemo(() => {
    if (correctionFilter === 'all') return corrections;
    return corrections.filter((c) => c.status === correctionFilter);
  }, [corrections, correctionFilter]);

  const openCorrectionModal = (record?: ErpAttendanceRecord) => {
    const target = record ?? records[0] ?? null;
    setCorrectionTarget(target);
    setRequestedStatus('present');
    setCorrectionReason('');
    setShowCorrectionModal(true);
  };

  const handleCreateCorrection = async () => {
    if (!correctionTarget || !correctionReason.trim()) return;
    setSubmittingCorrection(true);
    try {
      await erpApi.attendance.createCorrection({
        attendance_id: correctionTarget.id,
        requested_status: requestedStatus,
        reason: correctionReason.trim(),
      });
      setShowCorrectionModal(false);
      setCorrectionTarget(null);
      setCorrectionReason('');
      setSuccessMsg('Attendance correction request submitted.');
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit correction');
    } finally {
      setSubmittingCorrection(false);
    }
  };

  const handleConfirmDecision = async () => {
    if (!decisionTarget) return;
    setSubmittingDecision(true);
    try {
      await erpApi.attendance.decideCorrection(decisionTarget.item.id, {
        decision: decisionTarget.decision,
        review_notes:
          reviewNotes.trim() ||
          (decisionTarget.decision === 'approved'
            ? 'Verified with class teacher'
            : 'Correction request rejected'),
      });
      setDecisionTarget(null);
      setReviewNotes('');
      setSuccessMsg(`Correction request ${decisionTarget.decision}.`);
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update correction');
    } finally {
      setSubmittingDecision(false);
    }
  };

  return (
    <View style={styles.root}>
      <AppHeader
        title={role === 'teacher' ? 'Class Attendance' : 'Attendance'}
        subtitle={
          role === 'teacher'
            ? 'Mark & manage attendance'
            : `${MONTH_NAMES[monthIndex]} ${year}`
        }
        unreadCount={unreadNotifications}
        onNotificationPress={() => navigateToScreenKey('notifications')}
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

        {/* Month Selector */}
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

        {/* Role Tabs */}
        {role === 'teacher' ? (
          <View style={styles.tabRow}>
            {(['mark', 'records', 'corrections'] as TeacherTab[]).map((t) => (
              <TouchableOpacity
                key={t}
                style={[styles.tabPill, teacherTab === t && styles.tabPillActive]}
                onPress={() => setTeacherTab(t)}
              >
                <Text style={[styles.tabText, teacherTab === t && styles.tabTextActive]}>
                  {t === 'mark' ? 'Mark' : t === 'records' ? 'Records' : 'Corrections'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <View style={styles.tabRow}>
            {(
              [
                'records',
                'corrections',
                ...(role === 'parent' ? (['alerts'] as StudentTab[]) : []),
              ] as StudentTab[]
            ).map((t) => (
              <TouchableOpacity
                key={t}
                style={[styles.tabPill, studentTab === t && styles.tabPillActive]}
                onPress={() => setStudentTab(t)}
              >
                <Text style={[styles.tabText, studentTab === t && styles.tabTextActive]}>
                  {t === 'records' ? 'Records' : t === 'corrections' ? 'Corrections' : 'Alerts'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {loading ? (
          <LoadingSkeleton lines={4} />
        ) : error ? (
          <ErrorView message={error} onRetry={loadData} />
        ) : role === 'teacher' && teacherTab === 'mark' ? (
          <View style={styles.section}>
            {/* Mark Date Switcher + Mark All Present */}
            <View style={styles.markControlsRow}>
              <View style={styles.markDateWrap}>
                <TouchableOpacity onPress={() => shiftMarkDate(-1)} style={styles.smallDateBtn}>
                  <ChevronLeft size={16} color={BrandColors.primary} />
                </TouchableOpacity>
                <Text style={styles.markDateText}>{markDate}</Text>
                <TouchableOpacity onPress={() => shiftMarkDate(1)} style={styles.smallDateBtn}>
                  <ChevronRight size={16} color={BrandColors.primary} />
                </TouchableOpacity>
              </View>
              {markRows.length > 0 ? (
                <TouchableOpacity
                  style={styles.allPresentBtn}
                  onPress={() =>
                    setMarkRows((prev) => prev.map((r) => ({ ...r, status: 'present' })))
                  }
                >
                  <Check size={14} color={BrandColors.success} />
                  <Text style={styles.allPresentText}>All Present</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {teacherClasses.length > 0 ? (
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.dropdownBtn}
                onPress={() => setShowClassDropdown(true)}
              >
                <View>
                  <Text style={styles.dropdownLabel}>Selected Class / Grade</Text>
                  <Text style={styles.dropdownValue}>
                    {teacherClasses[selectedClassIdx]?.label ?? 'Select Class'}
                  </Text>
                </View>
                <ChevronDown size={20} color={BrandColors.primary} />
              </TouchableOpacity>
            ) : null}

            {loadingRoster ? (
              <LoadingSkeleton lines={3} />
            ) : markRows.length === 0 ? (
              <EmptyState
                title="No students loaded"
                description="Assigned class students will appear here once loaded from your teacher scope."
              />
            ) : (
              <>
                {markRows.map((row) => (
                  <View key={row.student_id} style={styles.card}>
                    <View style={styles.rowHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowTitle}>{row.name}</Text>
                        <Text style={styles.rowSub}>Roll No. {row.roll_no}</Text>
                      </View>
                    </View>
                    <View style={styles.statusBtnRow}>
                      {(['present', 'absent', 'late', 'excused'] as AttendanceStatusValue[]).map(
                        (st) => {
                          const active = row.status === st;
                          const palette = STATUS_STYLE[st];
                          return (
                            <TouchableOpacity
                              key={st}
                              style={[
                                styles.statusChip,
                                active && { backgroundColor: palette.bg, borderColor: palette.fg },
                              ]}
                              onPress={() =>
                                setMarkRows((prev) =>
                                  prev.map((item) =>
                                    item.student_id === row.student_id
                                      ? { ...item, status: st }
                                      : item
                                  )
                                )
                              }
                            >
                              <Text
                                style={[
                                  styles.statusChipText,
                                  active && { color: palette.fg, fontWeight: '700' },
                                ]}
                              >
                                {palette.label}
                              </Text>
                            </TouchableOpacity>
                          );
                        }
                      )}
                    </View>
                  </View>
                ))}
                <CustomButton
                  title={`Save Attendance (${markDate})`}
                  onPress={handleSaveTeacherAttendance}
                  loading={submittingMark}
                />
              </>
            )}
          </View>
        ) : (role === 'teacher' ? teacherTab === 'corrections' : studentTab === 'corrections') ? (
          <View style={styles.section}>
            <View style={styles.correctionTopRow}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                {(['all', 'pending', 'approved', 'rejected'] as const).map((st) => {
                  const active = correctionFilter === st;
                  return (
                    <TouchableOpacity
                      key={st}
                      style={[styles.classChip, active && styles.classChipActive]}
                      onPress={() => setCorrectionFilter(st)}
                    >
                      <Text style={[styles.classChipText, active && styles.classChipTextActive]}>
                        {st.charAt(0).toUpperCase() + st.slice(1)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {role !== 'teacher' ? (
                <TouchableOpacity
                  style={styles.addCorrectionBtn}
                  activeOpacity={0.85}
                  onPress={() => openCorrectionModal()}
                >
                  <Plus size={15} color={BrandColors.white} />
                  <Text style={styles.addCorrectionText}>Request</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {filteredCorrections.length === 0 ? (
              <EmptyState
                title="No correction requests"
                description={
                  role === 'teacher'
                    ? 'No attendance correction requests match this filter.'
                    : 'Tap "+ Request" above or tap any marked day on the calendar to request a correction.'
                }
                actionLabel={role !== 'teacher' ? 'Request Correction' : undefined}
                onAction={role !== 'teacher' ? () => openCorrectionModal() : undefined}
              />
            ) : (
              filteredCorrections.map((c) => {
                const displayName =
                  c.student_name ??
                  ([c.first_name, c.last_name].filter(Boolean).join(' ') ||
                    `Attendance #${c.attendance_id}`);
                const badgeBg =
                  c.status === 'approved'
                    ? BrandColors.successSoft
                    : c.status === 'rejected'
                      ? BrandColors.dangerSoft
                      : BrandColors.warningSoft;
                const badgeFg =
                  c.status === 'approved'
                    ? BrandColors.success
                    : c.status === 'rejected'
                      ? BrandColors.danger
                      : BrandColors.warning;

                return (
                  <View key={c.id} style={styles.card}>
                    <View style={styles.rowHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowTitle}>{displayName}</Text>
                        <Text style={styles.rowSub}>
                          {c.attendance_date ? `${c.attendance_date} • ` : ''}
                          {c.current_status ? `${c.current_status} → ` : 'Requested: '}
                          {c.requested_status.toUpperCase()}
                        </Text>
                      </View>
                      <View style={[styles.badgePill, { backgroundColor: badgeBg }]}>
                        <Text style={[styles.badgeText, { color: badgeFg }]}>
                          {c.status.toUpperCase()}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.reasonText}>{c.reason}</Text>

                    {c.review_notes ? (
                      <Text style={styles.rowSub}>Review: {c.review_notes}</Text>
                    ) : null}

                    {role === 'teacher' && c.status === 'pending' ? (
                      <View style={styles.decisionRow}>
                        <TouchableOpacity
                          style={[styles.decisionBtn, { backgroundColor: BrandColors.successSoft }]}
                          onPress={() => {
                            setReviewNotes('');
                            setDecisionTarget({ item: c, decision: 'approved' });
                          }}
                        >
                          <Check size={16} color={BrandColors.success} />
                          <Text style={[styles.decisionText, { color: BrandColors.success }]}>
                            Approve
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.decisionBtn, { backgroundColor: BrandColors.dangerSoft }]}
                          onPress={() => {
                            setReviewNotes('');
                            setDecisionTarget({ item: c, decision: 'rejected' });
                          }}
                        >
                          <X size={16} color={BrandColors.danger} />
                          <Text style={[styles.decisionText, { color: BrandColors.danger }]}>
                            Reject
                          </Text>
                        </TouchableOpacity>
                      </View>
                    ) : null}
                  </View>
                );
              })
            )}
          </View>
        ) : studentTab === 'alerts' && role === 'parent' ? (
          <View style={styles.section}>
            {alerts.length === 0 ? (
              <EmptyState
                title="No attendance alerts"
                description="Absent or late alerts for your child will appear here."
                icon={<Bell size={28} color={BrandColors.primary} />}
              />
            ) : (
              alerts.map((a, idx) => (
                <View key={String(a.id ?? idx)} style={styles.card}>
                  <Text style={styles.rowTitle}>{String(a.title ?? 'Attendance Alert')}</Text>
                  <Text style={styles.rowSub}>{String(a.message ?? '')}</Text>
                </View>
              ))
            )}
          </View>
        ) : (
          <View style={styles.section}>
            {/* Summary Strip */}
            <View style={styles.kpiRow}>
              <View style={[styles.kpiBox, { backgroundColor: BrandColors.successSoft }]}>
                <Text style={[styles.kpiNum, { color: BrandColors.success }]}>{stats.present}</Text>
                <Text style={styles.kpiLbl}>Present</Text>
              </View>
              <View style={[styles.kpiBox, { backgroundColor: BrandColors.dangerSoft }]}>
                <Text style={[styles.kpiNum, { color: BrandColors.danger }]}>{stats.absent}</Text>
                <Text style={styles.kpiLbl}>Absent</Text>
              </View>
              <View style={[styles.kpiBox, { backgroundColor: BrandColors.warningSoft }]}>
                <Text style={[styles.kpiNum, { color: BrandColors.warning }]}>{stats.late}</Text>
                <Text style={styles.kpiLbl}>Late</Text>
              </View>
              <View style={[styles.kpiBox, { backgroundColor: BrandColors.primarySoft }]}>
                <Text style={[styles.kpiNum, { color: BrandColors.primary }]}>{stats.pct}%</Text>
                <Text style={styles.kpiLbl}>Overall</Text>
              </View>
            </View>

            {/* Monthly Attendance Calendar */}
            <AttendanceCalendarCard
              year={year}
              monthIndex={monthIndex}
              monthLabel={`${MONTH_NAMES[monthIndex]} ${year}`}
              records={records}
              holidayDates={holidayDates}
              onRefresh={() => {
                setRefreshing(true);
                loadData();
              }}
              onSelectMarkedDay={(rec) => openCorrectionModal(rec)}
            />

            {records.length === 0 ? (
              <EmptyState
                title="No attendance records"
                description={`No records found for ${MONTH_NAMES[monthIndex]} ${year}.`}
              />
            ) : (
              records.map((rec) => {
                const st = STATUS_STYLE[rec.status] ?? STATUS_STYLE.present;
                return (
                  <View key={rec.id} style={styles.card}>
                    <View style={styles.rowHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowTitle}>{rec.attendance_date}</Text>
                        <Text style={styles.rowSub}>
                          {rec.class_name}
                          {rec.section_name ? `-${rec.section_name}` : ''}
                          {rec.subject_name ? ` • ${rec.subject_name}` : ''}
                        </Text>
                        {rec.remarks ? (
                          <Text style={styles.reasonText}>Note: {rec.remarks}</Text>
                        ) : null}
                      </View>
                      <View style={[styles.badgePill, { backgroundColor: st.bg }]}>
                        <Text style={[styles.badgeText, { color: st.fg }]}>{st.label}</Text>
                      </View>
                    </View>

                    {role !== 'teacher' ? (
                      <TouchableOpacity
                        style={styles.correctionLink}
                        onPress={() => openCorrectionModal(rec)}
                      >
                        <FileEdit size={14} color={BrandColors.primary} />
                        <Text style={styles.correctionLinkText}>Request Correction</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                );
              })
            )}
          </View>
        )}
      </ScrollView>

      {/* Request Correction Modal */}
      <Modal
        visible={showCorrectionModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCorrectionModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.rowHeader}>
              <Text style={styles.modalTitle}>Request Attendance Correction</Text>
              <TouchableOpacity onPress={() => setShowCorrectionModal(false)} hitSlop={8}>
                <X size={20} color={BrandColors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalLabel}>1. Select Attendance Date</Text>
            {records.length === 0 ? (
              <Text style={styles.rowSub}>
                No marked attendance records found for {MONTH_NAMES[monthIndex]} {year}.
              </Text>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                {records.map((rec) => {
                  const active = correctionTarget?.id === rec.id;
                  return (
                    <TouchableOpacity
                      key={rec.id}
                      style={[styles.recordPickChip, active && styles.recordPickChipActive]}
                      onPress={() => setCorrectionTarget(rec)}
                    >
                      <Text
                        style={[
                          styles.recordPickDate,
                          active && { color: BrandColors.white },
                        ]}
                      >
                        {rec.attendance_date}
                      </Text>
                      <Text
                        style={[
                          styles.recordPickStatus,
                          active && { color: '#DCE8F7' },
                        ]}
                      >
                        {rec.status}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            <Text style={styles.modalLabel}>2. Requested Status</Text>
            <View style={styles.statusBtnRow}>
              {(['present', 'absent', 'late', 'excused'] as AttendanceStatusValue[]).map((st) => {
                const active = requestedStatus === st;
                return (
                  <TouchableOpacity
                    key={st}
                    style={[
                      styles.statusChip,
                      active && {
                        backgroundColor: BrandColors.primarySoft,
                        borderColor: BrandColors.primary,
                      },
                    ]}
                    onPress={() => setRequestedStatus(st)}
                  >
                    <Text
                      style={[
                        styles.statusChipText,
                        active && { color: BrandColors.primary, fontWeight: '700' },
                      ]}
                    >
                      {STATUS_STYLE[st].label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <CustomInput
              label="3. Reason (1–500 characters)"
              placeholder="e.g. Student was present in library / bus arrived late"
              maxLength={500}
              multiline
              value={correctionReason}
              onChangeText={setCorrectionReason}
            />

            <View style={styles.modalActions}>
              <CustomButton
                title="Cancel"
                variant="outline"
                onPress={() => setShowCorrectionModal(false)}
                style={{ flex: 1 }}
              />
              <CustomButton
                title="Submit"
                onPress={handleCreateCorrection}
                loading={submittingCorrection}
                disabled={!correctionTarget || !correctionReason.trim()}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Teacher Decision Modal */}
      <Modal
        visible={Boolean(decisionTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setDecisionTarget(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {decisionTarget?.decision === 'approved' ? 'Approve Correction' : 'Reject Correction'}
            </Text>
            <Text style={styles.rowSub}>
              Requested status: {decisionTarget?.item.requested_status.toUpperCase()}
            </Text>
            <CustomInput
              label="Review Notes"
              placeholder="e.g. Verified with class teacher"
              value={reviewNotes}
              onChangeText={setReviewNotes}
            />
            <View style={styles.modalActions}>
              <CustomButton
                title="Cancel"
                variant="outline"
                onPress={() => setDecisionTarget(null)}
                style={{ flex: 1 }}
              />
              <CustomButton
                title={decisionTarget?.decision === 'approved' ? 'Approve' : 'Reject'}
                variant={decisionTarget?.decision === 'rejected' ? 'danger' : 'primary'}
                onPress={handleConfirmDecision}
                loading={submittingDecision}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      <FilterBottomSheet
        visible={showClassDropdown}
        title="Select Class / Grade"
        options={teacherClasses.map((c, idx) => ({
          label: c.label,
          value: String(idx),
        }))}
        selectedValue={String(selectedClassIdx)}
        onSelect={(val) => setSelectedClassIdx(Number(val))}
        onClose={() => setShowClassDropdown(false)}
      />

      <SuccessModal
        visible={Boolean(successMsg)}
        title="Success"
        message={successMsg ?? ''}
        onClose={() => setSuccessMsg(null)}
      />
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
  section: { gap: Spacing.sm },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiBox: {
    flex: 1,
    borderRadius: Radius.md,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 2,
  },
  kpiNum: { fontSize: 18, fontWeight: '800' },
  kpiLbl: { fontSize: 11, fontWeight: '600', color: BrandColors.textSecondary },
  card: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
    ...Shadows.card,
  },
  rowHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rowTitle: { fontSize: 14, fontWeight: '700', color: BrandColors.primary },
  rowSub: { fontSize: 12, color: BrandColors.textSecondary },
  reasonText: { fontSize: 12, color: BrandColors.text, marginTop: 2 },
  badgePill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.full },
  badgeText: { fontSize: 11, fontWeight: '700' },
  correctionLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    paddingTop: 2,
  },
  correctionLinkText: { fontSize: 12, fontWeight: '600', color: BrandColors.primary },
  chipRow: { gap: 8, paddingBottom: 4 },
  classChip: {
    backgroundColor: BrandColors.card,
    borderWidth: 1,
    borderColor: BrandColors.border,
    borderRadius: Radius.full,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  classChipActive: { backgroundColor: BrandColors.primary, borderColor: BrandColors.primary },
  classChipText: { fontSize: 13, fontWeight: '600', color: BrandColors.primary },
  classChipTextActive: { color: BrandColors.white },
  statusBtnRow: { flexDirection: 'row', gap: 6 },
  statusChip: {
    flex: 1,
    borderWidth: 1,
    borderColor: BrandColors.border,
    borderRadius: Radius.sm,
    paddingVertical: 7,
    alignItems: 'center',
  },
  statusChipText: { fontSize: 11.5, fontWeight: '600', color: BrandColors.textSecondary },
  decisionRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  decisionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: Radius.sm,
  },
  decisionText: { fontSize: 13, fontWeight: '700' },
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
  modalLabel: { ...Typography.label, color: BrandColors.primary },
  modalActions: { flexDirection: 'row', gap: Spacing.md },
  correctionTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  addCorrectionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: BrandColors.primary,
    borderRadius: Radius.full,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  addCorrectionText: {
    fontSize: 12,
    fontWeight: '700',
    color: BrandColors.white,
  },
  markControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  markDateWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: BrandColors.card,
    borderRadius: Radius.md,
    padding: 4,
    gap: 8,
    ...Shadows.card,
  },
  smallDateBtn: {
    width: 30,
    height: 30,
    borderRadius: Radius.xs,
    backgroundColor: BrandColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markDateText: {
    fontSize: 13,
    fontWeight: '700',
    color: BrandColors.primary,
  },
  allPresentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: BrandColors.successSoft,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.md,
  },
  allPresentText: {
    fontSize: 12,
    fontWeight: '700',
    color: BrandColors.success,
  },
  dropdownBtn: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: BrandColors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...Shadows.card,
  },
  dropdownLabel: {
    fontSize: 11,
    color: BrandColors.textSecondary,
    fontWeight: '600',
  },
  dropdownValue: {
    fontSize: 15,
    fontWeight: '700',
    color: BrandColors.primary,
    marginTop: 2,
  },
  recordPickChip: {
    backgroundColor: BrandColors.primarySoft,
    borderRadius: Radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: BrandColors.border,
    gap: 2,
  },
  recordPickChipActive: {
    backgroundColor: BrandColors.primary,
    borderColor: BrandColors.primary,
  },
  recordPickDate: {
    fontSize: 12,
    fontWeight: '700',
    color: BrandColors.primary,
  },
  recordPickStatus: {
    fontSize: 10.5,
    color: BrandColors.textSecondary,
    textTransform: 'capitalize',
  },
});
