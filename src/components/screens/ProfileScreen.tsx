import React, { useCallback, useEffect, useState } from 'react';
import {
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import {
  AlertCircle,
  Award,
  BookOpen,
  Briefcase,
  GraduationCap,
  LogOut,
  Phone,
  User,
  Users,
} from 'lucide-react-native';
import { AppHeader } from '@/components/ui/AppHeader';
import { ChildSelector } from '@/components/ui/ChildSelector';
import { CustomButton } from '@/components/ui/CustomButton';
import { ErrorView } from '@/components/ui/ErrorView';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { DATA_SOURCE } from '@/config/environment';
import { BrandColors, Radius, Shadows, Spacing } from '@/constants/theme';
import { erpApi } from '@/services';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';
import { ParentProfile, StudentProfile, TeacherProfile } from '@/types/user';

function formatVal(value?: string | number | null): string {
  if (value === undefined || value === null || String(value).trim() === '') return '-';
  return String(value);
}

function InfoRow({
  label,
  value,
  alwaysShow = false,
}: {
  label: string;
  value?: string | number | null;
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

function SectionCard({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.cardIcon}>{icon}</View>
        <Text style={styles.cardTitle}>{title}</Text>
      </View>
      <View style={styles.cardBody}>{children}</View>
    </View>
  );
}

export function ProfileScreen() {
  const { user, role, children, selectedChildId, switchChild, logout } = useAuthStore();
  const unreadNotifications = useAppStore((s) => s.unreadNotifications);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [student360, setStudent360] = useState<Record<string, unknown> | null>(null);
  const [familyData, setFamilyData] = useState<Record<string, unknown> | null>(null);
  const [teacherScope, setTeacherScope] = useState<Record<string, unknown> | null>(null);
  const [teacherHr, setTeacherHr] = useState<Record<string, unknown> | null>(null);

  const loadProfile = useCallback(async () => {
    setError(null);
    if (DATA_SOURCE === 'MOCK') {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      if (role === 'student') {
        const res = await erpApi.profile.getStudentProfile();
        setStudent360(res);
      } else if (role === 'parent') {
        const [fam, childProf] = await Promise.all([
          erpApi.profile.getParentFamily().catch(() => null),
          selectedChildId
            ? erpApi.profile.getStudentProfile(selectedChildId).catch(() => null)
            : erpApi.profile.getStudentProfile().catch(() => null),
        ]);
        setFamilyData(fam);
        setStudent360(childProf);
      } else if (role === 'teacher') {
        const scope = await erpApi.profile.getTeacherScope();
        setTeacherScope(scope);
        const empId = scope.employee_id ?? (scope.employee as Record<string, unknown>)?.id;
        if (empId) {
          const hr = await erpApi.profile
            .getTeacherHrProfile(String(empId))
            .catch(() => null);
          setTeacherHr(hr);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load profile');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [role, selectedChildId]);

  useEffect(() => {
    setLoading(true);
    loadProfile();
  }, [loadProfile]);

  const handleSelectChild = async (childId: string) => {
    await switchChild(childId);
    if (DATA_SOURCE === 'API') {
      erpApi.parent.selectChild(childId).catch(() => {});
    }
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  // Extract Student 360 fields (handles both root student fields & enrollments[])
  const stuRoot = (student360?.student as Record<string, unknown>) ?? student360 ?? {};
  const enrollmentsList = Array.isArray(student360?.enrollments)
    ? (student360?.enrollments as Record<string, unknown>[])
    : [];
  const activeEnrollment =
    enrollmentsList.find((e) => e.status === 'active') ??
    enrollmentsList[0] ??
    (student360?.enrollment as Record<string, unknown>) ??
    {};

  const guardians = Array.isArray(student360?.guardians)
    ? (student360?.guardians as Record<string, unknown>[])
    : [];
  const addresses = Array.isArray(student360?.addresses)
    ? (student360?.addresses as Record<string, unknown>[])
    : [];
  const attendanceSummary =
    (student360?.attendance_summary as Record<string, unknown>) ?? {};
  const librarySummary = (student360?.library_summary as Record<string, unknown>) ?? {};

  const mockStu = role === 'student' ? (user as StudentProfile | null) : null;
  const mockTch = role === 'teacher' ? (user as TeacherProfile | null) : null;
  const mockPar = role === 'parent' ? (user as ParentProfile | null) : null;

  const fullName =
    stuRoot.first_name || stuRoot.last_name
      ? `${stuRoot.first_name ?? ''} ${stuRoot.last_name ?? ''}`.trim()
      : user?.name ?? 'User';

  const initials =
    fullName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0])
      .join('')
      .toUpperCase() || 'GT';

  const photoUrl =
    typeof stuRoot.photo_url === 'string' && stuRoot.photo_url ? stuRoot.photo_url : null;

  // Guardians breakdown: Father, Mother, and other/Parent
  const fatherGuardian = guardians.find(
    (g) => String(g.relationship ?? '').toLowerCase() === 'father'
  );
  const motherGuardian = guardians.find(
    (g) => String(g.relationship ?? '').toLowerCase() === 'mother'
  );
  const otherGuardians = guardians.filter((g) => {
    const rel = String(g.relationship ?? '').toLowerCase();
    return rel !== 'father' && rel !== 'mother';
  });
  const emergencyGuardian =
    guardians.find((g) => g.is_emergency_contact === 1 || g.is_emergency_contact === true) ??
    guardians.find((g) => g.is_primary === 1 || g.is_primary === true) ??
    guardians[0];

  const primaryAddress =
    addresses.length > 0
      ? [
          addresses[0].address_line1,
          addresses[0].city,
          addresses[0].state,
          addresses[0].postal_code,
        ]
          .filter(Boolean)
          .join(', ')
      : mockStu?.address ?? '';

  const attendancePct =
    attendanceSummary.percentage !== undefined && attendanceSummary.percentage !== null
      ? `${Math.round(Number(attendanceSummary.percentage))}%`
      : mockStu
        ? `${mockStu.attendancePercentage}%`
        : '-';

  const overallGrade = formatVal(student360?.overall_grade as string | null);
  const assignmentsCount =
    student360?.assignments_count !== undefined && student360?.assignments_count !== null
      ? String(student360.assignments_count)
      : '0';
  const libraryCount =
    librarySummary.active_issued !== undefined && librarySummary.active_issued !== null
      ? String(librarySummary.active_issued)
      : '0';

  const allocations = Array.isArray(teacherScope?.allocations)
    ? (teacherScope?.allocations as Record<string, unknown>[])
    : Array.isArray(teacherScope?.classes)
      ? (teacherScope?.classes as Record<string, unknown>[])
      : [];

  return (
    <View style={styles.root}>
      <AppHeader
        title="Profile"
        subtitle={role ? `${role.toUpperCase()} 360°` : undefined}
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
              loadProfile();
            }}
          />
        }
      >
        {/* Hero Card */}
        <View style={styles.heroCard}>
          {photoUrl ? (
            <Image source={{ uri: photoUrl }} style={styles.avatarImg} />
          ) : (
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
          )}
          <Text style={styles.heroName}>{fullName}</Text>
          <View style={styles.roleBadge}>
            <Text style={styles.roleBadgeText}>{(role ?? 'user').toUpperCase()}</Text>
          </View>
          {stuRoot.admission_no ? (
            <Text style={styles.heroSub}>{String(stuRoot.admission_no)}</Text>
          ) : null}
        </View>

        {loading ? (
          <LoadingSkeleton lines={4} />
        ) : error ? (
          <ErrorView message={error} onRetry={loadProfile} />
        ) : (
          <>
            {role === 'parent' ? (
              <>
                <SectionCard
                  title="Parent Details"
                  icon={<Users size={17} color={BrandColors.primary} />}
                >
                  <InfoRow
                    label="Name"
                    value={
                      String(
                        (familyData?.parent as Record<string, unknown>)?.full_name ??
                          mockPar?.name ??
                          ''
                      )
                    }
                    alwaysShow
                  />
                  <InfoRow
                    label="Mobile"
                    value={
                      String(
                        (familyData?.parent as Record<string, unknown>)?.phone ??
                          mockPar?.mobile ??
                          ''
                      )
                    }
                    alwaysShow
                  />
                  <InfoRow
                    label="Email"
                    value={
                      String(
                        (familyData?.parent as Record<string, unknown>)?.email ??
                          mockPar?.email ??
                          ''
                      )
                    }
                    alwaysShow
                  />
                  <InfoRow
                    label="Occupation"
                    value={
                      String(
                        (familyData?.parent as Record<string, unknown>)?.occupation ??
                          mockPar?.occupation ??
                          ''
                      )
                    }
                    alwaysShow
                  />
                </SectionCard>

                <ChildSelector
                  childrenList={children}
                  selectedChildId={selectedChildId}
                  onSelectChild={handleSelectChild}
                />
              </>
            ) : null}

            {(role === 'student' || role === 'parent') && (student360 || mockStu) ? (
              <>
                {/* 1. Personal Information */}
                <SectionCard
                  title="Personal Information"
                  icon={<User size={17} color={BrandColors.primary} />}
                >
                  <InfoRow label="Full Name" value={fullName} alwaysShow />
                  <InfoRow
                    label="Date of Birth"
                    value={String(stuRoot.dob ?? mockStu?.dateOfBirth ?? '')}
                    alwaysShow
                  />
                  <InfoRow label="Gender" value={String(stuRoot.gender ?? '')} alwaysShow />
                  <InfoRow
                    label="Blood Group"
                    value={String(stuRoot.blood_group ?? mockStu?.bloodGroup ?? '')}
                    alwaysShow
                  />
                  <InfoRow
                    label="Nationality"
                    value={String(stuRoot.nationality ?? '')}
                    alwaysShow
                  />
                  <InfoRow label="Category" value={String(stuRoot.category ?? '')} alwaysShow />
                  <InfoRow label="Religion" value={String(stuRoot.religion ?? '')} alwaysShow />
                  <InfoRow
                    label="Aadhaar No."
                    value={String(stuRoot.national_id ?? '')}
                    alwaysShow
                  />
                  <InfoRow label="APAAR ID" value={String(stuRoot.apaar_id ?? '')} alwaysShow />
                  <InfoRow
                    label="UDISE+ PEN"
                    value={String(stuRoot.udise_pen ?? '')}
                    alwaysShow
                  />
                </SectionCard>

                {/* 2. Academic Information */}
                <SectionCard
                  title="Academic Information"
                  icon={<GraduationCap size={17} color={BrandColors.primary} />}
                >
                  <InfoRow
                    label="Admission No."
                    value={String(stuRoot.admission_no ?? mockStu?.admissionNumber ?? '')}
                    alwaysShow
                  />
                  <InfoRow
                    label="Class & Section"
                    value={
                      activeEnrollment.class_name
                        ? `${activeEnrollment.class_name}${
                            activeEnrollment.section_name
                              ? ` - ${activeEnrollment.section_name}`
                              : ''
                          }`
                        : mockStu
                          ? `${mockStu.className} - ${mockStu.section}`
                          : ''
                    }
                    alwaysShow
                  />
                  <InfoRow
                    label="Academic Year"
                    value={String(
                      activeEnrollment.academic_year_name ?? mockStu?.academicYear ?? ''
                    )}
                    alwaysShow
                  />
                  <InfoRow
                    label="Roll No."
                    value={String(activeEnrollment.roll_no ?? mockStu?.rollNumber ?? '')}
                    alwaysShow
                  />
                  <InfoRow label="House" value={String(stuRoot.house ?? mockStu?.house ?? '')} alwaysShow />
                  <InfoRow
                    label="Class Teacher"
                    value={String(student360?.class_teacher_name ?? '')}
                    alwaysShow
                  />
                  <InfoRow
                    label="Fee Plan"
                    value={String(activeEnrollment.fee_plan_code ?? '')}
                    alwaysShow
                  />
                </SectionCard>

                {/* 3. Current Session Summary */}
                <SectionCard
                  title="Current Session Summary"
                  icon={<Award size={17} color={BrandColors.primary} />}
                >
                  <View style={styles.summaryGrid}>
                    <View style={[styles.summaryBox, { backgroundColor: '#F3EEFF' }]}>
                      <Text style={[styles.summaryVal, { color: '#6D28D9' }]}>
                        {attendancePct}
                      </Text>
                      <Text style={styles.summaryLbl}>Attendance</Text>
                    </View>
                    <View style={[styles.summaryBox, { backgroundColor: '#ECFDF5' }]}>
                      <Text style={[styles.summaryVal, { color: '#15803D' }]}>
                        {overallGrade}
                      </Text>
                      <Text style={styles.summaryLbl}>Overall Grade</Text>
                    </View>
                    <View style={[styles.summaryBox, { backgroundColor: '#FFF7ED' }]}>
                      <Text style={[styles.summaryVal, { color: '#C2410C' }]}>
                        {assignmentsCount}
                      </Text>
                      <Text style={styles.summaryLbl}>Assignments</Text>
                    </View>
                    <View style={[styles.summaryBox, { backgroundColor: '#EFF6FF' }]}>
                      <Text style={[styles.summaryVal, { color: '#1D4ED8' }]}>
                        {libraryCount}
                      </Text>
                      <Text style={styles.summaryLbl}>Library Books</Text>
                    </View>
                  </View>
                </SectionCard>

                {/* 4. Contact Information */}
                <SectionCard
                  title="Contact Information"
                  icon={<Phone size={17} color={BrandColors.primary} />}
                >
                  <InfoRow
                    label="Student Mobile"
                    value={String(stuRoot.phone ?? mockStu?.mobile ?? '')}
                    alwaysShow
                  />
                  <InfoRow
                    label="Email"
                    value={String(stuRoot.email ?? mockStu?.email ?? '')}
                    alwaysShow
                  />
                  <InfoRow label="Address" value={primaryAddress} alwaysShow />
                </SectionCard>

                {/* 5. Parents / Guardian Details */}
                <SectionCard
                  title="Parents / Guardian Details"
                  icon={<Users size={17} color={BrandColors.primary} />}
                >
                  <View style={styles.guardianBlock}>
                    <View style={[styles.guardianBadge, { backgroundColor: '#DBEAFE' }]}>
                      <Text style={[styles.guardianBadgeText, { color: '#1D4ED8' }]}>F</Text>
                    </View>
                    <View style={styles.guardianInfo}>
                      <InfoRow
                        label="Father"
                        value={String(fatherGuardian?.full_name ?? mockStu?.fatherName ?? '')}
                        alwaysShow
                      />
                      <InfoRow label="Mobile" value={String(fatherGuardian?.phone ?? '')} alwaysShow />
                      <InfoRow label="Email" value={String(fatherGuardian?.email ?? '')} alwaysShow />
                      <InfoRow
                        label="Occupation"
                        value={String(fatherGuardian?.occupation ?? '')}
                        alwaysShow
                      />
                    </View>
                  </View>

                  <View style={styles.divider} />

                  <View style={styles.guardianBlock}>
                    <View style={[styles.guardianBadge, { backgroundColor: '#FCE7F3' }]}>
                      <Text style={[styles.guardianBadgeText, { color: '#BE185D' }]}>M</Text>
                    </View>
                    <View style={styles.guardianInfo}>
                      <InfoRow
                        label="Mother"
                        value={String(motherGuardian?.full_name ?? mockStu?.motherName ?? '')}
                        alwaysShow
                      />
                      <InfoRow label="Mobile" value={String(motherGuardian?.phone ?? '')} alwaysShow />
                      <InfoRow label="Email" value={String(motherGuardian?.email ?? '')} alwaysShow />
                      <InfoRow
                        label="Occupation"
                        value={String(motherGuardian?.occupation ?? '')}
                        alwaysShow
                      />
                    </View>
                  </View>

                  {otherGuardians.map((g, idx) => {
                    const gName = String(g.full_name ?? '');
                    const gInitials =
                      gName
                        .split(' ')
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((p) => p[0])
                        .join('')
                        .toUpperCase() || 'G';
                    const relLabel = String(g.relationship ?? 'Parent');
                    const capitalizedRel =
                      relLabel.charAt(0).toUpperCase() + relLabel.slice(1);
                    return (
                      <React.Fragment key={String(g.id ?? idx)}>
                        <View style={styles.divider} />
                        <View style={styles.guardianBlock}>
                          <View style={[styles.guardianBadge, { backgroundColor: '#E0E7FF' }]}>
                            <Text style={[styles.guardianBadgeText, { color: '#3730A3' }]}>
                              {gInitials}
                            </Text>
                          </View>
                          <View style={styles.guardianInfo}>
                            <InfoRow label={capitalizedRel} value={gName} alwaysShow />
                            <InfoRow label="Mobile" value={String(g.phone ?? '')} alwaysShow />
                            <InfoRow label="Email" value={String(g.email ?? '')} alwaysShow />
                          </View>
                        </View>
                      </React.Fragment>
                    );
                  })}
                </SectionCard>

                {/* 6. Emergency Contact */}
                <SectionCard
                  title="Emergency Contact"
                  icon={<AlertCircle size={17} color={BrandColors.primary} />}
                >
                  <InfoRow
                    label="Name"
                    value={
                      emergencyGuardian
                        ? `${emergencyGuardian.full_name ?? ''} (${
                            String(emergencyGuardian.relationship ?? 'Parent')
                              .charAt(0)
                              .toUpperCase() +
                            String(emergencyGuardian.relationship ?? 'Parent').slice(1)
                          })`
                        : ''
                    }
                    alwaysShow
                  />
                  <InfoRow
                    label="Mobile"
                    value={String(emergencyGuardian?.phone ?? '')}
                    alwaysShow
                  />
                </SectionCard>
              </>
            ) : null}

            {/* Teacher 360 & Scope */}
            {role === 'teacher' ? (
              <>
                <SectionCard
                  title="Employment & HR Details"
                  icon={<Briefcase size={17} color={BrandColors.primary} />}
                >
                  <InfoRow
                    label="Employee ID"
                    value={String(
                      teacherScope?.employee_code ??
                        teacherScope?.employee_id ??
                        mockTch?.employeeId ??
                        ''
                    )}
                    alwaysShow
                  />
                  <InfoRow
                    label="Designation"
                    value={String(
                      (teacherHr?.designation_name as string) ??
                        teacherScope?.designation ??
                        mockTch?.designation ??
                        ''
                    )}
                    alwaysShow
                  />
                  <InfoRow
                    label="Department"
                    value={String(
                      (teacherHr?.department_name as string) ??
                        teacherScope?.department ??
                        mockTch?.department ??
                        ''
                    )}
                    alwaysShow
                  />
                  <InfoRow
                    label="Qualification"
                    value={String(teacherHr?.qualification ?? mockTch?.qualification ?? '')}
                    alwaysShow
                  />
                  <InfoRow
                    label="Joining Date"
                    value={String(teacherHr?.joining_date ?? mockTch?.joiningDate ?? '')}
                    alwaysShow
                  />
                </SectionCard>

                <SectionCard
                  title="Assigned Teaching Scope"
                  icon={<BookOpen size={17} color={BrandColors.primary} />}
                >
                  {allocations.length > 0 ? (
                    allocations.map((al, idx) => (
                      <InfoRow
                        key={String(al.id ?? idx)}
                        label={`${al.class_name ?? 'Class'}${
                          al.section_name ? `-${al.section_name}` : ''
                        }`}
                        value={String(
                          al.subject_name ??
                            (al.is_class_teacher ? 'Class Teacher' : 'Assigned')
                        )}
                      />
                    ))
                  ) : mockTch ? (
                    <>
                      <InfoRow label="Classes" value={mockTch.assignedClasses.join(', ')} />
                      <InfoRow label="Subjects" value={mockTch.subjects.join(', ')} />
                    </>
                  ) : (
                    <Text style={styles.emptyMeta}>No class allocations found</Text>
                  )}
                </SectionCard>
              </>
            ) : null}

            <CustomButton
              title="Logout"
              variant="danger"
              onPress={handleLogout}
              icon={<LogOut size={18} color={BrandColors.white} />}
            />
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BrandColors.background },
  scroll: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xxxl },
  heroCard: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: BrandColors.divider,
    ...Shadows.card,
  },
  avatarCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: BrandColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  avatarImg: {
    width: 76,
    height: 76,
    borderRadius: 38,
    marginBottom: 4,
  },
  avatarText: { fontSize: 24, fontWeight: '800', color: BrandColors.white },
  heroName: { fontSize: 20, fontWeight: '800', color: BrandColors.primary, textAlign: 'center' },
  roleBadge: {
    backgroundColor: BrandColors.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  roleBadgeText: { fontSize: 11, fontWeight: '700', color: BrandColors.primary },
  heroSub: { fontSize: 12.5, color: BrandColors.textSecondary, textAlign: 'center' },
  card: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: BrandColors.divider,
    ...Shadows.card,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: BrandColors.divider,
    paddingBottom: 8,
  },
  cardIcon: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: BrandColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: BrandColors.primary },
  cardBody: { gap: 8 },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  infoLabel: { fontSize: 12.5, color: BrandColors.textSecondary, width: 112 },
  infoColon: { fontSize: 12.5, color: BrandColors.textSecondary },
  infoValue: {
    fontSize: 12.5,
    fontWeight: '600',
    color: BrandColors.primary,
    flex: 1,
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  summaryBox: {
    width: '48%',
    borderRadius: Radius.md,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: 'center',
    gap: 3,
  },
  summaryVal: { fontSize: 20, fontWeight: '800' },
  summaryLbl: { fontSize: 11.5, fontWeight: '600', color: BrandColors.textSecondary },
  guardianBlock: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  guardianBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  guardianBadgeText: { fontSize: 13, fontWeight: '700' },
  guardianInfo: { flex: 1, gap: 6 },
  divider: { height: 1, backgroundColor: BrandColors.divider, marginVertical: 4 },
  emptyMeta: { fontSize: 12.5, color: BrandColors.textMuted, fontStyle: 'italic' },
});
