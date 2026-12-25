import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Fingerprint,
  LogIn,
  LogOut,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  Umbrella,
  X,
  XCircle,
} from 'lucide-react-native';
import { GeofenceMapView } from '@/components/attendance/GeofenceMapView';
import { AppHeader } from '@/components/ui/AppHeader';
import { SuccessModal } from '@/components/ui/ConfirmationModal';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorView } from '@/components/ui/ErrorView';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { BrandColors, Radius, Shadows, Spacing } from '@/constants/theme';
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

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const STATUS_OPTIONS = [
  { key: 'all', label: 'All statuses' },
  { key: 'present', label: 'Present' },
  { key: 'absent', label: 'Absent' },
  { key: 'late', label: 'Late' },
  { key: 'half_day', label: 'Half Day' },
  { key: 'on_leave', label: 'Leave' },
  { key: 'holiday', label: 'Holiday' },
];

const STATUS_COLORS: Record<string, { bg: string; fg: string; bar: string; label: string }> = {
  present: { bg: '#E8F7EF', fg: '#15803D', bar: '#16A34A', label: 'Present' },
  absent: { bg: '#FDECEC', fg: '#DC2626', bar: '#EF4444', label: 'Absent' },
  late: { bg: '#FEF4E6', fg: '#D97706', bar: '#F59E0B', label: 'Late' },
  half_day: { bg: '#FEF4E6', fg: '#D97706', bar: '#F59E0B', label: 'Half Day' },
  on_leave: { bg: '#F3E8FF', fg: '#7E22CE', bar: '#9333EA', label: 'Leave' },
  leave: { bg: '#F3E8FF', fg: '#7E22CE', bar: '#9333EA', label: 'Leave' },
  holiday: { bg: '#F1F5F9', fg: '#475569', bar: '#94A3B8', label: 'Holiday' },
};

function formatDateHeading(dateStr?: unknown): string {
  if (!dateStr) return '-';
  const raw = String(dateStr).slice(0, 10);
  const [y, m, d] = raw.split('-').map(Number);
  if (!y || !m || !d) return raw;
  const dt = new Date(y, m - 1, d);
  return `${d} ${SHORT_MONTHS[m - 1] ?? ''} · ${WEEKDAYS[dt.getDay()] ?? ''}`;
}

function formatTimeShort(ts?: unknown): string {
  if (!ts) return '--:--';
  const s = String(ts).trim();
  if (!s) return '--:--';
  const timePart = s.includes(' ') ? s.split(' ')[1] : s.includes('T') ? s.split('T')[1] : s;
  return timePart ? timePart.slice(0, 5) : '--:--';
}

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function TeacherSelfAttendanceScreen() {
  const unreadNotifications = useAppStore((s) => s.unreadNotifications);

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [monthIndex, setMonthIndex] = useState(now.getMonth());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [geofence, setGeofence] = useState<Record<string, unknown> | null>(null);
  const [todayInfo, setTodayInfo] = useState<Record<string, unknown> | null>(null);
  const [summary, setSummary] = useState<Record<string, unknown> | null>(null);
  const [records, setRecords] = useState<Record<string, unknown>[]>([]);

  // Filters
  const [statusFilter, setStatusFilter] = useState('all');
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Geofence Map Modal
  const [mapModalVisible, setMapModalVisible] = useState(false);
  const [mapMode, setMapMode] = useState<'check_in' | 'check_out'>('check_in');
  const [userLat, setUserLat] = useState<number | null>(null);
  const [userLng, setUserLng] = useState<number | null>(null);
  const [locLoading, setLocLoading] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const [submittingPunch, setSubmittingPunch] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const res = await erpApi.attendance.getTeacherMyAttendance({
        year,
        month: monthIndex + 1,
      });
      setGeofence((res.geofence as Record<string, unknown>) ?? null);
      setTodayInfo((res.today as Record<string, unknown>) ?? null);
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

  const handlePrevMonth = () => {
    if (monthIndex === 0) {
      setYear((y) => y - 1);
      setMonthIndex(11);
    } else {
      setMonthIndex((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (monthIndex === 11) {
      setYear((y) => y + 1);
      setMonthIndex(0);
    } else {
      setMonthIndex((m) => m + 1);
    }
  };

  const fetchDeviceLocation = useCallback(async () => {
    setLocLoading(true);
    setLocError(null);
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.geolocation) {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 12000,
          });
        });
        setUserLat(pos.coords.latitude);
        setUserLng(pos.coords.longitude);
        return;
      }

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocError('Location permission denied. Enable GPS permission to mark attendance.');
        return;
      }
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      setUserLat(loc.coords.latitude);
      setUserLng(loc.coords.longitude);
    } catch (e: unknown) {
      setLocError(
        e instanceof Error ? e.message : 'Unable to get your current GPS location.'
      );
    } finally {
      setLocLoading(false);
    }
  }, []);

  const openMarkAttendanceMap = (mode: 'check_in' | 'check_out') => {
    setMapMode(mode);
    setMapModalVisible(true);
    fetchDeviceLocation();
  };

  const schoolLat = Number(geofence?.latitude ?? 0);
  const schoolLng = Number(geofence?.longitude ?? 0);
  const radiusMeters = Number(geofence?.radius_meters ?? 150);
  const schoolLabel = String(geofence?.school_label ?? 'School Campus');
  const cutoffTime = String(geofence?.cutoff_time ?? '08:30:00');
  const geofenceEnabled = geofence?.enabled !== false;

  const liveDistanceMeters = useMemo(() => {
    if (userLat == null || userLng == null || !schoolLat || !schoolLng) return null;
    return Math.round(haversineMeters(userLat, userLng, schoolLat, schoolLng));
  }, [userLat, userLng, schoolLat, schoolLng]);

  const insideRadius =
    liveDistanceMeters != null ? liveDistanceMeters <= radiusMeters : false;

  const handleSubmitPunch = async () => {
    if (userLat == null || userLng == null) {
      Alert.alert('Location Required', 'Please wait for GPS location or tap refresh.');
      return;
    }
    setSubmittingPunch(true);
    try {
      if (mapMode === 'check_in') {
        const res = await erpApi.attendance.teacherMyCheckIn({
          latitude: userLat,
          longitude: userLng,
        });
        setMapModalVisible(false);
        setSuccessMsg(
          `Checked in at ${formatTimeShort(res.check_in_at)} (${String(res.status ?? 'present').toUpperCase()})`
        );
      } else {
        const res = await erpApi.attendance.teacherMyCheckOut({
          latitude: userLat,
          longitude: userLng,
        });
        setMapModalVisible(false);
        setSuccessMsg(
          `Checked out at ${formatTimeShort(res.check_out_at)} • Working Hours: ${String(
            res.working_hours ?? '-'
          )}`
        );
      }
      loadData();
    } catch (e: unknown) {
      Alert.alert(
        mapMode === 'check_in' ? 'Check-In Failed' : 'Check-Out Failed',
        e instanceof Error ? e.message : 'Unable to mark attendance.'
      );
    } finally {
      setSubmittingPunch(false);
    }
  };

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((rec) => {
      const st = String(rec.status ?? '').toLowerCase();
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      const dateStr = String(rec.attendance_date ?? '').toLowerCase();
      const heading = formatDateHeading(rec.attendance_date).toLowerCase();
      return dateStr.includes(q) || heading.includes(q) || st.includes(q);
    });
  }, [records, statusFilter, searchQuery]);

  const canCheckIn = Boolean(todayInfo?.can_check_in);
  const canCheckOut = Boolean(todayInfo?.can_check_out);
  const todayRecord = (todayInfo?.record as Record<string, unknown> | null) ?? null;

  return (
    <View style={styles.root}>
      <AppHeader
        title="My Attendance"
        showBack
        onBackPress={() => router.back()}
        unreadCount={unreadNotifications}
        onNotificationPress={() => router.push('/screen/notifications' as never)}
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
            tintColor={BrandColors.primary}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Month & Cutoff Card */}
        <View style={styles.monthCard}>
          <View style={styles.monthIconWrap}>
            <Calendar size={18} color={BrandColors.success} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.monthTitle}>
              {MONTH_NAMES[monthIndex]} {year}
            </Text>
            <Text style={styles.cutoffText}>Cutoff {cutoffTime}</Text>
          </View>
          <View style={styles.monthArrows}>
            <TouchableOpacity style={styles.arrowBtn} onPress={handlePrevMonth}>
              <ChevronLeft size={18} color={BrandColors.primary} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.arrowBtn} onPress={handleNextMonth}>
              <ChevronRight size={18} color={BrandColors.primary} />
            </TouchableOpacity>
          </View>
        </View>

        {loading ? (
          <LoadingSkeleton lines={4} cardHeight={84} />
        ) : error ? (
          <ErrorView message={error} onRetry={loadData} />
        ) : (
          <>
            {/* Monthly Summary 6-box Grid */}
            {summary ? (
              <View style={{ gap: 10 }}>
                <View style={styles.summaryHeader}>
                  <Text style={styles.sectionTitle}>Monthly Summary</Text>
                  <Text style={styles.totalDaysText}>
                    {String(summary.total_days ?? 0)} days ({String(summary.attendance_percentage ?? 0)}%)
                  </Text>
                </View>

                <View style={styles.summaryGrid}>
                  <View style={styles.summaryBox}>
                    <View style={[styles.summaryIcon, { backgroundColor: '#E8F7EF' }]}>
                      <CheckCircle2 size={15} color="#16A34A" />
                    </View>
                    <View>
                      <Text style={styles.summaryVal}>{String(summary.present_days ?? 0)}</Text>
                      <Text style={styles.summaryLbl}>Present</Text>
                    </View>
                  </View>

                  <View style={styles.summaryBox}>
                    <View style={[styles.summaryIcon, { backgroundColor: '#E8EFF8' }]}>
                      <Clock size={15} color={BrandColors.primary} />
                    </View>
                    <View>
                      <Text style={styles.summaryVal}>{String(summary.on_time_days ?? 0)}</Text>
                      <Text style={styles.summaryLbl}>On Time</Text>
                    </View>
                  </View>

                  <View style={styles.summaryBox}>
                    <View style={[styles.summaryIcon, { backgroundColor: '#FEF4E6' }]}>
                      <Clock size={15} color="#D97706" />
                    </View>
                    <View>
                      <Text style={styles.summaryVal}>{String(summary.late_days ?? 0)}</Text>
                      <Text style={styles.summaryLbl}>Late</Text>
                    </View>
                  </View>

                  <View style={styles.summaryBox}>
                    <View style={[styles.summaryIcon, { backgroundColor: '#FDECEC' }]}>
                      <XCircle size={15} color="#DC2626" />
                    </View>
                    <View>
                      <Text style={styles.summaryVal}>{String(summary.absent_days ?? 0)}</Text>
                      <Text style={styles.summaryLbl}>Absent</Text>
                    </View>
                  </View>

                  <View style={styles.summaryBox}>
                    <View style={[styles.summaryIcon, { backgroundColor: '#F3E8FF' }]}>
                      <Umbrella size={15} color="#7E22CE" />
                    </View>
                    <View>
                      <Text style={styles.summaryVal}>{String(summary.leave_days ?? 0)}</Text>
                      <Text style={styles.summaryLbl}>Leave</Text>
                    </View>
                  </View>

                  <View style={styles.summaryBox}>
                    <View style={[styles.summaryIcon, { backgroundColor: '#E0F2FE' }]}>
                      <ShieldCheck size={15} color="#0284C7" />
                    </View>
                    <View>
                      <Text style={styles.summaryVal}>{String(summary.half_day_days ?? 0)}</Text>
                      <Text style={styles.summaryLbl}>Half Day</Text>
                    </View>
                  </View>
                </View>
              </View>
            ) : null}

            {/* Filter & Search Row */}
            <View style={styles.filterSearchRow}>
              <TouchableOpacity
                style={styles.statusSelectBtn}
                onPress={() => setStatusDropdownOpen((p) => !p)}
              >
                <Text style={styles.statusSelectText} numberOfLines={1}>
                  {STATUS_OPTIONS.find((o) => o.key === statusFilter)?.label ?? 'All statuses'}
                </Text>
                <ChevronDown size={16} color={BrandColors.textSecondary} />
              </TouchableOpacity>

              <View style={styles.searchBox}>
                <Search size={15} color={BrandColors.textMuted} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search date or status"
                  placeholderTextColor={BrandColors.textMuted}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
                {searchQuery ? (
                  <TouchableOpacity onPress={() => setSearchQuery('')}>
                    <X size={14} color={BrandColors.textMuted} />
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>

            {statusDropdownOpen ? (
              <View style={styles.dropdownMenu}>
                {STATUS_OPTIONS.map((opt, idx) => {
                  const active = statusFilter === opt.key;
                  return (
                    <TouchableOpacity
                      key={opt.key}
                      style={[
                        styles.dropdownItem,
                        idx > 0 && styles.dropdownItemBorder,
                        active && styles.dropdownItemActive,
                      ]}
                      onPress={() => {
                        setStatusFilter(opt.key);
                        setStatusDropdownOpen(false);
                      }}
                    >
                      <Text
                        style={[
                          styles.dropdownItemText,
                          active && { fontWeight: '700', color: BrandColors.primary },
                        ]}
                      >
                        {opt.label}
                      </Text>
                      {active ? <Check size={15} color={BrandColors.primary} /> : null}
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : null}

            {/* Daily Records */}
            <Text style={styles.sectionTitle}>Daily Records</Text>

            {filteredRecords.length === 0 ? (
              <EmptyState
                title="No attendance records"
                description="No attendance logs found for this month or filter."
              />
            ) : (
              filteredRecords.map((rec, idx) => {
                const statusKey = String(rec.status ?? 'present').toLowerCase();
                const sc = STATUS_COLORS[statusKey] ?? {
                  bg: BrandColors.primarySoft,
                  fg: BrandColors.primary,
                  bar: BrandColors.primary,
                  label: statusKey.replace('_', ' '),
                };
                return (
                  <View key={String(rec.id ?? idx)} style={styles.recordCard}>
                    <View style={[styles.recordAccentBar, { backgroundColor: sc.bar }]} />
                    <View style={styles.recordBody}>
                      <View style={styles.recordTop}>
                        <Text style={styles.recordDateText}>
                          {formatDateHeading(rec.attendance_date)}
                        </Text>
                        <View style={[styles.statusBadge, { backgroundColor: sc.bg }]}>
                          <Text style={[styles.statusBadgeText, { color: sc.fg }]}>
                            {sc.label}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.timeBoxesRow}>
                        <View style={styles.timeBox}>
                          <LogIn size={13} color="#16A34A" />
                          <View>
                            <Text style={styles.timeBoxLbl}>In</Text>
                            <Text style={styles.timeBoxVal}>
                              {formatTimeShort(rec.check_in_at)}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.timeBox}>
                          <LogOut size={13} color="#DC2626" />
                          <View>
                            <Text style={styles.timeBoxLbl}>Out</Text>
                            <Text style={styles.timeBoxVal}>
                              {formatTimeShort(rec.check_out_at)}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.timeBox}>
                          <Clock size={13} color="#D97706" />
                          <View>
                            <Text style={styles.timeBoxLbl}>Hrs</Text>
                            <Text style={styles.timeBoxVal}>
                              {rec.working_hours ? String(rec.working_hours) : '--:--'}
                            </Text>
                          </View>
                        </View>
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </>
        )}
      </ScrollView>

      {/* Sticky Bottom Check-In / Check-Out CTA */}
      {!loading && !error && geofenceEnabled ? (
        <View style={styles.stickyFooter}>
          {canCheckIn ? (
            <TouchableOpacity
              style={styles.markAttendanceBtn}
              activeOpacity={0.85}
              onPress={() => openMarkAttendanceMap('check_in')}
            >
              <Fingerprint size={20} color={BrandColors.white} />
              <Text style={styles.markAttendanceText}>Mark Attendance</Text>
            </TouchableOpacity>
          ) : canCheckOut ? (
            <TouchableOpacity
              style={[styles.markAttendanceBtn, { backgroundColor: BrandColors.primary }]}
              activeOpacity={0.85}
              onPress={() => openMarkAttendanceMap('check_out')}
            >
              <LogOut size={19} color={BrandColors.white} />
              <Text style={styles.markAttendanceText}>Check Out</Text>
            </TouchableOpacity>
          ) : todayRecord?.check_out_at ? (
            <View style={styles.completedBanner}>
              <CheckCircle2 size={16} color={BrandColors.success} />
              <Text style={styles.completedText}>
                Checked out today • Working Hours: {String(todayRecord.working_hours ?? '--:--')}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Geofence Map Modal */}
      <Modal
        visible={mapModalVisible}
        animationType="slide"
        onRequestClose={() => setMapModalVisible(false)}
      >
        <View style={styles.mapModalRoot}>
          <View style={styles.mapHeader}>
            <TouchableOpacity
              onPress={() => setMapModalVisible(false)}
              style={styles.mapBackBtn}
            >
              <ArrowLeft size={20} color={BrandColors.text} />
            </TouchableOpacity>
            <Text style={styles.mapHeaderTitle}>
              {mapMode === 'check_in' ? 'Mark Attendance' : 'Check Out'}
            </Text>
            <TouchableOpacity onPress={fetchDeviceLocation} style={styles.mapBackBtn}>
              <RefreshCw size={18} color={BrandColors.primary} />
            </TouchableOpacity>
          </View>

          <View style={styles.mapContainer}>
            {schoolLat && schoolLng ? (
              <GeofenceMapView
                schoolLat={schoolLat}
                schoolLng={schoolLng}
                schoolLabel={schoolLabel}
                radiusMeters={radiusMeters}
                userLat={userLat}
                userLng={userLng}
                insideRadius={insideRadius}
              />
            ) : (
              <View style={styles.mapFallback}>
                <MapPin size={32} color={BrandColors.textMuted} />
                <Text style={styles.mapFallbackText}>
                  School geofence coordinates are not configured.
                </Text>
              </View>
            )}

            {/* Floating Live GPS Distance Card */}
            <View style={styles.distanceCard}>
              {locLoading ? (
                <View style={styles.distanceRow}>
                  <ActivityIndicator size="small" color={BrandColors.primary} />
                  <Text style={styles.distanceText}>Reading live GPS location...</Text>
                </View>
              ) : locError ? (
                <Text style={[styles.distanceText, { color: BrandColors.danger }]}>{locError}</Text>
              ) : liveDistanceMeters != null ? (
                <View style={styles.distanceRow}>
                  <View
                    style={[
                      styles.distanceDot,
                      { backgroundColor: insideRadius ? '#16A34A' : '#EF4444' },
                    ]}
                  />
                  <Text style={styles.distanceText}>
                    {liveDistanceMeters}m from {schoolLabel} (Allowed: {radiusMeters}m)
                  </Text>
                </View>
              ) : (
                <Text style={styles.distanceText}>Tap refresh to get GPS location</Text>
              )}
            </View>

            {/* Bottom Check-In / Check-Out Button */}
            <View style={styles.mapFooter}>
              <TouchableOpacity
                style={[
                  styles.punchBtn,
                  (submittingPunch || locLoading) && { opacity: 0.7 },
                ]}
                activeOpacity={0.85}
                disabled={submittingPunch || locLoading}
                onPress={handleSubmitPunch}
              >
                {submittingPunch ? (
                  <ActivityIndicator size="small" color={BrandColors.white} />
                ) : (
                  <LogIn size={18} color={BrandColors.white} />
                )}
                <Text style={styles.punchBtnText}>
                  {submittingPunch
                    ? 'Submitting...'
                    : mapMode === 'check_in'
                      ? 'Check In'
                      : 'Check Out'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <SuccessModal
        visible={Boolean(successMsg)}
        title="Attendance Recorded"
        message={successMsg ?? ''}
        onClose={() => setSuccessMsg(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BrandColors.background },
  scroll: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: 96 },
  monthCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: BrandColors.border,
    ...Shadows.card,
  },
  monthIconWrap: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    backgroundColor: '#E8F7EF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitle: { fontSize: 15, fontWeight: '700', color: BrandColors.primary },
  cutoffText: { fontSize: 12, color: BrandColors.textSecondary, marginTop: 2 },
  monthArrows: { flexDirection: 'row', gap: 6 },
  arrowBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.sm,
    backgroundColor: BrandColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: BrandColors.primary },
  totalDaysText: { fontSize: 12.5, fontWeight: '600', color: BrandColors.textSecondary },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  summaryBox: {
    width: '31.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: BrandColors.card,
    borderRadius: Radius.md,
    padding: 10,
    borderWidth: 1,
    borderColor: BrandColors.divider,
    ...Shadows.card,
  },
  summaryIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryVal: { fontSize: 15, fontWeight: '800', color: BrandColors.primary },
  summaryLbl: { fontSize: 10.5, fontWeight: '600', color: BrandColors.textSecondary },
  filterSearchRow: { flexDirection: 'row', gap: 8 },
  statusSelectBtn: {
    width: 128,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: BrandColors.card,
    borderWidth: 1,
    borderColor: BrandColors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 10,
    height: 42,
  },
  statusSelectText: { fontSize: 12.5, fontWeight: '600', color: BrandColors.text, flex: 1 },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: BrandColors.card,
    borderWidth: 1,
    borderColor: BrandColors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 10,
    height: 42,
    gap: 6,
  },
  searchInput: { flex: 1, fontSize: 12.5, color: BrandColors.text },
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
    paddingVertical: 10,
  },
  dropdownItemBorder: { borderTopWidth: 1, borderTopColor: BrandColors.divider },
  dropdownItemActive: { backgroundColor: BrandColors.primarySoft },
  dropdownItemText: { fontSize: 13, color: BrandColors.text },
  recordCard: {
    flexDirection: 'row',
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: BrandColors.divider,
    overflow: 'hidden',
    ...Shadows.card,
  },
  recordAccentBar: { width: 4 },
  recordBody: { flex: 1, padding: 12, gap: 10 },
  recordTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  recordDateText: { fontSize: 13.5, fontWeight: '700', color: BrandColors.primary },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: Radius.full },
  statusBadgeText: { fontSize: 11, fontWeight: '700' },
  timeBoxesRow: { flexDirection: 'row', gap: 8 },
  timeBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: BrandColors.background,
    borderRadius: Radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 7,
  },
  timeBoxLbl: { fontSize: 10, color: BrandColors.textSecondary },
  timeBoxVal: { fontSize: 12.5, fontWeight: '700', color: BrandColors.primary },
  stickyFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: BrandColors.card,
    borderTopWidth: 1,
    borderTopColor: BrandColors.border,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 12,
  },
  markAttendanceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#16A34A',
    borderRadius: Radius.md,
    paddingVertical: 14,
  },
  markAttendanceText: { fontSize: 15, fontWeight: '700', color: BrandColors.white },
  completedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#E8F7EF',
    paddingVertical: 12,
    borderRadius: Radius.md,
  },
  completedText: { fontSize: 13, fontWeight: '700', color: '#15803D' },
  mapModalRoot: { flex: 1, backgroundColor: BrandColors.card },
  mapHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Platform.OS === 'ios' ? 52 : 16,
    paddingBottom: 14,
    paddingHorizontal: Spacing.lg,
    backgroundColor: BrandColors.card,
    borderBottomWidth: 1,
    borderBottomColor: BrandColors.border,
  },
  mapBackBtn: { padding: 6 },
  mapHeaderTitle: { fontSize: 17, fontWeight: '700', color: BrandColors.text },
  mapContainer: { flex: 1, position: 'relative' },
  mapFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: BrandColors.background,
  },
  mapFallbackText: { fontSize: 13.5, color: BrandColors.textSecondary },
  distanceCard: {
    position: 'absolute',
    top: 14,
    left: 16,
    right: 16,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    ...Shadows.card,
  },
  distanceRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  distanceDot: { width: 10, height: 10, borderRadius: 5 },
  distanceText: { fontSize: 13, fontWeight: '700', color: BrandColors.text, flex: 1 },
  mapFooter: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 24,
  },
  punchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#16A34A',
    borderRadius: Radius.md,
    paddingVertical: 15,
    ...Shadows.elevated,
  },
  punchBtnText: { fontSize: 16, fontWeight: '800', color: BrandColors.white },
});
