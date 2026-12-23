import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import {
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  FileText,
  Paperclip,
  Plus,
  RotateCcw,
  Trash2,
  X,
  XCircle,
} from 'lucide-react-native';
import { AppHeader } from '@/components/ui/AppHeader';
import { CustomButton } from '@/components/ui/CustomButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorView } from '@/components/ui/ErrorView';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { BrandColors, Radius, Shadows, Spacing } from '@/constants/theme';
import { erpApi } from '@/services';
import {
  ApplyLeavePayload,
  HalfDaySession,
  LeaveApplicationItem,
  LeaveBalanceItem,
  LeaveDurationType,
  LeaveOptionsData,
  LeaveSettingsData,
  LeaveTypeItem,
} from '@/services/api/leaveApiService';
import { useAppStore } from '@/store/useAppStore';

type MainTab = 'my_leaves' | 'approvals' | 'alerts';
type ApprovalSubTab = 'pending' | 'history';

const STATUS_FILTERS = ['all', 'pending', 'approved', 'returned', 'rejected', 'cancelled'] as const;

function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getStatusStyle(status?: string) {
  const s = (status ?? 'pending').toLowerCase();
  if (s === 'approved') {
    return { bg: BrandColors.successSoft, fg: BrandColors.success, label: 'Approved' };
  }
  if (s === 'rejected' || s === 'cancelled') {
    return {
      bg: BrandColors.dangerSoft,
      fg: BrandColors.danger,
      label: s === 'cancelled' ? 'Cancelled' : 'Rejected',
    };
  }
  if (s === 'returned') {
    return { bg: BrandColors.warningSoft, fg: BrandColors.warning, label: 'Returned' };
  }
  return { bg: BrandColors.primarySoft, fg: BrandColors.primary, label: 'Pending' };
}

function formatDurationLabel(duration?: string, session?: string | null): string {
  if (duration === 'half_day') {
    const sess =
      session === 'first_half'
        ? 'First Half'
        : session === 'second_half'
          ? 'Second Half'
          : 'Half Day';
    return `Half Day (${sess})`;
  }
  if (duration === 'multiple_days') return 'Multiple Days';
  return 'Full Day';
}

export function TeacherLeaveScreen() {
  const unreadNotifications = useAppStore((s) => s.unreadNotifications);

  const [activeTab, setActiveTab] = useState<MainTab>('my_leaves');
  const [approvalSubTab, setApprovalSubTab] = useState<ApprovalSubTab>('pending');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [options, setOptions] = useState<LeaveOptionsData>({});
  const [settings, setSettings] = useState<LeaveSettingsData>({});
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeItem[]>([]);
  const [balances, setBalances] = useState<LeaveBalanceItem[]>([]);
  const [myApplications, setMyApplications] = useState<LeaveApplicationItem[]>([]);
  const [pendingApprovals, setPendingApprovals] = useState<LeaveApplicationItem[]>([]);
  const [approvalHistory, setApprovalHistory] = useState<LeaveApplicationItem[]>([]);
  const [leaveNotifications, setLeaveNotifications] = useState<Array<Record<string, unknown>>>([]);

  // Apply / Resubmit Modal state
  const [applyModalVisible, setApplyModalVisible] = useState(false);
  const [resubmitId, setResubmitId] = useState<number | null>(null);
  const [leaveTypeId, setLeaveTypeId] = useState<number | null>(null);
  const [leaveTypeDropdownOpen, setLeaveTypeDropdownOpen] = useState(false);
  const [durationType, setDurationType] = useState<LeaveDurationType>('full_day');
  const [halfDaySession, setHalfDaySession] = useState<HalfDaySession>('first_half');
  const [startDate, setStartDate] = useState(todayISO());
  const [endDate, setEndDate] = useState(todayISO());
  const [reason, setReason] = useState('');
  const [contactDuringLeave, setContactDuringLeave] = useState('');
  const [substituteId, setSubstituteId] = useState<number | null>(null);
  const [isEmergency, setIsEmergency] = useState(false);
  const [uploadedDoc, setUploadedDoc] = useState<{ file_path: string; file_name: string } | null>(
    null
  );
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Detail Modal state
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [detailItem, setDetailItem] = useState<LeaveApplicationItem | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [downloadingDoc, setDownloadingDoc] = useState(false);

  // Cancel Modal state
  const [cancelTargetId, setCancelTargetId] = useState<number | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  // Approval Action Modal state
  const [actionTarget, setActionTarget] = useState<LeaveApplicationItem | null>(null);
  const [actionType, setActionType] = useState<'approved' | 'rejected' | 'returned'>('approved');
  const [actionComments, setActionComments] = useState('');
  const [submittingAction, setSubmittingAction] = useState(false);

  const availableLeaveTypes = useMemo(() => {
    if (Array.isArray(options.leave_types) && options.leave_types.length > 0) {
      return options.leave_types;
    }
    return leaveTypes;
  }, [options.leave_types, leaveTypes]);

  const substitutes = useMemo(() => {
    const list = options.substitutes ?? options.substitute_teachers ?? [];
    return Array.isArray(list) ? list : [];
  }, [options.substitutes, options.substitute_teachers]);

  const loadAll = useCallback(async () => {
    setError(null);
    try {
      const [optRes, setRes, typesRes, sumRes, myRes, pendRes, histRes, notifRes] =
        await Promise.all([
          erpApi.leave.getOptions().catch(() => ({})),
          erpApi.leave.getSettings().catch(() => ({})),
          erpApi.leave.getTypes(false).catch(() => []),
          erpApi.leave.getMySummary().catch(() => []),
          erpApi.leave.getMyApplications(statusFilter),
          erpApi.leave.getPendingApprovals().catch(() => []),
          erpApi.leave.getApprovalHistory().catch(() => []),
          erpApi.leave.getLeaveNotifications().catch(() => []),
        ]);

      setOptions(optRes);
      setSettings(setRes);
      setLeaveTypes(typesRes);
      setBalances(sumRes);
      setMyApplications(myRes);
      setPendingApprovals(pendRes);
      setApprovalHistory(histRes);
      setLeaveNotifications(notifRes);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Unable to load leave management data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadAll();
  }, [loadAll]);

  const openApplyModal = (existing?: LeaveApplicationItem) => {
    if (existing) {
      setResubmitId(existing.id);
      setLeaveTypeId(existing.leave_type_id ?? availableLeaveTypes[0]?.id ?? null);
      const dur = (existing.duration_type as LeaveDurationType) || 'full_day';
      setDurationType(dur);
      setHalfDaySession((existing.half_day_session as HalfDaySession) || 'first_half');
      setStartDate(existing.start_date || todayISO());
      setEndDate(existing.end_date || todayISO());
      setReason(existing.reason || '');
      setContactDuringLeave(existing.contact_during_leave || '');
      setSubstituteId(existing.substitute_employee_id ?? null);
      setIsEmergency(Boolean(existing.is_emergency));
      setUploadedDoc(
        existing.document_path
          ? {
              file_path: existing.document_path,
              file_name: existing.document_name || 'Supporting Document',
            }
          : null
      );
    } else {
      setResubmitId(null);
      setLeaveTypeId(availableLeaveTypes[0]?.id ?? null);
      setDurationType('full_day');
      setHalfDaySession('first_half');
      const today = todayISO();
      setStartDate(today);
      setEndDate(today);
      setReason('');
      setContactDuringLeave('');
      setSubstituteId(null);
      setIsEmergency(false);
      setUploadedDoc(null);
    }
    setApplyModalVisible(true);
  };

  const handlePickAndUploadDocument = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*'],
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.length) return;
      setUploadingDoc(true);
      const uploaded = await erpApi.leave.uploadDocument(res.assets[0]);
      setUploadedDoc(uploaded);
    } catch (e: unknown) {
      Alert.alert(
        'Upload Failed',
        e instanceof Error ? e.message : 'Could not upload supporting document'
      );
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleSubmitLeave = async () => {
    if (!leaveTypeId) {
      Alert.alert('Validation', 'Please select a leave type.');
      return;
    }
    if (!startDate.trim()) {
      Alert.alert('Validation', 'Please enter a start date (YYYY-MM-DD).');
      return;
    }
    const finalEndDate = durationType === 'multiple_days' ? endDate.trim() || startDate.trim() : startDate.trim();
    if (!reason.trim()) {
      Alert.alert('Validation', 'Please enter a reason for your leave.');
      return;
    }

    const payload: ApplyLeavePayload = {
      leave_type_id: leaveTypeId,
      start_date: startDate.trim(),
      end_date: finalEndDate,
      duration_type: durationType,
      half_day_session: durationType === 'half_day' ? halfDaySession : null,
      reason: reason.trim(),
      contact_during_leave: contactDuringLeave.trim() || null,
      document_path: uploadedDoc?.file_path ?? null,
      document_name: uploadedDoc?.file_name ?? null,
      is_emergency: isEmergency,
      substitute_employee_id: substituteId,
    };

    setSubmitting(true);
    try {
      if (resubmitId) {
        await erpApi.leave.resubmitApplication(resubmitId, payload);
        Alert.alert('Success', 'Leave application resubmitted.');
      } else {
        await erpApi.leave.applyLeave(payload);
        Alert.alert('Success', 'Leave application submitted.');
      }
      setApplyModalVisible(false);
      loadAll();
    } catch (e: unknown) {
      Alert.alert(
        'Submission Failed',
        e instanceof Error ? e.message : 'Unable to submit leave application'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const openDetailModal = async (item: LeaveApplicationItem) => {
    setDetailItem(item);
    setDetailModalVisible(true);
    setLoadingDetail(true);
    try {
      const full = await erpApi.leave.getApplicationDetail(item.id);
      setDetailItem(full);
    } catch {
      // Keep summary item if detail fails
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleDownloadDoc = async (leaveId: number, filename?: string | null) => {
    setDownloadingDoc(true);
    try {
      await erpApi.leave.downloadDocument(leaveId, filename || 'leave-document.pdf');
    } catch (e: unknown) {
      Alert.alert('Download Failed', e instanceof Error ? e.message : 'Could not download file');
    } finally {
      setDownloadingDoc(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTargetId) return;
    if (!cancelReason.trim()) {
      Alert.alert('Validation', 'Please provide a cancellation reason.');
      return;
    }
    setCancelling(true);
    try {
      await erpApi.leave.cancelApplication(cancelTargetId, cancelReason.trim());
      setCancelTargetId(null);
      setCancelReason('');
      Alert.alert('Cancelled', 'Leave application has been cancelled.');
      loadAll();
    } catch (e: unknown) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Unable to cancel leave');
    } finally {
      setCancelling(false);
    }
  };

  const openActionModal = (
    item: LeaveApplicationItem,
    action: 'approved' | 'rejected' | 'returned'
  ) => {
    setActionTarget(item);
    setActionType(action);
    setActionComments('');
  };

  const handleConfirmApprovalAction = async () => {
    if (!actionTarget) return;
    setSubmittingAction(true);
    try {
      await erpApi.leave.submitApprovalAction(actionTarget.id, {
        action: actionType,
        comments: actionComments.trim() || undefined,
        forward_to_user_id: null,
      });
      setActionTarget(null);
      setActionComments('');
      Alert.alert('Updated', `Leave request marked as ${actionType}.`);
      loadAll();
    } catch (e: unknown) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Unable to process action');
    } finally {
      setSubmittingAction(false);
    }
  };

  const canCancelApplication = (item: LeaveApplicationItem) => {
    const st = (item.approval_status ?? item.status ?? '').toLowerCase();
    if (st === 'pending') return settings.allow_withdraw_pending !== false;
    if (st === 'approved') return Boolean(settings.require_cancel_approval_for_approved);
    return false;
  };

  return (
    <View style={styles.container}>
      <AppHeader
        title="Leave Management"
        subtitle="Balances, applications & approvals"
        showBack
        onBackPress={() => router.back()}
        unreadCount={unreadNotifications}
        onNotificationPress={() => router.push('/screen/notifications' as never)}
      />

      {/* Top Segmented Tabs */}
      <View style={styles.topTabsWrap}>
        <TouchableOpacity
          style={[styles.topTab, activeTab === 'my_leaves' && styles.topTabActive]}
          onPress={() => setActiveTab('my_leaves')}
        >
          <Text style={[styles.topTabText, activeTab === 'my_leaves' && styles.topTabTextActive]}>
            My Leaves
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.topTab, activeTab === 'approvals' && styles.topTabActive]}
          onPress={() => setActiveTab('approvals')}
        >
          <Text style={[styles.topTabText, activeTab === 'approvals' && styles.topTabTextActive]}>
            Approvals{pendingApprovals.length > 0 ? ` (${pendingApprovals.length})` : ''}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.topTab, activeTab === 'alerts' && styles.topTabActive]}
          onPress={() => setActiveTab('alerts')}
        >
          <Text style={[styles.topTabText, activeTab === 'alerts' && styles.topTabTextActive]}>
            Alerts{leaveNotifications.length > 0 ? ` (${leaveNotifications.length})` : ''}
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.pad}>
          <LoadingSkeleton lines={4} cardHeight={88} />
        </View>
      ) : error ? (
        <View style={styles.pad}>
          <ErrorView message={error} onRetry={loadAll} />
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
          {activeTab === 'my_leaves' && (
            <>
              {/* Leave Balances */}
              {balances.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.balanceRow}
                >
                  {balances.map((b, idx) => {
                    const remaining = b.remaining ?? b.available ?? 0;
                    const allocated = b.allocated ?? b.total_allocated ?? 0;
                    return (
                      <View key={`${b.leave_type_id}-${idx}`} style={styles.balanceCard}>
                        <Text style={styles.balanceCode}>
                          {b.leave_type_code || b.leave_type_name || 'Leave'}
                        </Text>
                        <Text style={styles.balanceRemaining}>{remaining}</Text>
                        <Text style={styles.balanceSub}>
                          of {allocated} left • Used {b.used ?? 0}
                        </Text>
                      </View>
                    );
                  })}
                </ScrollView>
              )}

              {/* Apply CTA */}
              <TouchableOpacity
                style={styles.applyCta}
                activeOpacity={0.85}
                onPress={() => openApplyModal()}
              >
                <Plus size={18} color={BrandColors.white} />
                <Text style={styles.applyCtaText}>Apply for Leave</Text>
              </TouchableOpacity>

              {/* Status Filter Chips */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterRow}
              >
                {STATUS_FILTERS.map((st) => {
                  const active = statusFilter === st;
                  return (
                    <TouchableOpacity
                      key={st}
                      style={[styles.filterChip, active && styles.filterChipActive]}
                      onPress={() => setStatusFilter(st)}
                    >
                      <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                        {st.charAt(0).toUpperCase() + st.slice(1)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* Applications List */}
              {myApplications.length === 0 ? (
                <EmptyState
                  title="No Leave Applications"
                  description="No leave applications found for the selected filter."
                />
              ) : (
                myApplications.map((item) => {
                  const statusStr = item.approval_status ?? item.status ?? 'pending';
                  const badge = getStatusStyle(statusStr);
                  const isReturned = statusStr.toLowerCase() === 'returned';
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={styles.card}
                      activeOpacity={0.8}
                      onPress={() => openDetailModal(item)}
                    >
                      <View style={styles.cardTop}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.cardTitle}>
                            {item.leave_type_name || item.leave_type_code || 'Leave Request'}
                          </Text>
                          <Text style={styles.cardMeta}>
                            {item.start_date}
                            {item.end_date && item.end_date !== item.start_date
                              ? ` to ${item.end_date}`
                              : ''}{' '}
                            • {formatDurationLabel(item.duration_type, item.half_day_session)}
                          </Text>
                        </View>
                        <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                          <Text style={[styles.statusBadgeText, { color: badge.fg }]}>
                            {badge.label}
                          </Text>
                        </View>
                      </View>

                      {item.reason ? (
                        <Text style={styles.cardReason} numberOfLines={2}>
                          {item.reason}
                        </Text>
                      ) : null}

                      <View style={styles.cardActions}>
                        <TouchableOpacity
                          style={styles.linkBtn}
                          onPress={() => openDetailModal(item)}
                        >
                          <FileText size={14} color={BrandColors.primary} />
                          <Text style={styles.linkBtnText}>Details</Text>
                        </TouchableOpacity>

                        {isReturned && (
                          <TouchableOpacity
                            style={styles.linkBtn}
                            onPress={() => openApplyModal(item)}
                          >
                            <RotateCcw size={14} color={BrandColors.warning} />
                            <Text style={[styles.linkBtnText, { color: BrandColors.warning }]}>
                              Resubmit
                            </Text>
                          </TouchableOpacity>
                        )}

                        {canCancelApplication(item) && (
                          <TouchableOpacity
                            style={styles.linkBtn}
                            onPress={() => {
                              setCancelTargetId(item.id);
                              setCancelReason('');
                            }}
                          >
                            <Trash2 size={14} color={BrandColors.danger} />
                            <Text style={[styles.linkBtnText, { color: BrandColors.danger }]}>
                              Cancel
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </>
          )}

          {activeTab === 'approvals' && (
            <>
              <View style={styles.subTabsRow}>
                <TouchableOpacity
                  style={[styles.subTab, approvalSubTab === 'pending' && styles.subTabActive]}
                  onPress={() => setApprovalSubTab('pending')}
                >
                  <Text
                    style={[
                      styles.subTabText,
                      approvalSubTab === 'pending' && styles.subTabTextActive,
                    ]}
                  >
                    Pending ({pendingApprovals.length})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.subTab, approvalSubTab === 'history' && styles.subTabActive]}
                  onPress={() => setApprovalSubTab('history')}
                >
                  <Text
                    style={[
                      styles.subTabText,
                      approvalSubTab === 'history' && styles.subTabTextActive,
                    ]}
                  >
                    History ({approvalHistory.length})
                  </Text>
                </TouchableOpacity>
              </View>

              {approvalSubTab === 'pending' ? (
                pendingApprovals.length === 0 ? (
                  <EmptyState
                    title="No Pending Approvals"
                    description="There are no leave requests awaiting your approval."
                  />
                ) : (
                  pendingApprovals.map((item) => (
                    <View key={item.id} style={styles.card}>
                      <View style={styles.cardTop}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.cardTitle}>
                            {item.applicant_name || item.employee_name || 'Staff Member'}
                          </Text>
                          <Text style={styles.cardMeta}>
                            {item.leave_type_name || 'Leave'} • {item.start_date}
                            {item.end_date && item.end_date !== item.start_date
                              ? ` to ${item.end_date}`
                              : ''}
                          </Text>
                        </View>
                        <TouchableOpacity onPress={() => openDetailModal(item)}>
                          <Text style={styles.viewLink}>View</Text>
                        </TouchableOpacity>
                      </View>
                      {item.reason ? <Text style={styles.cardReason}>{item.reason}</Text> : null}

                      <View style={styles.approvalBtnRow}>
                        <TouchableOpacity
                          style={[styles.approvalBtn, styles.approveBtn]}
                          onPress={() => openActionModal(item, 'approved')}
                        >
                          <CheckCircle2 size={15} color={BrandColors.success} />
                          <Text style={[styles.approvalBtnText, { color: BrandColors.success }]}>
                            Approve
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.approvalBtn, styles.returnBtn]}
                          onPress={() => openActionModal(item, 'returned')}
                        >
                          <RotateCcw size={15} color={BrandColors.warning} />
                          <Text style={[styles.approvalBtnText, { color: BrandColors.warning }]}>
                            Return
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.approvalBtn, styles.rejectBtn]}
                          onPress={() => openActionModal(item, 'rejected')}
                        >
                          <XCircle size={15} color={BrandColors.danger} />
                          <Text style={[styles.approvalBtnText, { color: BrandColors.danger }]}>
                            Reject
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))
                )
              ) : approvalHistory.length === 0 ? (
                <EmptyState
                  title="No Approval History"
                  description="Your past leave approval decisions will appear here."
                />
              ) : (
                approvalHistory.map((item, idx) => {
                  const badge = getStatusStyle(item.approval_status ?? item.status);
                  return (
                    <TouchableOpacity
                      key={`${item.id}-${idx}`}
                      style={styles.card}
                      onPress={() => openDetailModal(item)}
                    >
                      <View style={styles.cardTop}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.cardTitle}>
                            {item.applicant_name || item.employee_name || 'Staff Member'}
                          </Text>
                          <Text style={styles.cardMeta}>
                            {item.leave_type_name || 'Leave'} • {item.start_date}
                          </Text>
                        </View>
                        <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                          <Text style={[styles.statusBadgeText, { color: badge.fg }]}>
                            {badge.label}
                          </Text>
                        </View>
                      </View>
                      {item.comments || item.review_comments ? (
                        <Text style={styles.cardReason}>
                          Note: {String(item.comments ?? item.review_comments)}
                        </Text>
                      ) : null}
                    </TouchableOpacity>
                  );
                })
              )}
            </>
          )}

          {activeTab === 'alerts' && (
            <>
              {leaveNotifications.length === 0 ? (
                <EmptyState
                  title="No Leave Alerts"
                  description="You have no leave-related notifications right now."
                />
              ) : (
                leaveNotifications.map((n, idx) => (
                  <View key={idx} style={styles.card}>
                    <View style={styles.alertRow}>
                      <View style={styles.alertIcon}>
                        <Bell size={16} color={BrandColors.primary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cardTitle}>{String(n.title ?? 'Leave Update')}</Text>
                        <Text style={styles.cardReason}>
                          {String(n.message ?? n.body ?? '')}
                        </Text>
                        {n.created_at ? (
                          <Text style={styles.cardMeta}>{String(n.created_at)}</Text>
                        ) : null}
                      </View>
                    </View>
                  </View>
                ))
              )}
            </>
          )}
        </ScrollView>
      )}

      {/* Apply / Resubmit Modal */}
      <Modal
        visible={applyModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setApplyModalVisible(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {resubmitId ? 'Resubmit Leave' : 'Apply for Leave'}
            </Text>
            <TouchableOpacity onPress={() => setApplyModalVisible(false)}>
              <X size={22} color={BrandColors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.modalBody} showsVerticalScrollIndicator={false}>
            <Text style={styles.fieldLabel}>Leave Type *</Text>
            <TouchableOpacity
              style={styles.dropdownTrigger}
              activeOpacity={0.8}
              onPress={() => setLeaveTypeDropdownOpen((prev) => !prev)}
            >
              <Text
                style={[
                  styles.dropdownTriggerText,
                  !leaveTypeId && { color: BrandColors.textMuted },
                ]}
              >
                {(() => {
                  const selected = availableLeaveTypes.find((lt) => lt.id === leaveTypeId);
                  if (!selected) return 'Select leave type';
                  return `${selected.name}${selected.code ? ` (${selected.code})` : ''}`;
                })()}
              </Text>
              <ChevronDown size={18} color={BrandColors.textSecondary} />
            </TouchableOpacity>
            {leaveTypeDropdownOpen && (
              <View style={styles.dropdownMenu}>
                {availableLeaveTypes.map((lt, idx) => {
                  const active = leaveTypeId === lt.id;
                  return (
                    <TouchableOpacity
                      key={lt.id}
                      style={[
                        styles.dropdownItem,
                        idx > 0 && styles.dropdownItemBorder,
                        active && styles.dropdownItemActive,
                      ]}
                      onPress={() => {
                        setLeaveTypeId(lt.id);
                        setLeaveTypeDropdownOpen(false);
                      }}
                    >
                      <Text
                        style={[
                          styles.dropdownItemText,
                          active && styles.dropdownItemTextActive,
                        ]}
                      >
                        {lt.name} {lt.code ? `(${lt.code})` : ''}
                      </Text>
                      {active && <Check size={16} color={BrandColors.primary} />}
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <Text style={styles.fieldLabel}>Duration *</Text>
            <View style={styles.chipsWrap}>
              {(['full_day', 'half_day', 'multiple_days'] as LeaveDurationType[]).map((d) => {
                const active = durationType === d;
                const label =
                  d === 'full_day' ? 'Full Day' : d === 'half_day' ? 'Half Day' : 'Multiple Days';
                return (
                  <TouchableOpacity
                    key={d}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setDurationType(d)}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {durationType === 'half_day' && (
              <>
                <Text style={styles.fieldLabel}>Half-Day Session *</Text>
                <View style={styles.chipsWrap}>
                  {(['first_half', 'second_half'] as HalfDaySession[]).map((s) => {
                    const active = halfDaySession === s;
                    return (
                      <TouchableOpacity
                        key={s}
                        style={[styles.chip, active && styles.chipActive]}
                        onPress={() => setHalfDaySession(s)}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>
                          {s === 'first_half' ? 'First Half' : 'Second Half'}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            <View style={styles.row2}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Start Date (YYYY-MM-DD) *</Text>
                <TextInput
                  style={styles.input}
                  value={startDate}
                  onChangeText={setStartDate}
                  placeholder="2026-12-24"
                  placeholderTextColor={BrandColors.textMuted}
                />
              </View>
              {durationType === 'multiple_days' && (
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>End Date (YYYY-MM-DD) *</Text>
                  <TextInput
                    style={styles.input}
                    value={endDate}
                    onChangeText={setEndDate}
                    placeholder="2026-12-26"
                    placeholderTextColor={BrandColors.textMuted}
                  />
                </View>
              )}
            </View>

            <Text style={styles.fieldLabel}>Reason *</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={reason}
              onChangeText={setReason}
              placeholder="Enter leave reason..."
              placeholderTextColor={BrandColors.textMuted}
              multiline
            />

            <Text style={styles.fieldLabel}>Contact During Leave</Text>
            <TextInput
              style={styles.input}
              value={contactDuringLeave}
              onChangeText={setContactDuringLeave}
              placeholder="+91..."
              placeholderTextColor={BrandColors.textMuted}
              keyboardType="phone-pad"
            />

            {substitutes.length > 0 && (
              <>
                <Text style={styles.fieldLabel}>Substitute Teacher (Optional)</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipsWrap}
                >
                  <TouchableOpacity
                    style={[styles.chip, substituteId === null && styles.chipActive]}
                    onPress={() => setSubstituteId(null)}
                  >
                    <Text style={[styles.chipText, substituteId === null && styles.chipTextActive]}>
                      None
                    </Text>
                  </TouchableOpacity>
                  {substitutes.map((sub) => {
                    const id = sub.employee_id ?? sub.id;
                    const active = substituteId === id;
                    return (
                      <TouchableOpacity
                        key={id}
                        style={[styles.chip, active && styles.chipActive]}
                        onPress={() => setSubstituteId(id)}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>
                          {sub.full_name || sub.name || `Emp #${id}`}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </>
            )}

            <View style={styles.switchRow}>
              <Text style={styles.fieldLabel}>Emergency Leave</Text>
              <Switch
                value={isEmergency}
                onValueChange={setIsEmergency}
                trackColor={{ true: BrandColors.primary, false: BrandColors.border }}
              />
            </View>

            <Text style={styles.fieldLabel}>Supporting Document (Optional)</Text>
            {uploadedDoc ? (
              <View style={styles.uploadedFileRow}>
                <Paperclip size={16} color={BrandColors.primary} />
                <Text style={styles.uploadedFileName} numberOfLines={1}>
                  {uploadedDoc.file_name}
                </Text>
                <TouchableOpacity onPress={() => setUploadedDoc(null)}>
                  <X size={16} color={BrandColors.danger} />
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.uploadBtn}
                onPress={handlePickAndUploadDocument}
                disabled={uploadingDoc}
              >
                {uploadingDoc ? (
                  <ActivityIndicator size="small" color={BrandColors.primary} />
                ) : (
                  <>
                    <Paperclip size={16} color={BrandColors.primary} />
                    <Text style={styles.uploadBtnText}>Attach PDF / Image</Text>
                  </>
                )}
              </TouchableOpacity>
            )}

            <View style={{ marginTop: 18 }}>
              <CustomButton
                title={resubmitId ? 'Resubmit Application' : 'Submit Leave Application'}
                onPress={handleSubmitLeave}
                loading={submitting}
              />
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Detail Modal */}
      <Modal
        visible={detailModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setDetailModalVisible(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Leave Details</Text>
            <TouchableOpacity onPress={() => setDetailModalVisible(false)}>
              <X size={22} color={BrandColors.text} />
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.modalBody}>
            {loadingDetail && <LoadingSkeleton lines={2} cardHeight={70} />}
            {detailItem && (
              <View style={styles.detailCard}>
                <Text style={styles.cardTitle}>
                  {detailItem.leave_type_name || detailItem.leave_type_code || 'Leave Request'}
                </Text>
                <View style={styles.detailRow}>
                  <Calendar size={14} color={BrandColors.textSecondary} />
                  <Text style={styles.detailText}>
                    {detailItem.start_date}
                    {detailItem.end_date && detailItem.end_date !== detailItem.start_date
                      ? ` to ${detailItem.end_date}`
                      : ''}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Clock size={14} color={BrandColors.textSecondary} />
                  <Text style={styles.detailText}>
                    {formatDurationLabel(detailItem.duration_type, detailItem.half_day_session)}
                  </Text>
                </View>
                <Text style={styles.detailSectionLabel}>Reason</Text>
                <Text style={styles.detailText}>{detailItem.reason || '-'}</Text>

                {detailItem.contact_during_leave ? (
                  <>
                    <Text style={styles.detailSectionLabel}>Contact During Leave</Text>
                    <Text style={styles.detailText}>{detailItem.contact_during_leave}</Text>
                  </>
                ) : null}

                {detailItem.substitute_name ? (
                  <>
                    <Text style={styles.detailSectionLabel}>Substitute Teacher</Text>
                    <Text style={styles.detailText}>{detailItem.substitute_name}</Text>
                  </>
                ) : null}

                {detailItem.document_path ? (
                  <TouchableOpacity
                    style={[styles.uploadBtn, { marginTop: 12 }]}
                    onPress={() => handleDownloadDoc(detailItem.id, detailItem.document_name)}
                    disabled={downloadingDoc}
                  >
                    <Download size={16} color={BrandColors.primary} />
                    <Text style={styles.uploadBtnText}>
                      {downloadingDoc
                        ? 'Downloading...'
                        : detailItem.document_name || 'Download Supporting Document'}
                    </Text>
                  </TouchableOpacity>
                ) : null}

                {Array.isArray(detailItem.approval_chain) && detailItem.approval_chain.length > 0 && (
                  <View style={{ marginTop: 14, gap: 6 }}>
                    <Text style={styles.detailSectionLabel}>Approval Chain</Text>
                    {detailItem.approval_chain.map((step, idx) => (
                      <View key={idx} style={styles.chainRow}>
                        <Text style={styles.chainStep}>
                          {String(step.approver_name ?? step.role_name ?? `Step ${idx + 1}`)}
                        </Text>
                        <Text style={styles.chainStatus}>
                          {String(step.status ?? step.approval_status ?? 'pending')}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}
          </ScrollView>
        </View>
      </Modal>

      {/* Cancel Confirmation Modal */}
      <Modal
        visible={cancelTargetId !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setCancelTargetId(null)}
      >
        <View style={styles.overlayCenter}>
          <View style={styles.dialogCard}>
            <Text style={styles.modalTitle}>Cancel Leave Request</Text>
            <Text style={styles.cardMeta}>Please enter a reason for cancellation:</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={cancelReason}
              onChangeText={setCancelReason}
              placeholder="e.g. Travel plan cancelled"
              placeholderTextColor={BrandColors.textMuted}
              multiline
            />
            <View style={styles.dialogBtnRow}>
              <TouchableOpacity
                style={styles.dialogCancelBtn}
                onPress={() => setCancelTargetId(null)}
              >
                <Text style={styles.dialogCancelText}>Back</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.dialogConfirmBtn, { backgroundColor: BrandColors.danger }]}
                onPress={handleConfirmCancel}
                disabled={cancelling}
              >
                <Text style={styles.dialogConfirmText}>
                  {cancelling ? 'Cancelling...' : 'Confirm Cancel'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Approval Action Modal */}
      <Modal
        visible={actionTarget !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setActionTarget(null)}
      >
        <View style={styles.overlayCenter}>
          <View style={styles.dialogCard}>
            <Text style={styles.modalTitle}>
              {actionType === 'approved'
                ? 'Approve Leave'
                : actionType === 'returned'
                  ? 'Return Leave'
                  : 'Reject Leave'}
            </Text>
            <Text style={styles.cardMeta}>
              {actionTarget?.applicant_name || actionTarget?.employee_name || 'Staff'} •{' '}
              {actionTarget?.start_date}
            </Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={actionComments}
              onChangeText={setActionComments}
              placeholder="Comments (optional)..."
              placeholderTextColor={BrandColors.textMuted}
              multiline
            />
            <View style={styles.dialogBtnRow}>
              <TouchableOpacity
                style={styles.dialogCancelBtn}
                onPress={() => setActionTarget(null)}
              >
                <Text style={styles.dialogCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.dialogConfirmBtn}
                onPress={handleConfirmApprovalAction}
                disabled={submittingAction}
              >
                <Text style={styles.dialogConfirmText}>
                  {submittingAction ? 'Saving...' : 'Confirm'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BrandColors.background },
  pad: { padding: Spacing.lg },
  topTabsWrap: {
    flexDirection: 'row',
    margin: Spacing.lg,
    marginBottom: 8,
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: 4,
    borderWidth: 1,
    borderColor: BrandColors.border,
  },
  topTab: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: Radius.md,
  },
  topTabActive: { backgroundColor: BrandColors.primary },
  topTabText: { fontSize: 13, fontWeight: '600', color: BrandColors.textSecondary },
  topTabTextActive: { color: BrandColors.white },
  scrollContent: { padding: Spacing.lg, paddingTop: 6, paddingBottom: 32, gap: 12 },
  balanceRow: { gap: 10, paddingVertical: 2 },
  balanceCard: {
    width: 124,
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: 12,
    borderWidth: 1,
    borderColor: BrandColors.border,
    ...Shadows.card,
  },
  balanceCode: { fontSize: 12, fontWeight: '700', color: BrandColors.textSecondary },
  balanceRemaining: { fontSize: 24, fontWeight: '800', color: BrandColors.primary, marginTop: 4 },
  balanceSub: { fontSize: 11, color: BrandColors.textMuted, marginTop: 2 },
  applyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: BrandColors.primary,
    borderRadius: Radius.md,
    paddingVertical: 13,
  },
  applyCtaText: { color: BrandColors.white, fontSize: 15, fontWeight: '700' },
  filterRow: { gap: 8 },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: Radius.full,
    backgroundColor: BrandColors.card,
    borderWidth: 1,
    borderColor: BrandColors.border,
  },
  filterChipActive: { backgroundColor: BrandColors.primary, borderColor: BrandColors.primary },
  filterChipText: { fontSize: 12.5, fontWeight: '600', color: BrandColors.textSecondary },
  filterChipTextActive: { color: BrandColors.white },
  card: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: BrandColors.border,
    gap: 8,
    ...Shadows.card,
  },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: BrandColors.text },
  cardMeta: { fontSize: 12.5, color: BrandColors.textSecondary, marginTop: 2 },
  cardReason: { fontSize: 13, color: BrandColors.text, lineHeight: 19 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.full },
  statusBadgeText: { fontSize: 11.5, fontWeight: '700' },
  cardActions: {
    flexDirection: 'row',
    gap: 16,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: BrandColors.divider,
  },
  linkBtn: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  linkBtnText: { fontSize: 13, fontWeight: '600', color: BrandColors.primary },
  subTabsRow: { flexDirection: 'row', gap: 8 },
  subTab: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: Radius.md,
    backgroundColor: BrandColors.card,
    borderWidth: 1,
    borderColor: BrandColors.border,
    alignItems: 'center',
  },
  subTabActive: { backgroundColor: BrandColors.primarySoft, borderColor: BrandColors.primary },
  subTabText: { fontSize: 13, fontWeight: '600', color: BrandColors.textSecondary },
  subTabTextActive: { color: BrandColors.primary },
  viewLink: { fontSize: 13, fontWeight: '700', color: BrandColors.primary },
  approvalBtnRow: { flexDirection: 'row', gap: 8, paddingTop: 4 },
  approvalBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  approveBtn: { backgroundColor: BrandColors.successSoft, borderColor: BrandColors.success },
  returnBtn: { backgroundColor: BrandColors.warningSoft, borderColor: BrandColors.warning },
  rejectBtn: { backgroundColor: BrandColors.dangerSoft, borderColor: BrandColors.danger },
  approvalBtnText: { fontSize: 12.5, fontWeight: '700' },
  alertRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  alertIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: BrandColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalContainer: { flex: 1, backgroundColor: BrandColors.background },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.lg,
    backgroundColor: BrandColors.card,
    borderBottomWidth: 1,
    borderBottomColor: BrandColors.border,
  },
  modalTitle: { fontSize: 17, fontWeight: '700', color: BrandColors.text },
  modalBody: { padding: Spacing.lg, gap: 10, paddingBottom: 40 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: BrandColors.text, marginTop: 4 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.full,
    backgroundColor: BrandColors.card,
    borderWidth: 1,
    borderColor: BrandColors.border,
  },
  chipActive: { backgroundColor: BrandColors.primary, borderColor: BrandColors.primary },
  chipText: { fontSize: 12.5, fontWeight: '600', color: BrandColors.textSecondary },
  chipTextActive: { color: BrandColors.white },
  row2: { flexDirection: 'row', gap: 10 },
  input: {
    backgroundColor: BrandColors.card,
    borderWidth: 1,
    borderColor: BrandColors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: BrandColors.text,
  },
  textArea: { minHeight: 84, textAlignVertical: 'top' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: BrandColors.primary,
    borderRadius: Radius.md,
    paddingVertical: 12,
    backgroundColor: BrandColors.primarySoft,
  },
  uploadBtnText: { fontSize: 13.5, fontWeight: '600', color: BrandColors.primary },
  uploadedFileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: BrandColors.card,
    borderWidth: 1,
    borderColor: BrandColors.border,
    borderRadius: Radius.md,
    padding: 10,
  },
  uploadedFileName: { flex: 1, fontSize: 13, color: BrandColors.text, fontWeight: '600' },
  detailCard: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: BrandColors.border,
    gap: 8,
  },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  detailSectionLabel: { fontSize: 12.5, fontWeight: '700', color: BrandColors.textSecondary, marginTop: 6 },
  detailText: { fontSize: 13.5, color: BrandColors.text, lineHeight: 20 },
  chainRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: BrandColors.divider,
  },
  chainStep: { fontSize: 13, fontWeight: '600', color: BrandColors.text },
  chainStatus: { fontSize: 12.5, fontWeight: '700', color: BrandColors.primary, textTransform: 'capitalize' },
  overlayCenter: {
    flex: 1,
    backgroundColor: BrandColors.overlay,
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  dialogCard: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: 10,
  },
  dialogBtnRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  dialogCancelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: BrandColors.border,
    alignItems: 'center',
  },
  dialogCancelText: { fontSize: 14, fontWeight: '600', color: BrandColors.textSecondary },
  dialogConfirmBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: Radius.md,
    backgroundColor: BrandColors.primary,
    alignItems: 'center',
  },
  dialogConfirmText: { fontSize: 14, fontWeight: '700', color: BrandColors.white },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: BrandColors.card,
    borderWidth: 1,
    borderColor: BrandColors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  dropdownTriggerText: {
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
