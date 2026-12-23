import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { router } from 'expo-router';
import {
  Check,
  CheckSquare,
  ChevronDown,
  Search,
  Square,
  Users,
  X,
} from 'lucide-react-native';
import { AppHeader } from '@/components/ui/AppHeader';
import { CustomButton } from '@/components/ui/CustomButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorView } from '@/components/ui/ErrorView';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { BrandColors, Radius, Shadows, Spacing } from '@/constants/theme';
import { erpApi } from '@/services';
import {
  AcademicClassOption,
  AcademicSectionOption,
  AcademicYearOption,
  SectionShuffleStudent,
} from '@/services/api/erpApiService';
import { useAppStore } from '@/store/useAppStore';

type OpenDropdown = 'year' | 'class' | 'from_section' | 'to_section' | null;

function formatVal(val?: unknown): string {
  if (val === undefined || val === null || String(val).trim() === '') return '-';
  return String(val);
}

export function TeacherSectionShuffleScreen() {
  const unreadNotifications = useAppStore((s) => s.unreadNotifications);

  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingSections, setLoadingSections] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [academicYears, setAcademicYears] = useState<AcademicYearOption[]>([]);
  const [classes, setClasses] = useState<AcademicClassOption[]>([]);
  const [sections, setSections] = useState<AcademicSectionOption[]>([]);
  const [previewTargetSections, setPreviewTargetSections] = useState<AcademicSectionOption[]>([]);

  const [selectedYearId, setSelectedYearId] = useState<number | null>(null);
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);
  const [fromSectionId, setFromSectionId] = useState<number | null>(null);
  const [toSectionId, setToSectionId] = useState<number | null>(null);

  const [openDropdown, setOpenDropdown] = useState<OpenDropdown>(null);

  const [students, setStudents] = useState<SectionShuffleStudent[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [preserveRollNo, setPreserveRollNo] = useState(true);
  const [remarks, setRemarks] = useState('');

  const loadInitialOptions = useCallback(async () => {
    setError(null);
    try {
      const [yearsRes, classesRes] = await Promise.all([
        erpApi.teacher.getAcademicYears(),
        erpApi.teacher.getAcademicClasses(),
      ]);
      setAcademicYears(yearsRes);
      setClasses(classesRes);

      if (yearsRes.length > 0) {
        const current = yearsRes.find((y) => Boolean(y.is_current)) ?? yearsRes[0];
        setSelectedYearId((prev) => prev ?? current.id);
      }
      if (classesRes.length > 0) {
        setSelectedClassId((prev) => prev ?? classesRes[0].id);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Unable to load academic options');
    } finally {
      setLoadingInit(false);
    }
  }, []);

  useEffect(() => {
    loadInitialOptions();
  }, [loadInitialOptions]);

  const loadSectionsForClass = useCallback(async (classId: number) => {
    setLoadingSections(true);
    try {
      const list = await erpApi.teacher.getAcademicSections(classId);
      setSections(list);
      setFromSectionId(list[0]?.id ?? null);
      setToSectionId(list.length > 1 ? list[1].id : null);
      setStudents([]);
      setSelectedStudentIds([]);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Unable to load sections');
      setSections([]);
      setFromSectionId(null);
      setToSectionId(null);
    } finally {
      setLoadingSections(false);
    }
  }, []);

  useEffect(() => {
    if (selectedClassId != null) {
      loadSectionsForClass(selectedClassId);
    }
  }, [selectedClassId, loadSectionsForClass]);

  const loadPreview = useCallback(async () => {
    if (!selectedYearId || !selectedClassId || !fromSectionId) {
      setStudents([]);
      return;
    }
    setLoadingPreview(true);
    setError(null);
    try {
      const res = await erpApi.teacher.previewSectionShuffle({
        academic_year_id: selectedYearId,
        class_id: selectedClassId,
        from_section_id: fromSectionId,
      });
      setStudents(res.students);
      setPreviewTargetSections(res.target_sections);
      setSelectedStudentIds([]);

      const candidateTargets = (
        res.target_sections.length > 0 ? res.target_sections : sections
      ).filter((s) => s.id !== fromSectionId);
      if (candidateTargets.length > 0) {
        setToSectionId((prev) =>
          prev && prev !== fromSectionId && candidateTargets.some((c) => c.id === prev)
            ? prev
            : candidateTargets[0].id
        );
      } else {
        setToSectionId(null);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Unable to preview section students');
      setStudents([]);
    } finally {
      setLoadingPreview(false);
      setRefreshing(false);
    }
  }, [selectedYearId, selectedClassId, fromSectionId, sections]);

  useEffect(() => {
    if (selectedYearId && selectedClassId && fromSectionId) {
      loadPreview();
    }
  }, [selectedYearId, selectedClassId, fromSectionId, loadPreview]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadPreview();
  }, [loadPreview]);

  const targetSectionOptions = useMemo(() => {
    const base = previewTargetSections.length > 0 ? previewTargetSections : sections;
    return base.filter((s) => s.id !== fromSectionId);
  }, [previewTargetSections, sections, fromSectionId]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter((st) => {
      const fullName =
        st.full_name || [st.first_name, st.last_name].filter(Boolean).join(' ') || '';
      return (
        fullName.toLowerCase().includes(q) ||
        String(st.admission_no ?? '').toLowerCase().includes(q) ||
        String(st.roll_no ?? '').toLowerCase().includes(q)
      );
    });
  }, [students, searchQuery]);

  const toggleStudent = (studentId: number) => {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    );
  };

  const allFilteredSelected =
    filteredStudents.length > 0 &&
    filteredStudents.every((s) => selectedStudentIds.includes(s.student_id));

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      const visibleSet = new Set(filteredStudents.map((s) => s.student_id));
      setSelectedStudentIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      const merged = new Set([
        ...selectedStudentIds,
        ...filteredStudents.map((s) => s.student_id),
      ]);
      setSelectedStudentIds(Array.from(merged));
    }
  };

  const handleExecuteShuffle = async () => {
    if (!selectedYearId || !selectedClassId || !fromSectionId || !toSectionId) {
      Alert.alert('Validation', 'Please select Academic Year, Class, From Section, and To Section.');
      return;
    }
    if (fromSectionId === toSectionId) {
      Alert.alert('Validation', 'Source and Target sections must be different.');
      return;
    }
    if (selectedStudentIds.length === 0) {
      Alert.alert('Validation', 'Please select at least one student to move.');
      return;
    }

    setExecuting(true);
    try {
      await erpApi.teacher.executeSectionShuffle({
        academic_year_id: selectedYearId,
        class_id: selectedClassId,
        from_section_id: fromSectionId,
        to_section_id: toSectionId,
        student_ids: selectedStudentIds,
        preserve_roll_no: preserveRollNo,
        remarks: remarks.trim() || undefined,
      });
      Alert.alert(
        'Section Shuffled',
        `Moved ${selectedStudentIds.length} student(s) successfully.`
      );
      setRemarks('');
      setSelectedStudentIds([]);
      await loadPreview();
    } catch (e: unknown) {
      Alert.alert('Shuffle Failed', e instanceof Error ? e.message : 'Unable to execute shuffle');
    } finally {
      setExecuting(false);
    }
  };

  const selectedYearName =
    academicYears.find((y) => y.id === selectedYearId)?.name ?? 'Select Academic Year';
  const selectedClassName =
    classes.find((c) => c.id === selectedClassId)?.name ?? 'Select Class';
  const fromSectionName =
    sections.find((s) => s.id === fromSectionId)?.name ?? 'Select From Section';
  const toSectionName =
    targetSectionOptions.find((s) => s.id === toSectionId)?.name ?? 'Select To Section';

  return (
    <View style={styles.container}>
      <AppHeader
        title="Section Shuffling"
        subtitle="Move students between sections"
        showBack
        onBackPress={() => router.back()}
        unreadCount={unreadNotifications}
        onNotificationPress={() => router.push('/screen/notifications' as never)}
      />

      {loadingInit ? (
        <View style={styles.pad}>
          <LoadingSkeleton lines={4} cardHeight={78} />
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
          {/* Dropdown Selectors Card */}
          <View style={styles.card}>
            <Text style={styles.sectionHeading}>Select Academic Year, Class & Sections</Text>

            {/* Academic Year Dropdown */}
            <Text style={styles.fieldLabel}>Academic Year *</Text>
            <TouchableOpacity
              style={styles.dropdownTrigger}
              onPress={() => setOpenDropdown((p) => (p === 'year' ? null : 'year'))}
            >
              <Text style={styles.dropdownTriggerText}>{selectedYearName}</Text>
              <ChevronDown size={18} color={BrandColors.textSecondary} />
            </TouchableOpacity>
            {openDropdown === 'year' && (
              <View style={styles.dropdownMenu}>
                {academicYears.map((y, idx) => {
                  const active = y.id === selectedYearId;
                  return (
                    <TouchableOpacity
                      key={y.id}
                      style={[
                        styles.dropdownItem,
                        idx > 0 && styles.dropdownItemBorder,
                        active && styles.dropdownItemActive,
                      ]}
                      onPress={() => {
                        setSelectedYearId(y.id);
                        setOpenDropdown(null);
                      }}
                    >
                      <Text
                        style={[
                          styles.dropdownItemText,
                          active && styles.dropdownItemTextActive,
                        ]}
                      >
                        {y.name}
                      </Text>
                      {active && <Check size={16} color={BrandColors.primary} />}
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* Class Dropdown */}
            <Text style={styles.fieldLabel}>Class *</Text>
            <TouchableOpacity
              style={styles.dropdownTrigger}
              onPress={() => setOpenDropdown((p) => (p === 'class' ? null : 'class'))}
            >
              <Text style={styles.dropdownTriggerText}>{selectedClassName}</Text>
              <ChevronDown size={18} color={BrandColors.textSecondary} />
            </TouchableOpacity>
            {openDropdown === 'class' && (
              <View style={styles.dropdownMenu}>
                {classes.map((c, idx) => {
                  const active = c.id === selectedClassId;
                  return (
                    <TouchableOpacity
                      key={c.id}
                      style={[
                        styles.dropdownItem,
                        idx > 0 && styles.dropdownItemBorder,
                        active && styles.dropdownItemActive,
                      ]}
                      onPress={() => {
                        setSelectedClassId(c.id);
                        setOpenDropdown(null);
                      }}
                    >
                      <Text
                        style={[
                          styles.dropdownItemText,
                          active && styles.dropdownItemTextActive,
                        ]}
                      >
                        {c.name}
                      </Text>
                      {active && <Check size={16} color={BrandColors.primary} />}
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* From & To Section Dropdowns */}
            <View style={styles.row2}>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={styles.fieldLabel}>From Section *</Text>
                <TouchableOpacity
                  style={styles.dropdownTrigger}
                  disabled={loadingSections}
                  onPress={() =>
                    setOpenDropdown((p) => (p === 'from_section' ? null : 'from_section'))
                  }
                >
                  <Text style={styles.dropdownTriggerText} numberOfLines={1}>
                    {loadingSections ? 'Loading...' : fromSectionName}
                  </Text>
                  <ChevronDown size={18} color={BrandColors.textSecondary} />
                </TouchableOpacity>
              </View>

              <View style={{ flex: 1, gap: 6 }}>
                <Text style={styles.fieldLabel}>To Section *</Text>
                <TouchableOpacity
                  style={styles.dropdownTrigger}
                  disabled={loadingSections || targetSectionOptions.length === 0}
                  onPress={() =>
                    setOpenDropdown((p) => (p === 'to_section' ? null : 'to_section'))
                  }
                >
                  <Text
                    style={[
                      styles.dropdownTriggerText,
                      !toSectionId && { color: BrandColors.textMuted },
                    ]}
                    numberOfLines={1}
                  >
                    {targetSectionOptions.length === 0 ? 'No other section' : toSectionName}
                  </Text>
                  <ChevronDown size={18} color={BrandColors.textSecondary} />
                </TouchableOpacity>
              </View>
            </View>

            {openDropdown === 'from_section' && (
              <View style={styles.dropdownMenu}>
                {sections.map((s, idx) => {
                  const active = s.id === fromSectionId;
                  return (
                    <TouchableOpacity
                      key={s.id}
                      style={[
                        styles.dropdownItem,
                        idx > 0 && styles.dropdownItemBorder,
                        active && styles.dropdownItemActive,
                      ]}
                      onPress={() => {
                        setFromSectionId(s.id);
                        setOpenDropdown(null);
                      }}
                    >
                      <Text
                        style={[
                          styles.dropdownItemText,
                          active && styles.dropdownItemTextActive,
                        ]}
                      >
                        Section {s.name}
                      </Text>
                      {active && <Check size={16} color={BrandColors.primary} />}
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {openDropdown === 'to_section' && (
              <View style={styles.dropdownMenu}>
                {targetSectionOptions.map((s, idx) => {
                  const active = s.id === toSectionId;
                  return (
                    <TouchableOpacity
                      key={s.id}
                      style={[
                        styles.dropdownItem,
                        idx > 0 && styles.dropdownItemBorder,
                        active && styles.dropdownItemActive,
                      ]}
                      onPress={() => {
                        setToSectionId(s.id);
                        setOpenDropdown(null);
                      }}
                    >
                      <Text
                        style={[
                          styles.dropdownItemText,
                          active && styles.dropdownItemTextActive,
                        ]}
                      >
                        Section {s.name}
                      </Text>
                      {active && <Check size={16} color={BrandColors.primary} />}
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>

          {/* Shuffle Options Card */}
          <View style={styles.card}>
            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.optionTitle}>Preserve Roll Number</Text>
                <Text style={styles.optionSub}>
                  Keep existing roll numbers when moving to target section
                </Text>
              </View>
              <Switch
                value={preserveRollNo}
                onValueChange={setPreserveRollNo}
                trackColor={{ true: BrandColors.primary, false: BrandColors.border }}
              />
            </View>

            <Text style={styles.fieldLabel}>Remarks (Optional)</Text>
            <TextInput
              style={styles.input}
              value={remarks}
              onChangeText={setRemarks}
              placeholder="e.g. Balancing section strength"
              placeholderTextColor={BrandColors.textMuted}
              maxLength={500}
            />
          </View>

          {/* Search & Select All Bar */}
          <View style={styles.searchBox}>
            <Search size={17} color={BrandColors.textMuted} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search student by name, admission no, or roll..."
              placeholderTextColor={BrandColors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <X size={17} color={BrandColors.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.selectionBar}>
            <View style={styles.selectionLeft}>
              <Users size={15} color={BrandColors.primary} />
              <Text style={styles.selectionCountText}>
                {selectedStudentIds.length} of {students.length} selected
              </Text>
            </View>
            {filteredStudents.length > 0 && (
              <TouchableOpacity onPress={toggleSelectAll} style={styles.selectAllBtn}>
                {allFilteredSelected ? (
                  <CheckSquare size={16} color={BrandColors.primary} />
                ) : (
                  <Square size={16} color={BrandColors.textSecondary} />
                )}
                <Text style={styles.selectAllText}>
                  {allFilteredSelected ? 'Clear All' : 'Select All'}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Student List */}
          {loadingPreview ? (
            <LoadingSkeleton lines={3} cardHeight={74} />
          ) : error ? (
            <ErrorView message={error} onRetry={loadPreview} />
          ) : filteredStudents.length === 0 ? (
            <EmptyState
              title="No Students Found"
              description="No active students found in the selected source section."
            />
          ) : (
            <View style={{ gap: 8 }}>
              {filteredStudents.map((st) => {
                const checked = selectedStudentIds.includes(st.student_id);
                const fullName =
                  st.full_name ||
                  [st.first_name, st.last_name].filter(Boolean).join(' ') ||
                  `Student #${st.student_id}`;
                return (
                  <TouchableOpacity
                    key={st.student_id}
                    style={[styles.studentRow, checked && styles.studentRowSelected]}
                    activeOpacity={0.78}
                    onPress={() => toggleStudent(st.student_id)}
                  >
                    {checked ? (
                      <CheckSquare size={20} color={BrandColors.primary} />
                    ) : (
                      <Square size={20} color={BrandColors.textMuted} />
                    )}
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.studentName}>{fullName}</Text>
                      <Text style={styles.studentMeta}>
                        Adm: {formatVal(st.admission_no)} • Roll: {formatVal(st.roll_no)}
                        {st.gender ? ` • ${st.gender}` : ''}
                      </Text>
                      {st.fee_plan_code ? (
                        <Text style={styles.studentSub}>Fee Plan: {st.fee_plan_code}</Text>
                      ) : null}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {/* Execute Button */}
          <View style={{ marginTop: 6 }}>
            <CustomButton
              title={`Move ${selectedStudentIds.length} Student${
                selectedStudentIds.length === 1 ? '' : 's'
              } to Target Section`}
              onPress={handleExecuteShuffle}
              loading={executing}
              disabled={selectedStudentIds.length === 0 || !toSectionId}
            />
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BrandColors.background },
  pad: { padding: Spacing.lg },
  scrollContent: { padding: Spacing.lg, paddingBottom: 36, gap: 12 },
  card: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: BrandColors.border,
    gap: 8,
    ...Shadows.card,
  },
  sectionHeading: { fontSize: 14.5, fontWeight: '700', color: BrandColors.text },
  fieldLabel: { fontSize: 12.5, fontWeight: '600', color: BrandColors.textSecondary, marginTop: 2 },
  row2: { flexDirection: 'row', gap: 10 },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: BrandColors.background,
    borderWidth: 1,
    borderColor: BrandColors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  dropdownTriggerText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: BrandColors.text,
  },
  dropdownMenu: {
    backgroundColor: BrandColors.card,
    borderWidth: 1,
    borderColor: BrandColors.border,
    borderRadius: Radius.md,
    overflow: 'hidden',
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  dropdownItemBorder: { borderTopWidth: 1, borderTopColor: BrandColors.divider },
  dropdownItemActive: { backgroundColor: BrandColors.primarySoft },
  dropdownItemText: { fontSize: 13.5, color: BrandColors.text },
  dropdownItemTextActive: { fontWeight: '700', color: BrandColors.primary },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  optionTitle: { fontSize: 14, fontWeight: '700', color: BrandColors.text },
  optionSub: { fontSize: 12, color: BrandColors.textSecondary, marginTop: 2 },
  input: {
    backgroundColor: BrandColors.background,
    borderWidth: 1,
    borderColor: BrandColors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: BrandColors.text,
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
  searchInput: { flex: 1, fontSize: 13.5, color: BrandColors.text },
  selectionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  selectionLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  selectionCountText: { fontSize: 13, fontWeight: '700', color: BrandColors.primary },
  selectAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  selectAllText: { fontSize: 13, fontWeight: '600', color: BrandColors.primary },
  studentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: 12,
    borderWidth: 1,
    borderColor: BrandColors.border,
    ...Shadows.card,
  },
  studentRowSelected: {
    borderColor: BrandColors.primary,
    backgroundColor: '#f6f9ff',
  },
  studentName: { fontSize: 14.5, fontWeight: '700', color: BrandColors.text },
  studentMeta: { fontSize: 12.5, color: BrandColors.textSecondary },
  studentSub: { fontSize: 12, color: BrandColors.textMuted },
});
