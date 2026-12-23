import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import {
  Award,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  Edit3,
  FileText,
  KeyRound,
  Plus,
  Upload,
  User,
  Users,
  X,
} from 'lucide-react-native';
import { AppHeader } from '@/components/ui/AppHeader';
import { ChildSelector } from '@/components/ui/ChildSelector';
import { SuccessModal } from '@/components/ui/ConfirmationModal';
import { CustomButton } from '@/components/ui/CustomButton';
import { CustomInput } from '@/components/ui/CustomInput';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorView } from '@/components/ui/ErrorView';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { SearchBar } from '@/components/ui/SearchBar';
import { DATA_SOURCE } from '@/config/environment';
import { BrandColors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { navigateToScreenKey } from '@/navigation/ScreenRegistry';
import { erpApi, homeworkService } from '@/services';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';
import {
  AssignmentFormOptions,
  AssignmentSubmissionItem,
  ErpAssignmentItem,
} from '@/types/student';

export default function AssignmentsScreen() {
  const { role, user, children, selectedChildId, switchChild } = useAuthStore();
  const unreadNotifications = useAppStore((s) => s.unreadNotifications);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'pending_otp'>('all');

  const [assignments, setAssignments] = useState<ErpAssignmentItem[]>([]);
  const [formOptions, setFormOptions] = useState<AssignmentFormOptions | null>(null);
  const [teacherEmployeeId, setTeacherEmployeeId] = useState<number | null>(null);
  const [selectedItem, setSelectedItem] = useState<ErpAssignmentItem | null>(null);
  const [uploadingId, setUploadingId] = useState<number | null>(null);

  // Create / Edit modal state (Teacher)
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [assignmentTag, setAssignmentTag] = useState('');
  const [body, setBody] = useState('');
  const [endDate, setEndDate] = useState('');
  const [studentUploadRequired, setStudentUploadRequired] = useState(false);
  const [uploadDueDate, setUploadDueDate] = useState('');
  const [maxMarks, setMaxMarks] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState<number | null>(null);
  const [selectedSections, setSelectedSections] = useState<
    Array<{ class_id: number; section_id: number }>
  >([]);
  const [classDropdownOpen, setClassDropdownOpen] = useState(false);
  const [subjectDropdownOpen, setSubjectDropdownOpen] = useState(false);
  const [pickedFiles, setPickedFiles] = useState<DocumentPicker.DocumentPickerAsset[]>([]);
  const [submittingForm, setSubmittingForm] = useState(false);

  // Teacher Submissions & Grading state
  const [submissionsAssignment, setSubmissionsAssignment] = useState<ErpAssignmentItem | null>(null);
  const [submissions, setSubmissions] = useState<AssignmentSubmissionItem[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [gradingTarget, setGradingTarget] = useState<AssignmentSubmissionItem | null>(null);
  const [gradeMarks, setGradeMarks] = useState('');
  const [gradeRemarks, setGradeRemarks] = useState('');
  const [submittingGrade, setSubmittingGrade] = useState(false);

  // OTP publish modal state
  const [otpTargetId, setOtpTargetId] = useState<number | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [submittingOtp, setSubmittingOtp] = useState(false);

  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadAssignments = useCallback(async () => {
    setError(null);
    try {
      if (DATA_SOURCE === 'MOCK') {
        const mockList = await homeworkService.getHomeworkByClass('8', 'A');
        setAssignments(
          mockList.map((h, i) => ({
            id: i + 1,
            teacher_employee_id: 8,
            teacher_name: h.teacherName,
            subject_name: h.subject,
            assignment_tag: h.title,
            body: h.description,
            start_at: h.assignedDate,
            end_date: h.dueDate,
            student_upload_required: true,
            max_marks: h.maxMarks ?? 20,
            attachment_paths: h.attachmentName ? [h.attachmentName] : [],
            audience_sections: [{ class_id: 10, section_id: 1 }],
            status: 'published',
          }))
        );
        setLoading(false);
        setRefreshing(false);
        return;
      }

      const [listRes, optionsRes, scopeRes] = await Promise.all([
        erpApi.assignments.list(
          role === 'parent' && selectedChildId ? { student_id: selectedChildId } : undefined
        ),
        role === 'teacher'
          ? erpApi.assignments.getFormOptions().catch(() => null)
          : Promise.resolve(null),
        role === 'teacher'
          ? erpApi.profile.getTeacherScope().catch(() => null)
          : Promise.resolve(null),
      ]);

      setAssignments(listRes);
      if (scopeRes || optionsRes) {
        const optsAny = (optionsRes ?? {}) as Record<string, unknown>;
        const scopeAny = (scopeRes ?? {}) as Record<string, unknown>;
        const teachersArr = Array.isArray(optsAny.teachers)
          ? (optsAny.teachers as Record<string, unknown>[])
          : [];
        const matchedTeacher = teachersArr.find(
          (t) => String(t.user_id ?? '') === String(user?.id ?? '')
        );
        const resolvedEmpId =
          scopeAny.employee_id ??
          (scopeAny.employee as Record<string, unknown> | undefined)?.id ??
          optsAny.teacher_employee_id ??
          optsAny.current_teacher_employee_id ??
          optsAny.my_employee_id ??
          optionsRes?.teacher?.employee_id ??
          optionsRes?.teacher?.id ??
          matchedTeacher?.employee_id ??
          matchedTeacher?.id ??
          null;
        if (resolvedEmpId != null) {
          setTeacherEmployeeId(Number(resolvedEmpId));
        }
      }
      if (optionsRes) {
        setFormOptions(optionsRes);
        const firstAlloc = optionsRes.allocations?.[0] ?? optionsRes.class_sections?.[0];
        if (firstAlloc) {
          setSelectedSections([
            { class_id: firstAlloc.class_id, section_id: firstAlloc.section_id },
          ]);
          if ('subject_id' in firstAlloc && firstAlloc.subject_id) {
            setSelectedSubjectId(firstAlloc.subject_id);
          }
        } else if (optionsRes.classes?.[0] && optionsRes.sections?.[0]) {
          setSelectedSections([
            { class_id: optionsRes.classes[0].id, section_id: optionsRes.sections[0].id },
          ]);
        }
        if (optionsRes.subjects?.[0] && !selectedSubjectId) {
          setSelectedSubjectId(optionsRes.subjects[0].id);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load assignments');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [role, selectedChildId]);

  useEffect(() => {
    setLoading(true);
    loadAssignments();
  }, [loadAssignments]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assignments.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        a.assignment_tag.toLowerCase().includes(q) ||
        a.body.toLowerCase().includes(q) ||
        (a.subject_name ?? '').toLowerCase().includes(q) ||
        (a.teacher_name ?? '').toLowerCase().includes(q)
      );
    });
  }, [assignments, search, statusFilter]);

  const openAssignmentDetail = (item: ErpAssignmentItem) => {
    setSelectedItem(item);
    if (DATA_SOURCE === 'API' && role !== 'teacher') {
      erpApi.assignments
        .markRead(item.id, role === 'parent' ? selectedChildId ?? undefined : undefined)
        .catch(() => {});
    }
  };

  const handleUploadSubmission = async (item: ErpAssignmentItem) => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        multiple: true,
        copyToCacheDirectory: true,
      });
      if (picked.canceled || !picked.assets?.length) return;

      setUploadingId(item.id);
      await erpApi.assignments.submitAssignment(
        item.id,
        picked.assets,
        role === 'parent' ? selectedChildId ?? undefined : undefined
      );
      setSuccessMsg(
        `Uploaded ${picked.assets.length} file${picked.assets.length > 1 ? 's' : ''} for "${item.assignment_tag}".`
      );
      loadAssignments();
      setSelectedItem(null);
    } catch (err) {
      Alert.alert(
        'Upload Error',
        err instanceof Error ? err.message : 'Unable to upload assignment.'
      );
    } finally {
      setUploadingId(null);
    }
  };

  const openSubmissionsModal = async (item: ErpAssignmentItem) => {
    setSubmissionsAssignment(item);
    setGradingTarget(null);
    setLoadingSubmissions(true);
    try {
      const list = await erpApi.assignments.getSubmissions(item.id);
      setSubmissions(list);
    } catch (err) {
      Alert.alert(
        'Error',
        err instanceof Error ? err.message : 'Unable to load student submissions.'
      );
    } finally {
      setLoadingSubmissions(false);
    }
  };

  const handleSaveGrade = async () => {
    if (!submissionsAssignment || !gradingTarget) return;
    const marks = Number(gradeMarks);
    if (Number.isNaN(marks)) return;
    setSubmittingGrade(true);
    try {
      await erpApi.assignments.gradeSubmission(submissionsAssignment.id, gradingTarget.id, {
        marks_obtained: marks,
        remarks: gradeRemarks.trim(),
      });
      setGradingTarget(null);
      setGradeMarks('');
      setGradeRemarks('');
      const refreshed = await erpApi.assignments.getSubmissions(submissionsAssignment.id);
      setSubmissions(refreshed);
      setSuccessMsg('Submission graded successfully.');
    } catch (err) {
      Alert.alert('Grading Error', err instanceof Error ? err.message : 'Unable to save marks.');
    } finally {
      setSubmittingGrade(false);
    }
  };

  const classSectionOptions = useMemo(() => {
    const map = new Map<string, { key: string; class_id: number; section_id: number; label: string }>();
    if (formOptions?.allocations) {
      for (const a of formOptions.allocations) {
        const key = `${a.class_id}-${a.section_id}`;
        if (!map.has(key)) {
          map.set(key, {
            key,
            class_id: a.class_id,
            section_id: a.section_id,
            label: `${a.class_name ?? `Class ${a.class_id}`}${
              a.section_name ? ` - ${a.section_name}` : ''
            }`,
          });
        }
      }
    }
    if (formOptions?.class_sections) {
      for (const cs of formOptions.class_sections) {
        const key = `${cs.class_id}-${cs.section_id}`;
        if (!map.has(key)) {
          map.set(key, {
            key,
            class_id: cs.class_id,
            section_id: cs.section_id,
            label:
              cs.label ??
              `${cs.class_name ?? `Class ${cs.class_id}`}${
                cs.section_name ? ` - ${cs.section_name}` : ''
              }`,
          });
        }
      }
    }
    if (map.size === 0 && formOptions?.classes?.length && formOptions?.sections?.length) {
      for (const cls of formOptions.classes) {
        const matchingSecs = formOptions.sections.filter(
          (s) => !s.class_id || s.class_id === cls.id
        );
        for (const sec of matchingSecs) {
          const key = `${cls.id}-${sec.id}`;
          if (!map.has(key)) {
            map.set(key, {
              key,
              class_id: cls.id,
              section_id: sec.id,
              label: `${cls.name} - ${sec.name}`,
            });
          }
        }
      }
    }
    return Array.from(map.values());
  }, [formOptions]);

  const toggleClassSection = (classId: number, sectionId: number) => {
    setSelectedSections((prev) => {
      const exists = prev.some((s) => s.class_id === classId && s.section_id === sectionId);
      if (exists) {
        return prev.length > 1
          ? prev.filter((s) => !(s.class_id === classId && s.section_id === sectionId))
          : prev;
      }
      return [...prev, { class_id: classId, section_id: sectionId }];
    });
  };

  const openCreateModal = () => {
    setEditingId(null);
    setAssignmentTag('');
    setBody('');
    const defaultDue = new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0];
    setEndDate(defaultDue);
    setStudentUploadRequired(false);
    setUploadDueDate(defaultDue);
    setMaxMarks('10');
    setPickedFiles([]);
    if (selectedSections.length === 0 && classSectionOptions[0]) {
      setSelectedSections([
        {
          class_id: classSectionOptions[0].class_id,
          section_id: classSectionOptions[0].section_id,
        },
      ]);
    }
    setShowFormModal(true);
  };

  const openEditModal = (item: ErpAssignmentItem) => {
    setEditingId(item.id);
    setAssignmentTag(item.assignment_tag);
    setBody(item.body);
    setEndDate(item.end_date ?? '');
    setStudentUploadRequired(Boolean(item.student_upload_required));
    setUploadDueDate(item.upload_due_date ?? item.end_date ?? '');
    setMaxMarks(item.max_marks != null ? String(item.max_marks) : '');
    setPickedFiles([]);
    if (item.subject_id) setSelectedSubjectId(item.subject_id);
    if (item.audience_sections?.length) {
      setSelectedSections(item.audience_sections);
    }
    setShowFormModal(true);
  };

  const handlePickTeacherFiles = async () => {
    const picked = await DocumentPicker.getDocumentAsync({
      multiple: true,
      copyToCacheDirectory: true,
    });
    if (!picked.canceled && picked.assets?.length) {
      setPickedFiles(picked.assets);
    }
  };

  const handleSaveAssignment = async () => {
    if (assignmentTag.trim().length < 2 || body.trim().length < 2) return;
    setSubmittingForm(true);
    try {
      const teacherEmpId =
        teacherEmployeeId ??
        formOptions?.teacher_employee_id ??
        formOptions?.teacher?.employee_id ??
        formOptions?.teacher?.id ??
        (Number(user?.id) || 1);
      const academicYearId = formOptions?.academic_years?.[0]?.id ?? 1;

      const payload = {
        academic_year_id: academicYearId,
        teacher_employee_id: teacherEmpId,
        subject_id: selectedSubjectId,
        assignment_tag: assignmentTag.trim(),
        body: body.trim(),
        start_at: new Date().toISOString().slice(0, 19),
        end_date: endDate.trim() || null,
        student_upload_required: studentUploadRequired,
        upload_due_date: studentUploadRequired ? uploadDueDate.trim() || null : null,
        max_marks: studentUploadRequired && maxMarks ? Number(maxMarks) : null,
        audience_sections: selectedSections,
        attachment_paths: [],
      };

      const saved = editingId
        ? await erpApi.assignments.update(editingId, payload, pickedFiles)
        : await erpApi.assignments.create(payload, pickedFiles);

      setShowFormModal(false);

      if (saved.requires_otp_to_publish && saved.status === 'pending_otp') {
        setOtpTargetId(saved.id);
        setOtpCode('');
      } else {
        setSuccessMsg(
          editingId ? 'Assignment updated successfully.' : 'Assignment published successfully.'
        );
      }
      loadAssignments();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save assignment');
    } finally {
      setSubmittingForm(false);
    }
  };

  const handlePublishOtp = async () => {
    if (!otpTargetId || !otpCode.trim()) return;
    setSubmittingOtp(true);
    try {
      await erpApi.assignments.publishWithOtp(otpTargetId, otpCode.trim());
      setOtpTargetId(null);
      setOtpCode('');
      setSuccessMsg('Assignment published with OTP verification.');
      loadAssignments();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid OTP. Please try again.');
    } finally {
      setSubmittingOtp(false);
    }
  };

  const handleDownloadAttachment = async (path: string) => {
    try {
      await erpApi.assignments.downloadAndOpenAttachment(path);
    } catch (err) {
      Alert.alert(
        'Attachment Error',
        err instanceof Error ? err.message : 'Unable to open PDF attachment.'
      );
    }
  };

  return (
    <View style={styles.root}>
      <AppHeader
        title="Assignments"
        subtitle={role === 'teacher' ? 'Manage & publish assignments' : 'Classwork & assignments'}
        unreadCount={unreadNotifications}
        onNotificationPress={() => navigateToScreenKey('notifications')}
        rightElement={
          role === 'teacher' ? (
            <TouchableOpacity style={styles.headerAddBtn} onPress={openCreateModal}>
              <Plus size={18} color={BrandColors.primary} />
            </TouchableOpacity>
          ) : undefined
        }
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadAssignments();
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

        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search by subject, title, or teacher..."
        />

        {role === 'teacher' ? (
          <View style={styles.filterRow}>
            {(['all', 'published', 'pending_otp'] as const).map((st) => {
              const active = statusFilter === st;
              return (
                <TouchableOpacity
                  key={st}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                  onPress={() => setStatusFilter(st)}
                >
                  <Text style={[styles.filterText, active && styles.filterTextActive]}>
                    {st === 'all' ? 'All' : st === 'published' ? 'Published' : 'Pending OTP'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        ) : null}

        {loading ? (
          <LoadingSkeleton lines={4} />
        ) : error ? (
          <ErrorView message={error} onRetry={loadAssignments} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No assignments found"
            description={
              role === 'teacher'
                ? 'Tap the + button in the header to create a new assignment.'
                : 'No published assignments match your filter.'
            }
            icon={<BookOpen size={28} color={BrandColors.primary} />}
            actionLabel={role === 'teacher' ? 'Create Assignment' : undefined}
            onAction={role === 'teacher' ? openCreateModal : undefined}
          />
        ) : (
          filtered.map((item) => {
            const isPendingOtp = item.status === 'pending_otp';
            const uploadRequired = Boolean(item.student_upload_required);
            const mySub = item.my_submission;
            return (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.85}
                style={styles.card}
                onPress={() => openAssignmentDetail(item)}
              >
                <View style={styles.cardTop}>
                  <View style={styles.subjectPill}>
                    <Text style={styles.subjectText}>{item.subject_name ?? 'General'}</Text>
                  </View>
                  <View style={styles.badgeGroup}>
                    {uploadRequired ? (
                      <View style={styles.uploadReqBadge}>
                        <Text style={styles.uploadReqText}>UPLOAD REQ.</Text>
                      </View>
                    ) : null}
                    <View
                      style={[
                        styles.statusBadge,
                        {
                          backgroundColor: isPendingOtp
                            ? BrandColors.warningSoft
                            : BrandColors.successSoft,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusText,
                          { color: isPendingOtp ? BrandColors.warning : BrandColors.success },
                        ]}
                      >
                        {item.status.replace('_', ' ').toUpperCase()}
                      </Text>
                    </View>
                  </View>
                </View>

                <Text style={styles.title}>{item.assignment_tag}</Text>
                <Text style={styles.body} numberOfLines={3}>
                  {item.body}
                </Text>

                <View style={styles.metaRow}>
                  {item.teacher_name ? (
                    <View style={styles.metaItem}>
                      <User size={13} color={BrandColors.textSecondary} />
                      <Text style={styles.metaText}>{item.teacher_name}</Text>
                    </View>
                  ) : null}
                  {item.end_date || item.upload_due_date ? (
                    <View style={styles.metaItem}>
                      <Calendar size={13} color={BrandColors.textSecondary} />
                      <Text style={styles.metaText}>
                        Due: {item.upload_due_date ?? item.end_date}
                      </Text>
                    </View>
                  ) : null}
                  {item.max_marks != null ? (
                    <View style={styles.metaItem}>
                      <Award size={13} color={BrandColors.textSecondary} />
                      <Text style={styles.metaText}>Max Marks: {item.max_marks}</Text>
                    </View>
                  ) : null}
                </View>

                {item.attachment_paths && item.attachment_paths.length > 0 ? (
                  <View style={styles.attachRow}>
                    {item.attachment_paths.map((path, idx) => {
                      const fileName = path.split('/').pop() || `Attachment ${idx + 1}`;
                      const isPdf = fileName.toLowerCase().endsWith('.pdf');
                      return (
                        <TouchableOpacity
                          key={`${path}-${idx}`}
                          style={styles.attachChip}
                          onPress={(e) => {
                            e.stopPropagation();
                            handleDownloadAttachment(path);
                          }}
                        >
                          <Download size={14} color={BrandColors.primary} />
                          <Text style={styles.attachText} numberOfLines={1}>
                            {isPdf ? `PDF: ${fileName}` : fileName}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ) : null}

                {/* Student / Parent Upload & Submission Status */}
                {role !== 'teacher' && uploadRequired ? (
                  <View style={styles.submissionBox}>
                    {mySub ? (
                      <View style={styles.subStatusRow}>
                        <CheckCircle2 size={15} color={BrandColors.success} />
                        <Text style={styles.subStatusText}>
                          Submitted
                          {mySub.marks_obtained != null
                            ? ` • Marks: ${mySub.marks_obtained}${
                                item.max_marks ? `/${item.max_marks}` : ''
                              }`
                            : ''}
                        </Text>
                      </View>
                    ) : null}
                    <TouchableOpacity
                      style={styles.uploadBtn}
                      disabled={uploadingId === item.id}
                      onPress={(e) => {
                        e.stopPropagation();
                        handleUploadSubmission(item);
                      }}
                    >
                      <Upload size={14} color={BrandColors.white} />
                      <Text style={styles.uploadBtnText}>
                        {uploadingId === item.id
                          ? 'Uploading...'
                          : mySub
                            ? 'Re-upload File'
                            : 'Upload Assignment'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : null}

                {role === 'teacher' ? (
                  <View style={styles.teacherActions}>
                    <TouchableOpacity
                      style={styles.smallBtn}
                      onPress={(e) => {
                        e.stopPropagation();
                        openEditModal(item);
                      }}
                    >
                      <Edit3 size={14} color={BrandColors.primary} />
                      <Text style={styles.smallBtnText}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.smallBtn}
                      onPress={(e) => {
                        e.stopPropagation();
                        openSubmissionsModal(item);
                      }}
                    >
                      <Users size={14} color={BrandColors.primary} />
                      <Text style={styles.smallBtnText}>Submissions</Text>
                    </TouchableOpacity>
                    {isPendingOtp ? (
                      <TouchableOpacity
                        style={[styles.smallBtn, { backgroundColor: BrandColors.warningSoft }]}
                        onPress={(e) => {
                          e.stopPropagation();
                          setOtpTargetId(item.id);
                          setOtpCode('');
                        }}
                      >
                        <KeyRound size={14} color={BrandColors.warning} />
                        <Text style={[styles.smallBtnText, { color: BrandColors.warning }]}>
                          Verify OTP
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                ) : null}
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      {/* Assignment Detail Modal */}
      <Modal
        visible={Boolean(selectedItem)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedItem(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.cardTop}>
              <Text style={styles.modalTitle}>{selectedItem?.assignment_tag}</Text>
              <TouchableOpacity onPress={() => setSelectedItem(null)} hitSlop={8}>
                <X size={20} color={BrandColors.textSecondary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.metaText}>
              {selectedItem?.subject_name ?? 'Subject'} • {selectedItem?.teacher_name ?? 'Teacher'}
            </Text>
            {selectedItem?.end_date || selectedItem?.upload_due_date ? (
              <Text style={styles.metaText}>
                Due Date: {selectedItem.upload_due_date ?? selectedItem.end_date}
                {selectedItem.max_marks != null ? ` • Max Marks: ${selectedItem.max_marks}` : ''}
              </Text>
            ) : null}
            <ScrollView style={{ maxHeight: 200 }}>
              <Text style={styles.detailBody}>{selectedItem?.body}</Text>
            </ScrollView>

            {selectedItem?.attachment_paths?.length ? (
              <View style={styles.attachRow}>
                {selectedItem.attachment_paths.map((p, idx) => (
                  <TouchableOpacity
                    key={`${p}-${idx}`}
                    style={styles.attachChip}
                    onPress={() => handleDownloadAttachment(p)}
                  >
                    <FileText size={14} color={BrandColors.primary} />
                    <Text style={styles.attachText}>{p.split('/').pop() || 'Download File'}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
              <Text style={styles.noAttachText}>No teacher attachment</Text>
            )}

            {selectedItem?.my_submission ? (
              <View style={styles.mySubCard}>
                <Text style={styles.modalLabel}>Your Submission</Text>
                <Text style={styles.metaText}>
                  Status: {selectedItem.my_submission.status ?? 'submitted'}
                  {selectedItem.my_submission.marks_obtained != null
                    ? ` • Marks: ${selectedItem.my_submission.marks_obtained}/${
                        selectedItem.max_marks ?? '-'
                      }`
                    : ''}
                </Text>
                {selectedItem.my_submission.remarks ? (
                  <Text style={styles.metaText}>
                    Remarks: {selectedItem.my_submission.remarks}
                  </Text>
                ) : null}
                {selectedItem.my_submission.attachment_paths?.map((p, idx) => (
                  <TouchableOpacity
                    key={`mysub-${idx}`}
                    style={styles.attachChip}
                    onPress={() => handleDownloadAttachment(p)}
                  >
                    <Download size={13} color={BrandColors.primary} />
                    <Text style={styles.attachText}>{p.split('/').pop() || 'Submitted File'}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}

            {role !== 'teacher' && selectedItem?.student_upload_required ? (
              <CustomButton
                title={
                  selectedItem.my_submission ? 'Re-upload Assignment' : 'Upload Assignment File'
                }
                loading={uploadingId === selectedItem.id}
                onPress={() => handleUploadSubmission(selectedItem)}
                icon={<Upload size={16} color={BrandColors.white} />}
              />
            ) : null}

            <CustomButton title="Close" variant="outline" onPress={() => setSelectedItem(null)} />
          </View>
        </View>
      </Modal>

      {/* Teacher Create / Edit Assignment Modal */}
      <Modal
        visible={showFormModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowFormModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.cardTop}>
              <Text style={styles.modalTitle}>
                {editingId ? 'Update Assignment' : 'Create Assignment'}
              </Text>
              <TouchableOpacity onPress={() => setShowFormModal(false)} hitSlop={8}>
                <X size={20} color={BrandColors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 460 }} contentContainerStyle={{ gap: Spacing.md }}>
              {classSectionOptions.length > 0 ? (
                <View style={{ gap: 6 }}>
                  <Text style={styles.modalLabel}>Class & Section</Text>
                  <TouchableOpacity
                    style={styles.dropdownTrigger}
                    activeOpacity={0.8}
                    onPress={() => {
                      setClassDropdownOpen((prev) => !prev);
                      setSubjectDropdownOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.dropdownTriggerText,
                        selectedSections.length === 0 && { color: BrandColors.textMuted },
                      ]}
                      numberOfLines={1}
                    >
                      {selectedSections.length > 0
                        ? classSectionOptions
                            .filter((cs) =>
                              selectedSections.some(
                                (s) =>
                                  s.class_id === cs.class_id && s.section_id === cs.section_id
                              )
                            )
                            .map((cs) => cs.label)
                            .join(', ')
                        : 'Select class & section'}
                    </Text>
                    <ChevronDown size={18} color={BrandColors.textSecondary} />
                  </TouchableOpacity>
                  {classDropdownOpen && (
                    <View style={styles.dropdownMenu}>
                      {classSectionOptions.map((cs, idx) => {
                        const active = selectedSections.some(
                          (s) => s.class_id === cs.class_id && s.section_id === cs.section_id
                        );
                        return (
                          <TouchableOpacity
                            key={cs.key}
                            style={[
                              styles.dropdownItem,
                              idx > 0 && styles.dropdownItemBorder,
                              active && styles.dropdownItemActive,
                            ]}
                            onPress={() => toggleClassSection(cs.class_id, cs.section_id)}
                          >
                            <Text
                              style={[
                                styles.dropdownItemText,
                                active && styles.dropdownItemTextActive,
                              ]}
                            >
                              {cs.label}
                            </Text>
                            {active && <Check size={16} color={BrandColors.primary} />}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </View>
              ) : null}

              {formOptions?.subjects?.length ? (
                <View style={{ gap: 6 }}>
                  <Text style={styles.modalLabel}>Subject</Text>
                  <TouchableOpacity
                    style={styles.dropdownTrigger}
                    activeOpacity={0.8}
                    onPress={() => {
                      setSubjectDropdownOpen((prev) => !prev);
                      setClassDropdownOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.dropdownTriggerText,
                        !selectedSubjectId && { color: BrandColors.textMuted },
                      ]}
                      numberOfLines={1}
                    >
                      {formOptions.subjects.find((s) => s.id === selectedSubjectId)?.name ??
                        'Select subject'}
                    </Text>
                    <ChevronDown size={18} color={BrandColors.textSecondary} />
                  </TouchableOpacity>
                  {subjectDropdownOpen && (
                    <View style={styles.dropdownMenu}>
                      {formOptions.subjects.map((sub, idx) => {
                        const active = selectedSubjectId === sub.id;
                        return (
                          <TouchableOpacity
                            key={sub.id}
                            style={[
                              styles.dropdownItem,
                              idx > 0 && styles.dropdownItemBorder,
                              active && styles.dropdownItemActive,
                            ]}
                            onPress={() => {
                              setSelectedSubjectId(sub.id);
                              setSubjectDropdownOpen(false);
                            }}
                          >
                            <Text
                              style={[
                                styles.dropdownItemText,
                                active && styles.dropdownItemTextActive,
                              ]}
                            >
                              {sub.name}
                            </Text>
                            {active && <Check size={16} color={BrandColors.primary} />}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </View>
              ) : null}

              <CustomInput
                label="Assignment Title / Tag"
                placeholder="e.g. Algebra Chapter 4"
                maxLength={120}
                value={assignmentTag}
                onChangeText={setAssignmentTag}
              />

              <CustomInput
                label="Instructions / Body"
                placeholder="Solve Exercise 4.2 questions 1 to 10..."
                multiline
                value={body}
                onChangeText={setBody}
              />

              <CustomInput
                label="Due Date (YYYY-MM-DD)"
                placeholder="2026-12-18"
                value={endDate}
                onChangeText={setEndDate}
              />

              <View style={styles.switchRow}>
                <Text style={styles.modalLabel}>Require Student File Upload</Text>
                <Switch
                  value={studentUploadRequired}
                  onValueChange={setStudentUploadRequired}
                  trackColor={{ false: BrandColors.border, true: BrandColors.primary }}
                />
              </View>

              {studentUploadRequired ? (
                <View style={styles.modalActions}>
                  <View style={{ flex: 1 }}>
                    <CustomInput
                      label="Upload Due Date"
                      placeholder="YYYY-MM-DD"
                      value={uploadDueDate}
                      onChangeText={setUploadDueDate}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <CustomInput
                      label="Max Marks"
                      keyboardType="numeric"
                      placeholder="10"
                      value={maxMarks}
                      onChangeText={setMaxMarks}
                    />
                  </View>
                </View>
              ) : null}

              <View style={{ gap: 6 }}>
                <Text style={styles.modalLabel}>Attachment Files (Optional)</Text>
                <TouchableOpacity style={styles.smallBtn} onPress={handlePickTeacherFiles}>
                  <Upload size={14} color={BrandColors.primary} />
                  <Text style={styles.smallBtnText}>
                    {pickedFiles.length > 0
                      ? `${pickedFiles.length} file(s) selected`
                      : 'Attach PDF / Worksheet'}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <CustomButton
                title="Cancel"
                variant="outline"
                onPress={() => setShowFormModal(false)}
                style={{ flex: 1 }}
              />
              <CustomButton
                title={editingId ? 'Update' : 'Publish'}
                onPress={handleSaveAssignment}
                loading={submittingForm}
                disabled={assignmentTag.trim().length < 2 || body.trim().length < 2}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Teacher Submissions & Grading Modal */}
      <Modal
        visible={Boolean(submissionsAssignment)}
        transparent
        animationType="slide"
        onRequestClose={() => setSubmissionsAssignment(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.cardTop}>
              <Text style={styles.modalTitle}>
                Submissions: {submissionsAssignment?.assignment_tag}
              </Text>
              <TouchableOpacity onPress={() => setSubmissionsAssignment(null)} hitSlop={8}>
                <X size={20} color={BrandColors.textSecondary} />
              </TouchableOpacity>
            </View>

            {loadingSubmissions ? (
              <LoadingSkeleton lines={3} />
            ) : gradingTarget ? (
              <View style={{ gap: Spacing.md }}>
                <Text style={styles.modalLabel}>
                  Grade: {gradingTarget.student_name ?? `${gradingTarget.first_name ?? ''} ${gradingTarget.last_name ?? ''}`.trim()}
                </Text>
                <CustomInput
                  label={`Marks Obtained${
                    submissionsAssignment?.max_marks ? ` (Max ${submissionsAssignment.max_marks})` : ''
                  }`}
                  keyboardType="numeric"
                  placeholder="8.5"
                  value={gradeMarks}
                  onChangeText={setGradeMarks}
                />
                <CustomInput
                  label="Remarks"
                  placeholder="Good work"
                  value={gradeRemarks}
                  onChangeText={setGradeRemarks}
                />
                <View style={styles.modalActions}>
                  <CustomButton
                    title="Back"
                    variant="outline"
                    onPress={() => setGradingTarget(null)}
                    style={{ flex: 1 }}
                  />
                  <CustomButton
                    title="Save Grade"
                    onPress={handleSaveGrade}
                    loading={submittingGrade}
                    disabled={!gradeMarks.trim()}
                    style={{ flex: 1 }}
                  />
                </View>
              </View>
            ) : submissions.length === 0 ? (
              <EmptyState
                title="No submissions yet"
                description="Student uploads will appear here."
              />
            ) : (
              <ScrollView style={{ maxHeight: 360 }} contentContainerStyle={{ gap: Spacing.sm }}>
                {submissions.map((sub) => {
                  const sName =
                    sub.student_name ??
                    ([sub.first_name, sub.last_name].filter(Boolean).join(' ') ||
                      `Student #${sub.student_id}`);
                  return (
                    <View key={sub.id} style={styles.subItemCard}>
                      <View style={styles.cardTop}>
                        <Text style={styles.subItemName}>{sName}</Text>
                        <Text style={styles.metaText}>
                          {sub.marks_obtained != null ? `Marks: ${sub.marks_obtained}` : 'Pending'}
                        </Text>
                      </View>
                      {sub.submitted_at ? (
                        <Text style={styles.metaText}>Submitted: {sub.submitted_at}</Text>
                      ) : null}
                      {sub.attachment_paths?.map((p, idx) => (
                        <TouchableOpacity
                          key={`subf-${idx}`}
                          style={styles.attachChip}
                          onPress={() => handleDownloadAttachment(p)}
                        >
                          <Download size={13} color={BrandColors.primary} />
                          <Text style={styles.attachText}>{p.split('/').pop() || 'File'}</Text>
                        </TouchableOpacity>
                      ))}
                      <TouchableOpacity
                        style={styles.smallBtn}
                        onPress={() => {
                          setGradingTarget(sub);
                          setGradeMarks(sub.marks_obtained != null ? String(sub.marks_obtained) : '');
                          setGradeRemarks(sub.remarks ?? '');
                        }}
                      >
                        <Award size={14} color={BrandColors.primary} />
                        <Text style={styles.smallBtnText}>
                          {sub.marks_obtained != null ? 'Update Grade' : 'Give Marks'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Publish OTP Modal */}
      <Modal
        visible={Boolean(otpTargetId)}
        transparent
        animationType="fade"
        onRequestClose={() => setOtpTargetId(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>OTP Required to Publish</Text>
            <Text style={styles.metaText}>
              Enter the verification OTP to publish this assignment.
            </Text>
            <CustomInput
              label="OTP Code"
              keyboardType="number-pad"
              maxLength={6}
              placeholder="123456"
              value={otpCode}
              onChangeText={setOtpCode}
            />
            <View style={styles.modalActions}>
              <CustomButton
                title="Cancel"
                variant="outline"
                onPress={() => setOtpTargetId(null)}
                style={{ flex: 1 }}
              />
              <CustomButton
                title="Publish"
                onPress={handlePublishOtp}
                loading={submittingOtp}
                disabled={!otpCode.trim()}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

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
  headerAddBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: BrandColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterRow: { flexDirection: 'row', gap: 8 },
  filterChip: {
    backgroundColor: BrandColors.card,
    borderWidth: 1,
    borderColor: BrandColors.border,
    borderRadius: Radius.full,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  filterChipActive: { backgroundColor: BrandColors.primary, borderColor: BrandColors.primary },
  filterText: { fontSize: 12, fontWeight: '600', color: BrandColors.primary },
  filterTextActive: { color: BrandColors.white },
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
  badgeGroup: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  uploadReqBadge: {
    backgroundColor: BrandColors.warningSoft,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: Radius.xs,
  },
  uploadReqText: { fontSize: 9.5, fontWeight: '700', color: BrandColors.warning },
  subjectPill: {
    backgroundColor: BrandColors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  subjectText: { fontSize: 11, fontWeight: '700', color: BrandColors.primary },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.xs },
  statusText: { fontSize: 10, fontWeight: '700' },
  title: { fontSize: 15, fontWeight: '700', color: BrandColors.primary },
  body: { fontSize: 13, color: BrandColors.textSecondary, lineHeight: 19 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, paddingTop: 2 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 12, color: BrandColors.textSecondary },
  attachRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 4 },
  attachChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: BrandColors.primarySoft,
    borderWidth: 1,
    borderColor: '#C5D8F0',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: Radius.sm,
    maxWidth: '100%',
  },
  attachText: { fontSize: 12, fontWeight: '600', color: BrandColors.primary, flexShrink: 1 },
  submissionBox: {
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: BrandColors.divider,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  subStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  subStatusText: { fontSize: 12, fontWeight: '700', color: BrandColors.success },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: BrandColors.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.sm,
  },
  uploadBtnText: { fontSize: 12, fontWeight: '700', color: BrandColors.white },
  teacherActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 4 },
  smallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: BrandColors.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.sm,
    alignSelf: 'flex-start',
  },
  smallBtnText: { fontSize: 12, fontWeight: '600', color: BrandColors.primary },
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
  modalTitle: { ...Typography.h3, color: BrandColors.primary, flex: 1 },
  modalLabel: { ...Typography.label, color: BrandColors.primary },
  detailBody: { fontSize: 14, color: BrandColors.text, lineHeight: 21 },
  noAttachText: { fontSize: 12, color: BrandColors.textMuted, fontStyle: 'italic' },
  mySubCard: {
    backgroundColor: '#F6F9FD',
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 6,
    borderWidth: 1,
    borderColor: BrandColors.divider,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  subItemCard: {
    backgroundColor: '#F8FAFD',
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 6,
    borderWidth: 1,
    borderColor: BrandColors.divider,
  },
  subItemName: { fontSize: 14, fontWeight: '700', color: BrandColors.primary },
  modalActions: { flexDirection: 'row', gap: Spacing.md },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: BrandColors.card,
    borderWidth: 1,
    borderColor: BrandColors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  dropdownTriggerText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: BrandColors.text,
  },
  dropdownMenu: {
    backgroundColor: BrandColors.card,
    borderWidth: 1,
    borderColor: BrandColors.border,
    borderRadius: Radius.md,
    overflow: 'hidden',
    ...Shadows.card,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  dropdownItemBorder: {
    borderTopWidth: 1,
    borderTopColor: BrandColors.divider,
  },
  dropdownItemActive: {
    backgroundColor: BrandColors.primarySoft,
  },
  dropdownItemText: {
    fontSize: 14,
    color: BrandColors.text,
  },
  dropdownItemTextActive: {
    fontWeight: '700',
    color: BrandColors.primary,
  },
});
