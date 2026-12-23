import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { router } from 'expo-router';
import {
  Award,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Save,
  Ticket,
} from 'lucide-react-native';
import { AppHeader } from '@/components/ui/AppHeader';
import { ChildSelector } from '@/components/ui/ChildSelector';
import { SuccessModal } from '@/components/ui/ConfirmationModal';
import { CustomButton } from '@/components/ui/CustomButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorView } from '@/components/ui/ErrorView';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { DATA_SOURCE } from '@/config/environment';
import { BrandColors, Radius, Shadows, Spacing } from '@/constants/theme';
import { erpApi, examinationService } from '@/services';
import { BulkMarkRowPayload, EntryStatus } from '@/services/api/examApiService';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';

interface ExamsScreenProps {
  initialTab?: 'report_cards' | 'hall_tickets' | 'marks' | 'publish';
}

interface EditableMarkRow {
  student_id: number;
  student_name: string;
  roll_no: string;
  entry_status: EntryStatus;
  marks_obtained: string;
  teacher_remark: string;
}

export function ExamsScreen({ initialTab }: ExamsScreenProps) {
  const { role, user, children, selectedChildId, switchChild } = useAuthStore();
  const unreadNotifications = useAppStore((s) => s.unreadNotifications);

  const isTeacher = role === 'teacher';
  const [studentTab, setStudentTab] = useState<'report_cards' | 'hall_tickets'>(
    initialTab === 'hall_tickets' ? 'hall_tickets' : 'report_cards'
  );
  const [teacherTab, setTeacherTab] = useState<'marks' | 'publish'>(
    initialTab === 'publish' ? 'publish' : 'marks'
  );

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Student / Parent state
  const [reportCards, setReportCards] = useState<Record<string, unknown>[]>([]);
  const [hallTickets, setHallTickets] = useState<Record<string, unknown>[]>([]);

  // Teacher Marks Entry state
  const [teacherAssignments, setTeacherAssignments] = useState<Record<string, unknown>[]>([]);
  const [selectedAssignIdx, setSelectedAssignIdx] = useState(0);
  const [markRows, setMarkRows] = useState<EditableMarkRow[]>([]);
  const [savingMarks, setSavingMarks] = useState(false);

  // Teacher Publish state
  const [teacherExams, setTeacherExams] = useState<Record<string, unknown>[]>([]);
  const [selectedExamIdx, setSelectedExamIdx] = useState(0);
  const [publishRows, setPublishRows] = useState<Record<string, unknown>[]>([]);
  const [publishing, setPublishing] = useState(false);

  const activeStudentId = role === 'parent' ? selectedChildId : user?.id;

  const loadMarksSheet = useCallback(async (assignment: Record<string, unknown>) => {
    const examSubjectId = Number(assignment.exam_subject_id ?? assignment.id);
    const sectionId = Number(assignment.section_id ?? 1);
    if (!examSubjectId) {
      setMarkRows([]);
      return;
    }
    const sheet = await erpApi.exams.getMarksSheet(examSubjectId, sectionId);
    const rawRows = Array.isArray(sheet.rows)
      ? (sheet.rows as Record<string, unknown>[])
      : Array.isArray(sheet.students)
        ? (sheet.students as Record<string, unknown>[])
        : [];
    setMarkRows(
      rawRows.map((r) => ({
        student_id: Number(r.student_id ?? r.id),
        student_name:
          String(r.student_name ?? `${r.first_name ?? ''} ${r.last_name ?? ''}`.trim()) ||
          `Student #${r.student_id ?? r.id}`,
        roll_no: String(r.roll_no ?? '-'),
        entry_status: (r.entry_status as EntryStatus) ?? 'present',
        marks_obtained:
          r.marks_obtained !== undefined && r.marks_obtained !== null
            ? String(r.marks_obtained)
            : '',
        teacher_remark: String(r.teacher_remark ?? ''),
      }))
    );
  }, []);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      if (DATA_SOURCE === 'MOCK') {
        const res = await examinationService.getResultsByStudent('stu-aarav');
        setReportCards(
          res.map((r) => ({
            id: r.id,
            exam_name: r.examTitle,
            term_name: r.term,
            percentage: r.percentage,
            overall_grade: r.overallGrade,
            subjects: r.subjects,
          }))
        );
        setHallTickets([]);
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (isTeacher) {
        const [assigns, exams] = await Promise.all([
          erpApi.exams.getTeacherAssignments().catch(() => []),
          erpApi.exams.getTeacherExams().catch(() => []),
        ]);
        setTeacherAssignments(assigns);
        setTeacherExams(exams);

        if (assigns[selectedAssignIdx]) {
          await loadMarksSheet(assigns[selectedAssignIdx]).catch(() => {});
        } else {
          setMarkRows([]);
        }

        if (exams[selectedExamIdx]) {
          const exId = Number(exams[selectedExamIdx].exam_id ?? exams[selectedExamIdx].id);
          if (exId) {
            const pRows = await erpApi.exams.getPublishRows(exId).catch(() => []);
            setPublishRows(pRows);
          }
        }
      } else {
        const [rcRes, htRes] = await Promise.all([
          erpApi.exams.getMyReportCards().catch(() => []),
          erpApi.exams.getMyHallTickets(
            role === 'parent' ? activeStudentId ?? undefined : undefined
          ).catch(() => []),
        ]);
        setReportCards(rcRes);
        setHallTickets(htRes);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load examinations');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isTeacher, role, activeStudentId, selectedAssignIdx, selectedExamIdx, loadMarksSheet]);

  useEffect(() => {
    setLoading(true);
    loadData();
  }, [loadData]);

  const handleSaveBulkMarks = async (saveStatus: 'draft' | 'saved') => {
    const assign = teacherAssignments[selectedAssignIdx];
    if (!assign || markRows.length === 0) return;

    const examId = Number(assign.exam_id);
    const examSubjectId = Number(assign.exam_subject_id ?? assign.id);
    const sectionId = Number(assign.section_id ?? 1);

    const rows: BulkMarkRowPayload[] = markRows.map((r) => ({
      exam_id: examId,
      exam_subject_id: examSubjectId,
      student_id: r.student_id,
      section_id: sectionId,
      entry_status: r.entry_status,
      marks_obtained:
        r.entry_status === 'present' && r.marks_obtained.trim() !== ''
          ? Number(r.marks_obtained)
          : null,
      teacher_remark: r.teacher_remark.trim(),
      save_status: saveStatus,
      component_scores: [],
    }));

    setSavingMarks(true);
    try {
      await erpApi.exams.saveMarksBulk({
        exam_id: examId,
        exam_subject_id: examSubjectId,
        section_id: sectionId,
        rows,
      });
      setSuccessMsg(
        saveStatus === 'draft' ? 'Marks saved as draft.' : 'Marks saved successfully.'
      );
      loadMarksSheet(assign);
    } catch (err) {
      Alert.alert('Marks Error', err instanceof Error ? err.message : 'Failed to save marks.');
    } finally {
      setSavingMarks(false);
    }
  };

  const handlePublishAction = async (action: 'publish' | 'unpublish') => {
    const exam = teacherExams[selectedExamIdx];
    if (!exam) return;
    const examId = Number(exam.exam_id ?? exam.id);
    setPublishing(true);
    try {
      await erpApi.exams.publishReportCards({
        exam_id: examId,
        report_card_ids: [],
        publish_all: true,
        action,
      });
      setSuccessMsg(
        action === 'publish' ? 'Report cards published.' : 'Report cards unpublished.'
      );
      const pRows = await erpApi.exams.getPublishRows(examId).catch(() => []);
      setPublishRows(pRows);
    } catch (err) {
      Alert.alert('Publish Error', err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setPublishing(false);
    }
  };

  const handleDownloadHallTicket = async (ht: Record<string, unknown>) => {
    const htId = Number(ht.hallticket_id ?? ht.id);
    const sid = Number(ht.student_id ?? activeStudentId ?? 0);
    if (!htId || !sid) {
      Alert.alert('Download Error', 'Missing hall ticket or student ID.');
      return;
    }
    try {
      await erpApi.exams.downloadHallTicketPdf(htId, sid);
    } catch (err) {
      Alert.alert(
        'Download Error',
        err instanceof Error ? err.message : 'Unable to download hall ticket PDF.'
      );
    }
  };

  const handleDownloadReportCard = async (rc: Record<string, unknown>) => {
    try {
      await erpApi.exams.downloadReportCardPdf(rc, activeStudentId);
    } catch (err) {
      Alert.alert(
        'Report Card PDF',
        err instanceof Error ? err.message : 'Unable to download report card PDF.'
      );
    }
  };

  return (
    <View style={styles.root}>
      <AppHeader
        title={isTeacher ? 'Assessment & Marks' : 'Exams & Results'}
        subtitle={isTeacher ? 'Marks entry & report cards' : 'Hall tickets & report cards'}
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

        {/* Role Tabs */}
        {isTeacher ? (
          <View style={styles.tabRow}>
            <TouchableOpacity
              style={[styles.tabPill, teacherTab === 'marks' && styles.tabPillActive]}
              onPress={() => setTeacherTab('marks')}
            >
              <Text style={[styles.tabText, teacherTab === 'marks' && styles.tabTextActive]}>
                Marks Entry
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tabPill, teacherTab === 'publish' && styles.tabPillActive]}
              onPress={() => setTeacherTab('publish')}
            >
              <Text style={[styles.tabText, teacherTab === 'publish' && styles.tabTextActive]}>
                Report Cards
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.tabRow}>
            <TouchableOpacity
              style={[styles.tabPill, studentTab === 'report_cards' && styles.tabPillActive]}
              onPress={() => setStudentTab('report_cards')}
            >
              <Text
                style={[styles.tabText, studentTab === 'report_cards' && styles.tabTextActive]}
              >
                Report Cards ({reportCards.length})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tabPill, studentTab === 'hall_tickets' && styles.tabPillActive]}
              onPress={() => setStudentTab('hall_tickets')}
            >
              <Text
                style={[styles.tabText, studentTab === 'hall_tickets' && styles.tabTextActive]}
              >
                Hall Tickets ({hallTickets.length})
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {loading ? (
          <LoadingSkeleton lines={4} />
        ) : error ? (
          <ErrorView message={error} onRetry={loadData} />
        ) : isTeacher && teacherTab === 'marks' ? (
          <View style={styles.section}>
            {teacherAssignments.length === 0 ? (
              <EmptyState
                title="No exam allocations"
                description="Assigned exam subjects for marks entry will appear here."
                icon={<FileSpreadsheet size={28} color={BrandColors.primary} />}
              />
            ) : (
              <>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipRow}
                >
                  {teacherAssignments.map((a, idx) => {
                    const active = idx === selectedAssignIdx;
                    return (
                      <TouchableOpacity
                        key={`${a.exam_subject_id ?? idx}`}
                        style={[styles.chip, active && styles.chipActive]}
                        onPress={() => setSelectedAssignIdx(idx)}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>
                          {String(a.subject_name ?? 'Subject')} ({String(a.class_name ?? '')})
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                {markRows.length === 0 ? (
                  <EmptyState
                    title="No students in marks sheet"
                    description="No student roster found for this exam subject."
                  />
                ) : (
                  <>
                    {markRows.map((row) => (
                      <View key={row.student_id} style={styles.card}>
                        <View style={styles.cardTop}>
                          <Text style={styles.cardTitle}>{row.student_name}</Text>
                          <Text style={styles.metaText}>Roll: {row.roll_no}</Text>
                        </View>

                        <View style={styles.statusRow}>
                          {(['present', 'absent', 'exempted', 'na'] as EntryStatus[]).map((st) => {
                            const active = row.entry_status === st;
                            return (
                              <TouchableOpacity
                                key={st}
                                style={[styles.miniChip, active && styles.miniChipActive]}
                                onPress={() =>
                                  setMarkRows((prev) =>
                                    prev.map((m) =>
                                      m.student_id === row.student_id
                                        ? { ...m, entry_status: st }
                                        : m
                                    )
                                  )
                                }
                              >
                                <Text
                                  style={[styles.miniChipText, active && { color: BrandColors.white }]}
                                >
                                  {st.toUpperCase()}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>

                        {row.entry_status === 'present' ? (
                          <View style={styles.inputRow}>
                            <TextInput
                              style={styles.marksInput}
                              keyboardType="numeric"
                              placeholder="Marks"
                              placeholderTextColor={BrandColors.textMuted}
                              value={row.marks_obtained}
                              onChangeText={(txt) =>
                                setMarkRows((prev) =>
                                  prev.map((m) =>
                                    m.student_id === row.student_id
                                      ? { ...m, marks_obtained: txt }
                                      : m
                                  )
                                )
                              }
                            />
                            <TextInput
                              style={styles.remarkInput}
                              placeholder="Teacher remark"
                              placeholderTextColor={BrandColors.textMuted}
                              value={row.teacher_remark}
                              onChangeText={(txt) =>
                                setMarkRows((prev) =>
                                  prev.map((m) =>
                                    m.student_id === row.student_id
                                      ? { ...m, teacher_remark: txt }
                                      : m
                                  )
                                )
                              }
                            />
                          </View>
                        ) : null}
                      </View>
                    ))}

                    <View style={styles.actionRow}>
                      <CustomButton
                        title="Save Draft"
                        variant="outline"
                        onPress={() => handleSaveBulkMarks('draft')}
                        loading={savingMarks}
                        style={{ flex: 1 }}
                      />
                      <CustomButton
                        title="Save Marks"
                        onPress={() => handleSaveBulkMarks('saved')}
                        loading={savingMarks}
                        icon={<Save size={16} color={BrandColors.white} />}
                        style={{ flex: 1 }}
                      />
                    </View>
                  </>
                )}
              </>
            )}
          </View>
        ) : isTeacher && teacherTab === 'publish' ? (
          <View style={styles.section}>
            {teacherExams.length === 0 ? (
              <EmptyState
                title="No exams available"
                description="Eligible class exams for report cards will appear here."
              />
            ) : (
              <>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipRow}
                >
                  {teacherExams.map((ex, idx) => {
                    const active = idx === selectedExamIdx;
                    return (
                      <TouchableOpacity
                        key={`${ex.exam_id ?? ex.id ?? idx}`}
                        style={[styles.chip, active && styles.chipActive]}
                        onPress={() => setSelectedExamIdx(idx)}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>
                          {String(ex.exam_name ?? ex.name ?? `Exam #${ex.id}`)}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                <View style={styles.actionRow}>
                  <CustomButton
                    title="Publish All"
                    onPress={() => handlePublishAction('publish')}
                    loading={publishing}
                    style={{ flex: 1 }}
                  />
                  <CustomButton
                    title="Unpublish"
                    variant="outline"
                    onPress={() => handlePublishAction('unpublish')}
                    loading={publishing}
                    style={{ flex: 1 }}
                  />
                </View>

                {publishRows.map((pr, idx) => (
                  <View key={String(pr.id ?? idx)} style={styles.card}>
                    <View style={styles.cardTop}>
                      <Text style={styles.cardTitle}>
                        {String(pr.student_name ?? `Report Card #${pr.id}`)}
                      </Text>
                      <Text style={styles.gradeBadge}>
                        {String(pr.publish_status ?? pr.status ?? 'generated').toUpperCase()}
                      </Text>
                    </View>
                    {pr.percentage != null ? (
                      <Text style={styles.metaText}>
                        Percentage: {String(pr.percentage)}% • Grade: {String(pr.overall_grade ?? '-')}
                      </Text>
                    ) : null}
                  </View>
                ))}
              </>
            )}
          </View>
        ) : studentTab === 'hall_tickets' ? (
          hallTickets.length === 0 ? (
            <EmptyState
              title="No hall tickets"
              description="Published exam hall tickets will appear here."
              icon={<Ticket size={28} color={BrandColors.primary} />}
            />
          ) : (
            hallTickets.map((ht, idx) => (
              <View key={String(ht.id ?? idx)} style={styles.card}>
                <View style={styles.cardTop}>
                  <Text style={styles.cardTitle}>
                    {String(ht.exam_name ?? ht.title ?? 'Exam Hall Ticket')}
                  </Text>
                  <View style={styles.gradeBadgeBox}>
                    <Text style={styles.gradeBadge}>PUBLISHED</Text>
                  </View>
                </View>
                {ht.roll_no ? <Text style={styles.metaText}>Roll No: {String(ht.roll_no)}</Text> : null}
                {ht.exam_date || ht.start_date ? (
                  <Text style={styles.metaText}>
                    Date: {String(ht.exam_date ?? ht.start_date)}
                  </Text>
                ) : null}
                <CustomButton
                  title="Download Hall Ticket PDF"
                  onPress={() => handleDownloadHallTicket(ht)}
                  icon={<Download size={16} color={BrandColors.white} />}
                  style={{ marginTop: 4 }}
                />
              </View>
            ))
          )
        ) : reportCards.length === 0 ? (
          <EmptyState
            title="No published report cards"
            description="Your published exam report cards and marks will appear here."
            icon={<Award size={28} color={BrandColors.primary} />}
          />
        ) : (
          reportCards.map((rc, idx) => {
            const subjects = Array.isArray(rc.subjects)
              ? (rc.subjects as Record<string, unknown>[])
              : Array.isArray(rc.subject_marks)
                ? (rc.subject_marks as Record<string, unknown>[])
                : Array.isArray(rc.marks)
                  ? (rc.marks as Record<string, unknown>[])
                  : [];
            const totalObtained =
              rc.total_obtained ?? rc.total_marks_obtained ?? rc.marks_obtained;
            const totalMax = rc.total_max ?? rc.total_max_marks ?? rc.max_marks;
            const gradeVal = rc.overall_grade ?? rc.grade;
            const canDownloadPdf = Boolean(
              rc.pdf_url ||
                rc.pdf_path ||
                rc.download_url ||
                rc.report_card_pdf_url ||
                ((rc.exam_id || rc.id) && (rc.student_id || activeStudentId))
            );
            return (
              <View key={String(rc.id ?? idx)} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>
                      {String(rc.exam_name ?? rc.examTitle ?? 'Examination')}
                    </Text>
                    {rc.student_name ? (
                      <Text style={styles.metaText}>{String(rc.student_name)}</Text>
                    ) : null}
                  </View>
                  <View style={styles.gradeBadgeBox}>
                    <Text style={styles.gradeBadge}>
                      {gradeVal ? `Grade ${gradeVal}` : `${rc.percentage ?? '-'}%`}
                    </Text>
                  </View>
                </View>

                <View style={styles.rcKpiRow}>
                  <View style={styles.rcKpiBox}>
                    <Text style={styles.rcKpiVal}>{String(rc.percentage ?? '-')}%</Text>
                    <Text style={styles.rcKpiLbl}>Percentage</Text>
                  </View>
                  <View style={styles.rcKpiBox}>
                    <Text style={styles.rcKpiVal}>
                      {totalObtained != null && totalMax != null
                        ? `${totalObtained}/${totalMax}`
                        : totalObtained != null
                          ? String(totalObtained)
                          : '-'}
                    </Text>
                    <Text style={styles.rcKpiLbl}>Total Marks</Text>
                  </View>
                  <View style={styles.rcKpiBox}>
                    <Text style={styles.rcKpiVal}>{String(gradeVal ?? '-')}</Text>
                    <Text style={styles.rcKpiLbl}>Grade</Text>
                  </View>
                </View>

                {subjects.length > 0 ? (
                  <View style={styles.subjList}>
                    {subjects.map((sub, sIdx) => (
                      <View key={sIdx} style={styles.subjRow}>
                        <Text style={styles.subjName}>
                          {String(sub.subject_name ?? sub.subject ?? 'Subject')}
                        </Text>
                        <Text style={styles.subjScore}>
                          {String(sub.marks_obtained ?? sub.marks ?? '-')}/
                          {String(sub.max_marks ?? 100)} ({String(sub.grade ?? '-')})
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                {rc.teacher_remark || rc.principal_remark ? (
                  <View style={styles.remarkBox}>
                    <CheckCircle2 size={14} color={BrandColors.success} />
                    <Text style={styles.metaText}>
                      {String(rc.teacher_remark ?? rc.principal_remark)}
                    </Text>
                  </View>
                ) : null}

                {canDownloadPdf ? (
                  <CustomButton
                    title="Download Report Card PDF"
                    onPress={() => handleDownloadReportCard(rc)}
                    icon={<Download size={16} color={BrandColors.white} />}
                    style={{ marginTop: 4 }}
                  />
                ) : null}
              </View>
            );
          })
        )}
      </ScrollView>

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
  tabText: { fontSize: 12.5, fontWeight: '600', color: BrandColors.textSecondary },
  tabTextActive: { color: BrandColors.white },
  section: { gap: Spacing.sm },
  chipRow: { gap: 8, paddingBottom: 4 },
  chip: {
    backgroundColor: BrandColors.card,
    borderWidth: 1,
    borderColor: BrandColors.border,
    borderRadius: Radius.full,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipActive: { backgroundColor: BrandColors.primary, borderColor: BrandColors.primary },
  chipText: { fontSize: 12.5, fontWeight: '600', color: BrandColors.primary },
  chipTextActive: { color: BrandColors.white },
  card: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: 8,
    borderWidth: 1,
    borderColor: BrandColors.divider,
    ...Shadows.card,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: BrandColors.primary },
  metaText: { fontSize: 12, color: BrandColors.textSecondary },
  gradeBadgeBox: {
    backgroundColor: BrandColors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  gradeBadge: { fontSize: 11, fontWeight: '700', color: BrandColors.primary },
  rcKpiRow: { flexDirection: 'row', gap: 8 },
  rcKpiBox: {
    flex: 1,
    backgroundColor: '#F6F9FD',
    borderRadius: Radius.sm,
    paddingVertical: 10,
    alignItems: 'center',
  },
  rcKpiVal: { fontSize: 15, fontWeight: '800', color: BrandColors.primary },
  rcKpiLbl: { fontSize: 10.5, color: BrandColors.textSecondary, fontWeight: '600' },
  subjList: { gap: 6, borderTopWidth: 1, borderTopColor: BrandColors.divider, paddingTop: 8 },
  subjRow: { flexDirection: 'row', justifyContent: 'space-between' },
  subjName: { fontSize: 13, color: BrandColors.text, fontWeight: '500' },
  subjScore: { fontSize: 13, fontWeight: '700', color: BrandColors.primary },
  remarkBox: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 2 },
  statusRow: { flexDirection: 'row', gap: 6 },
  miniChip: {
    flex: 1,
    borderWidth: 1,
    borderColor: BrandColors.border,
    borderRadius: Radius.xs,
    paddingVertical: 6,
    alignItems: 'center',
  },
  miniChipActive: { backgroundColor: BrandColors.primary, borderColor: BrandColors.primary },
  miniChipText: { fontSize: 10.5, fontWeight: '700', color: BrandColors.textSecondary },
  inputRow: { flexDirection: 'row', gap: 8 },
  marksInput: {
    width: 80,
    borderWidth: 1,
    borderColor: BrandColors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
    fontWeight: '700',
    color: BrandColors.primary,
    backgroundColor: '#F8FAFD',
  },
  remarkInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: BrandColors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: BrandColors.text,
    backgroundColor: '#F8FAFD',
  },
  actionRow: { flexDirection: 'row', gap: Spacing.md, marginTop: 4 },
});
