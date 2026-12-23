import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Image,
  Modal,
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
  AlertCircle,
  BookOpen,
  ChevronRight,
  FileText,
  GraduationCap,
  MapPin,
  Phone,
  Search,
  User,
  Users,
  X,
} from 'lucide-react-native';
import { AppHeader } from '@/components/ui/AppHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorView } from '@/components/ui/ErrorView';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { BrandColors, Radius, Shadows, Spacing } from '@/constants/theme';
import { erpApi } from '@/services';
import { TeacherClassStudent, TeacherMappedClass } from '@/services/api/erpApiService';
import { useAppStore } from '@/store/useAppStore';

function formatVal(value?: unknown): string {
  if (value === undefined || value === null || String(value).trim() === '') return '-';
  return String(value);
}

function getInitials(name?: string | null): string {
  const parts = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function InfoRow({
  label,
  value,
  alwaysShow = false,
}: {
  label: string;
  value?: unknown;
  alwaysShow?: boolean;
}) {
  const display = formatVal(value);
  if (!alwaysShow && display === '-') return null;
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoColon}>:</Text>
      <Text style={styles.infoValue}>{display}</Text>
    </View>
  );
}

function DetailSection({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.detailCard}>
      <View style={styles.detailCardHeader}>
        <View style={styles.detailCardIcon}>{icon}</View>
        <Text style={styles.detailCardTitle}>{title}</Text>
      </View>
      <View style={styles.detailCardBody}>{children}</View>
    </View>
  );
}

export function TeacherMyClassesScreen() {
  const unreadNotifications = useAppStore((s) => s.unreadNotifications);

  const [classes, setClasses] = useState<TeacherMappedClass[]>([]);
  const [selectedKey, setSelectedKey] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [students, setStudents] = useState<TeacherClassStudent[]>([]);
  const [loadingClasses, setLoadingClasses] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Full 360 student detail modal state
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedStudentSummary, setSelectedStudentSummary] =
    useState<TeacherClassStudent | null>(null);
  const [studentDetail, setStudentDetail] = useState<Record<string, unknown> | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const selectedClassObj = useMemo(() => {
    if (selectedKey === 'ALL') return null;
    return (
      classes.find((c) => `${c.class_id}:${c.section_id}` === selectedKey) ?? null
    );
  }, [classes, selectedKey]);

  const loadClasses = useCallback(async () => {
    setError(null);
    try {
      const list = await erpApi.teacher.getMyClasses();
      setClasses(list);
      if (list.length === 1) {
        setSelectedKey(`${list[0].class_id}:${list[0].section_id}`);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Unable to load mapped classes');
    } finally {
      setLoadingClasses(false);
    }
  }, []);

  const loadStudents = useCallback(async () => {
    setLoadingStudents(true);
    setError(null);
    try {
      const params: { class_id?: number; section_id?: number; search?: string } = {};
      if (selectedClassObj) {
        params.class_id = selectedClassObj.class_id;
        params.section_id = selectedClassObj.section_id;
      }
      if (debouncedSearch) {
        params.search = debouncedSearch;
      }
      const list = await erpApi.teacher.getMyClassStudents(params);
      setStudents(list);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Unable to load students');
      setStudents([]);
    } finally {
      setLoadingStudents(false);
      setRefreshing(false);
    }
  }, [selectedClassObj, debouncedSearch]);

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  useEffect(() => {
    if (!loadingClasses) {
      loadStudents();
    }
  }, [loadingClasses, loadStudents]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadClasses();
    await loadStudents();
  }, [loadClasses, loadStudents]);

  const handleOpenStudent = async (student: TeacherClassStudent) => {
    setSelectedStudentSummary(student);
    setStudentDetail(null);
    setDetailError(null);
    setDetailModalVisible(true);
    setLoadingDetail(true);
    try {
      const detail = await erpApi.teacher.getMyClassStudentDetail(student.id);
      setStudentDetail(detail);
    } catch (e: unknown) {
      setDetailError(
        e instanceof Error ? e.message : 'Unable to load student profile details'
      );
    } finally {
      setLoadingDetail(false);
    }
  };

  const renderDetailContent = () => {
    if (loadingDetail) {
      return (
        <View style={{ padding: Spacing.lg }}>
          <LoadingSkeleton lines={3} cardHeight={110} />
        </View>
      );
    }

    if (detailError) {
      return (
        <View style={{ padding: Spacing.lg }}>
          <ErrorView
            message={detailError}
            onRetry={() => {
              if (selectedStudentSummary) {
                handleOpenStudent(selectedStudentSummary);
              }
            }}
          />
        </View>
      );
    }

    const detail = studentDetail ?? {};
    const personal =
      (detail.student as Record<string, unknown>) ??
      (detail.personal as Record<string, unknown>) ??
      detail;
    const enrollment =
      (detail.active_enrollment as Record<string, unknown>) ??
      (detail.enrollment as Record<string, unknown>) ??
      {};
    const guardians = Array.isArray(detail.guardians)
      ? (detail.guardians as Array<Record<string, unknown>>)
      : [];
    const addresses = Array.isArray(detail.addresses)
      ? (detail.addresses as Array<Record<string, unknown>>)
      : [];
    const documents = Array.isArray(detail.documents)
      ? (detail.documents as Array<Record<string, unknown>>)
      : [];
    const medical =
      (detail.medical_information as Record<string, unknown>) ??
      (detail.medical as Record<string, unknown>) ??
      null;

    const fullName =
      formatVal(personal.full_name) !== '-'
        ? String(personal.full_name)
        : [personal.first_name, personal.last_name].filter(Boolean).join(' ') ||
          selectedStudentSummary?.full_name ||
          'Student';
    const photoUrl =
      (personal.photo_url as string | null) ?? selectedStudentSummary?.photo_url ?? null;
    const admissionNo =
      personal.admission_no ?? selectedStudentSummary?.admission_no ?? '-';
    const className =
      enrollment.class_name ??
      personal.class_name ??
      selectedStudentSummary?.class_name ??
      '-';
    const sectionName =
      enrollment.section_name ??
      personal.section_name ??
      selectedStudentSummary?.section_name ??
      '-';
    const rollNo =
      enrollment.roll_no ?? personal.roll_no ?? selectedStudentSummary?.roll_no ?? '-';

    return (
      <ScrollView
        contentContainerStyle={{ padding: Spacing.lg, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Student Hero */}
        <View style={styles.modalHero}>
          {photoUrl ? (
            <Image source={{ uri: photoUrl }} style={styles.modalAvatarImg} />
          ) : (
            <View style={styles.modalAvatarFallback}>
              <Text style={styles.modalAvatarText}>{getInitials(fullName)}</Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.modalStudentName}>{fullName}</Text>
            <Text style={styles.modalStudentMeta}>
              {formatVal(className)} - {formatVal(sectionName)} • Roll No: {formatVal(rollNo)}
            </Text>
            <View style={styles.admissionPill}>
              <Text style={styles.admissionPillText}>Adm: {formatVal(admissionNo)}</Text>
            </View>
          </View>
        </View>

        <DetailSection
          title="Personal Information"
          icon={<User size={16} color={BrandColors.primary} />}
        >
          <InfoRow label="Full Name" value={fullName} alwaysShow />
          <InfoRow label="Date of Birth" value={personal.dob} alwaysShow />
          <InfoRow label="Gender" value={personal.gender} alwaysShow />
          <InfoRow label="Blood Group" value={personal.blood_group} alwaysShow />
          <InfoRow label="House" value={personal.house} />
          <InfoRow label="Category" value={personal.category} />
          <InfoRow label="Religion" value={personal.religion} />
          <InfoRow label="Nationality" value={personal.nationality} />
          <InfoRow label="National ID" value={personal.national_id} />
          <InfoRow label="APAAR ID" value={personal.apaar_id} />
          <InfoRow label="UDISE+ PEN" value={personal.udise_pen} />
        </DetailSection>

        <DetailSection
          title="Academic & Enrollment"
          icon={<GraduationCap size={16} color={BrandColors.primary} />}
        >
          <InfoRow label="Admission No." value={admissionNo} alwaysShow />
          <InfoRow label="Class & Section" value={`${className} - ${sectionName}`} alwaysShow />
          <InfoRow label="Roll Number" value={rollNo} alwaysShow />
          <InfoRow
            label="Academic Year"
            value={
              enrollment.academic_year_name ??
              personal.academic_year_name ??
              selectedStudentSummary?.academic_year_name
            }
            alwaysShow
          />
          <InfoRow label="Class Teacher" value={enrollment.class_teacher_name} />
        </DetailSection>

        <DetailSection
          title="Contact & Address"
          icon={<Phone size={16} color={BrandColors.primary} />}
        >
          <InfoRow
            label="Phone"
            value={personal.phone ?? selectedStudentSummary?.phone}
            alwaysShow
          />
          <InfoRow
            label="Email"
            value={personal.email ?? selectedStudentSummary?.email}
            alwaysShow
          />
          {addresses.length > 0 ? (
            addresses.map((addr, idx) => (
              <View key={idx} style={styles.subBlock}>
                <View style={styles.subBlockTitleRow}>
                  <MapPin size={13} color={BrandColors.textSecondary} />
                  <Text style={styles.subBlockTitle}>
                    {formatVal(addr.address_type ?? 'Address')}
                  </Text>
                </View>
                <Text style={styles.subBlockText}>
                  {[addr.address_line1, addr.address_line2, addr.city, addr.state, addr.pincode]
                    .filter(Boolean)
                    .join(', ') || formatVal(addr.full_address)}
                </Text>
              </View>
            ))
          ) : (
            <InfoRow label="Address" value={personal.address} />
          )}
        </DetailSection>

        <DetailSection
          title="Parents / Guardians"
          icon={<Users size={16} color={BrandColors.primary} />}
        >
          {guardians.length > 0 ? (
            guardians.map((g, idx) => (
              <View key={idx} style={[styles.subBlock, idx > 0 && styles.subBlockBorder]}>
                <Text style={styles.subBlockTitle}>
                  {formatVal(g.relation ?? g.guardian_type ?? 'Guardian')}:{' '}
                  {formatVal(g.full_name ?? g.name)}
                </Text>
                <InfoRow label="Phone" value={g.phone ?? g.mobile} alwaysShow />
                <InfoRow label="Email" value={g.email} />
                <InfoRow label="Occupation" value={g.occupation} />
              </View>
            ))
          ) : (
            <>
              <InfoRow
                label="Father Name"
                value={selectedStudentSummary?.father_name}
                alwaysShow
              />
              <InfoRow
                label="Father Phone"
                value={selectedStudentSummary?.father_phone}
                alwaysShow
              />
            </>
          )}
        </DetailSection>

        {medical && Object.keys(medical).length > 0 && (
          <DetailSection
            title="Medical Information"
            icon={<AlertCircle size={16} color={BrandColors.primary} />}
          >
            <InfoRow label="Allergies" value={medical.allergies} />
            <InfoRow label="Conditions" value={medical.medical_conditions ?? medical.conditions} />
            <InfoRow label="Medications" value={medical.medications} />
            <InfoRow label="Doctor / Notes" value={medical.notes ?? medical.emergency_notes} />
          </DetailSection>
        )}

        {documents.length > 0 && (
          <DetailSection
            title="Documents"
            icon={<FileText size={16} color={BrandColors.primary} />}
          >
            {documents.map((doc, idx) => (
              <InfoRow
                key={idx}
                label={formatVal(doc.document_type ?? doc.title ?? `Document ${idx + 1}`)}
                value={doc.document_number ?? doc.status ?? 'Uploaded'}
                alwaysShow
              />
            ))}
          </DetailSection>
        )}
      </ScrollView>
    );
  };

  return (
    <View style={styles.container}>
      <AppHeader
        title="My Classes"
        subtitle="Mapped classes & student directory"
        showBack
        onBackPress={() => router.back()}
        unreadCount={unreadNotifications}
        onNotificationPress={() => router.push('/screen/notifications' as never)}
      />

      {loadingClasses ? (
        <View style={styles.contentPad}>
          <LoadingSkeleton lines={4} cardHeight={82} />
        </View>
      ) : error && classes.length === 0 ? (
        <View style={styles.contentPad}>
          <ErrorView message={error} onRetry={loadClasses} />
        </View>
      ) : classes.length === 0 ? (
        <View style={styles.contentPad}>
          <EmptyState
            title="No Mapped Classes"
            description="No classes or sections are currently allocated to your teacher profile."
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={BrandColors.primary}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          {/* Mapped Class Chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {classes.length > 1 && (
              <TouchableOpacity
                style={[styles.classChip, selectedKey === 'ALL' && styles.classChipActive]}
                onPress={() => setSelectedKey('ALL')}
              >
                <Text
                  style={[
                    styles.classChipText,
                    selectedKey === 'ALL' && styles.classChipTextActive,
                  ]}
                >
                  All Classes ({classes.reduce((acc, c) => acc + (c.student_count ?? 0), 0)})
                </Text>
              </TouchableOpacity>
            )}
            {classes.map((cls) => {
              const key = `${cls.class_id}:${cls.section_id}`;
              const active = selectedKey === key;
              return (
                <TouchableOpacity
                  key={key}
                  style={[styles.classChip, active && styles.classChipActive]}
                  onPress={() => setSelectedKey(key)}
                >
                  <Text
                    style={[
                      styles.classChipText,
                      active && styles.classChipTextActive,
                    ]}
                  >
                    {cls.label || `${cls.class_name} - ${cls.section_name}`} ({cls.student_count})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Selected Class Info Card */}
          {selectedClassObj && (
            <View style={styles.summaryCard}>
              <View style={styles.summaryTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.summaryTitle}>
                    {selectedClassObj.label ||
                      `${selectedClassObj.class_name} - ${selectedClassObj.section_name}`}
                  </Text>
                  <View style={styles.subjectRow}>
                    <BookOpen size={13} color={BrandColors.textSecondary} />
                    <Text style={styles.subjectText}>
                      {selectedClassObj.subjects?.length
                        ? selectedClassObj.subjects.join(', ')
                        : 'Assigned Class'}
                    </Text>
                  </View>
                </View>
                {selectedClassObj.is_class_teacher && (
                  <View style={styles.ctBadge}>
                    <Text style={styles.ctBadgeText}>Class Teacher</Text>
                  </View>
                )}
              </View>
              <View style={styles.summaryFooter}>
                <Users size={14} color={BrandColors.primary} />
                <Text style={styles.summaryCountText}>
                  {selectedClassObj.student_count} Students Enrolled
                </Text>
              </View>
            </View>
          )}

          {/* Search Bar */}
          <View style={styles.searchBox}>
            <Search size={17} color={BrandColors.textMuted} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search by name, admission no, or roll no..."
              placeholderTextColor={BrandColors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              returnKeyType="search"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <X size={17} color={BrandColors.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          {/* Student List */}
          {loadingStudents ? (
            <LoadingSkeleton lines={3} cardHeight={78} />
          ) : error ? (
            <ErrorView message={error} onRetry={loadStudents} />
          ) : students.length === 0 ? (
            <EmptyState
              title="No Students Found"
              description={
                debouncedSearch
                  ? `No students matched "${debouncedSearch}".`
                  : 'No students are enrolled in this mapped class/section.'
              }
            />
          ) : (
            <View style={styles.listWrap}>
              {students.map((student) => {
                const name =
                  student.full_name ||
                  [student.first_name, student.last_name].filter(Boolean).join(' ') ||
                  'Student';
                return (
                  <TouchableOpacity
                    key={student.id}
                    style={styles.studentCard}
                    activeOpacity={0.78}
                    onPress={() => handleOpenStudent(student)}
                  >
                    {student.photo_url ? (
                      <Image source={{ uri: student.photo_url }} style={styles.avatarImg} />
                    ) : (
                      <View style={styles.avatarFallback}>
                        <Text style={styles.avatarText}>{getInitials(name)}</Text>
                      </View>
                    )}

                    <View style={styles.studentInfo}>
                      <Text style={styles.studentName} numberOfLines={1}>
                        {name}
                      </Text>
                      <Text style={styles.studentMeta} numberOfLines={1}>
                        {student.class_name || '-'} - {student.section_name || '-'} • Roll:{' '}
                        {formatVal(student.roll_no)}
                      </Text>
                      <Text style={styles.studentSub} numberOfLines={1}>
                        Adm: {formatVal(student.admission_no)}
                        {student.father_name ? ` • Parent: ${student.father_name}` : ''}
                      </Text>
                    </View>

                    <ChevronRight size={18} color={BrandColors.textMuted} />
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </ScrollView>
      )}

      {/* Full Student 360 Detail Modal */}
      <Modal
        visible={detailModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setDetailModalVisible(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalHeaderTitle}>Student Profile</Text>
            <TouchableOpacity
              onPress={() => setDetailModalVisible(false)}
              style={styles.modalCloseBtn}
            >
              <X size={20} color={BrandColors.text} />
            </TouchableOpacity>
          </View>
          {renderDetailContent()}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BrandColors.background,
  },
  contentPad: {
    padding: Spacing.lg,
    gap: 12,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: 32,
    gap: 12,
  },
  chipsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  classChip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radius.full,
    backgroundColor: BrandColors.card,
    borderWidth: 1,
    borderColor: BrandColors.border,
  },
  classChipActive: {
    backgroundColor: BrandColors.primary,
    borderColor: BrandColors.primary,
  },
  classChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: BrandColors.textSecondary,
  },
  classChipTextActive: {
    color: BrandColors.white,
  },
  summaryCard: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: BrandColors.border,
    gap: 10,
    ...Shadows.card,
  },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: BrandColors.text,
  },
  subjectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  subjectText: {
    fontSize: 13,
    color: BrandColors.textSecondary,
    flex: 1,
  },
  ctBadge: {
    backgroundColor: BrandColors.successSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  ctBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: BrandColors.success,
  },
  summaryFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: BrandColors.divider,
  },
  summaryCountText: {
    fontSize: 13,
    fontWeight: '600',
    color: BrandColors.primary,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: BrandColors.card,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: BrandColors.border,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: BrandColors.text,
  },
  listWrap: {
    gap: 10,
  },
  studentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: 12,
    borderWidth: 1,
    borderColor: BrandColors.border,
    gap: 12,
    ...Shadows.card,
  },
  avatarImg: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: BrandColors.primarySoft,
  },
  avatarFallback: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: BrandColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '700',
    color: BrandColors.primary,
  },
  studentInfo: {
    flex: 1,
    gap: 2,
  },
  studentName: {
    fontSize: 15,
    fontWeight: '700',
    color: BrandColors.text,
  },
  studentMeta: {
    fontSize: 12.5,
    fontWeight: '600',
    color: BrandColors.textSecondary,
  },
  studentSub: {
    fontSize: 12,
    color: BrandColors.textMuted,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: BrandColors.background,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 14,
    backgroundColor: BrandColors.card,
    borderBottomWidth: 1,
    borderBottomColor: BrandColors.border,
  },
  modalHeaderTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: BrandColors.text,
  },
  modalCloseBtn: {
    padding: 6,
    borderRadius: Radius.full,
    backgroundColor: BrandColors.background,
  },
  modalHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: BrandColors.card,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: BrandColors.border,
    marginBottom: 12,
    ...Shadows.card,
  },
  modalAvatarImg: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: BrandColors.primarySoft,
  },
  modalAvatarFallback: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: BrandColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalAvatarText: {
    fontSize: 20,
    fontWeight: '700',
    color: BrandColors.white,
  },
  modalStudentName: {
    fontSize: 17,
    fontWeight: '700',
    color: BrandColors.text,
  },
  modalStudentMeta: {
    fontSize: 13,
    color: BrandColors.textSecondary,
    marginTop: 2,
  },
  admissionPill: {
    alignSelf: 'flex-start',
    marginTop: 6,
    backgroundColor: BrandColors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  admissionPillText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: BrandColors.primary,
  },
  detailCard: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: BrandColors.border,
    marginBottom: 12,
    overflow: 'hidden',
    ...Shadows.card,
  },
  detailCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: BrandColors.divider,
    backgroundColor: '#fafcff',
  },
  detailCardIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: BrandColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: BrandColors.text,
  },
  detailCardBody: {
    padding: Spacing.md,
    gap: 7,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  infoLabel: {
    width: 115,
    fontSize: 12.5,
    color: BrandColors.textSecondary,
    fontWeight: '500',
  },
  infoColon: {
    width: 12,
    fontSize: 12.5,
    color: BrandColors.textSecondary,
  },
  infoValue: {
    flex: 1,
    fontSize: 12.5,
    color: BrandColors.text,
    fontWeight: '600',
  },
  subBlock: {
    gap: 4,
    paddingTop: 4,
  },
  subBlockBorder: {
    marginTop: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: BrandColors.divider,
  },
  subBlockTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  subBlockTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: BrandColors.text,
  },
  subBlockText: {
    fontSize: 12.5,
    color: BrandColors.textSecondary,
    lineHeight: 18,
  },
});
