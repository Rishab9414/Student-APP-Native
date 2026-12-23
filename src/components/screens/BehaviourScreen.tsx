import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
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
  Award,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  Forward,
  Paperclip,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  ThumbsUp,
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
import { DATA_SOURCE } from '@/config/environment';
import { BrandColors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { erpApi } from '@/services';
import {
  BehaviourScope,
  CreateBehaviourIncidentPayload,
} from '@/services/api/behaviourApiService';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';

type TeacherTab = 'incidents' | 'followups' | 'counselling' | 'meetings';
type RecordDropdown =
  | 'students'
  | 'type'
  | 'category'
  | 'severity'
  | 'location'
  | 'priority'
  | 'action'
  | 'closure_reason'
  | 'forward_user'
  | null;

function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function nowTime(): string {
  return new Date().toTimeString().slice(0, 8);
}

function asArray(val: unknown): Record<string, unknown>[] {
  return Array.isArray(val) ? (val as Record<string, unknown>[]) : [];
}

function labelOf(item: Record<string, unknown>, fallback = 'Item'): string {
  return String(
    item.name ??
      item.title ??
      item.label ??
      item.full_name ??
      item.reason ??
      item.type_name ??
      item.category_name ??
      item.severity_name ??
      item.location_name ??
      item.action_name ??
      fallback
  );
}

export function BehaviourScreen() {
  const { role, children, selectedChildId, switchChild } = useAuthStore();
  const unreadNotifications = useAppStore((s) => s.unreadNotifications);

  const isTeacher = role === 'teacher';
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [tab, setTab] = useState<TeacherTab>('incidents');
  const [scope, setScope] = useState<BehaviourScope>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [dashboardData, setDashboardData] = useState<Record<string, unknown>>({});
  const [incidents, setIncidents] = useState<Record<string, unknown>[]>([]);
  const [meetings, setMeetings] = useState<Record<string, unknown>[]>([]);
  const [followups, setFollowups] = useState<Record<string, unknown>[]>([]);
  const [followupFilter, setFollowupFilter] = useState<string>('all');
  const [counsellingList, setCounsellingList] = useState<Record<string, unknown>[]>([]);
  const [historySummary, setHistorySummary] = useState<Record<string, unknown> | null>(null);

  // Detail modal
  const [selectedIncident, setSelectedIncident] = useState<Record<string, unknown> | null>(null);
  const [detailData, setDetailData] = useState<Record<string, unknown> | null>(null);
  const [ackRemarks, setAckRemarks] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [teacherRemark, setTeacherRemark] = useState('');

  // Workflow sub-modal (forward / return / close / reopen)
  const [workflowMode, setWorkflowMode] = useState<'forward' | 'return' | 'close' | 'reopen' | null>(
    null
  );
  const [wfReason, setWfReason] = useState('');
  const [wfRemarks, setWfRemarks] = useState('');
  const [wfPriority, setWfPriority] = useState<'low' | 'normal' | 'high' | 'urgent'>('high');
  const [wfAuthorityId, setWfAuthorityId] = useState<number | null>(null);
  const [wfClosureReasonId, setWfClosureReasonId] = useState<number | null>(null);
  const [wfExpectedDate, setWfExpectedDate] = useState(todayISO());

  // Teacher Record Behaviour Modal
  const [showRecordModal, setShowRecordModal] = useState(false);
  const [bootstrap, setBootstrap] = useState<Record<string, unknown>>({});
  const [authStudents, setAuthStudents] = useState<Record<string, unknown>[]>([]);
  const [openDropdown, setOpenDropdown] = useState<RecordDropdown>(null);

  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([]);
  const [selectedTypeId, setSelectedTypeId] = useState<number>(1);
  const [selectedCatId, setSelectedCatId] = useState<number>(1);
  const [selectedSevId, setSelectedSevId] = useState<number>(1);
  const [selectedLocationId, setSelectedLocationId] = useState<number | null>(null);
  const [selectedActionIds, setSelectedActionIds] = useState<number[]>([]);
  const [priority, setPriority] = useState<'low' | 'normal' | 'high' | 'urgent'>('normal');
  const [incidentDate, setIncidentDate] = useState(todayISO());
  const [incidentTime, setIncidentTime] = useState(nowTime());
  const [incidentTitle, setIncidentTitle] = useState('');
  const [incidentDesc, setIncidentDesc] = useState('');
  const [points, setPoints] = useState('5');
  const [witnessDetails, setWitnessDetails] = useState('');
  const [teacherRemarksInput, setTeacherRemarksInput] = useState('');
  const [studentVisibility, setStudentVisibility] = useState(true);
  const [parentVisibility, setParentVisibility] = useState(true);
  const [notifyParent, setNotifyParent] = useState(true);
  const [followupRequired, setFollowupRequired] = useState(false);
  const [followupDate, setFollowupDate] = useState(todayISO());
  const [submitMode, setSubmitMode] = useState<'submit' | 'draft' | 'close' | 'forward'>('submit');
  const [recordClosureReasonId, setRecordClosureReasonId] = useState<number | null>(null);
  const [recordClosureRemarks, setRecordClosureRemarks] = useState('');
  const [recordForwardUserId, setRecordForwardUserId] = useState<number | null>(null);
  const [recordForwardRemarks, setRecordForwardRemarks] = useState('');
  const [pickedFiles, setPickedFiles] = useState<DocumentPicker.DocumentPickerAsset[]>([]);
  const [submittingRecord, setSubmittingRecord] = useState(false);

  // Followup / Counselling / Meeting create modals
  const [showFollowupModal, setShowFollowupModal] = useState(false);
  const [fuStudentId, setFuStudentId] = useState<number | null>(null);
  const [fuNotes, setFuNotes] = useState('');
  const [fuDate, setFuDate] = useState(todayISO());

  const [showCounsellingModal, setShowCounsellingModal] = useState(false);
  const [csStudentId, setCsStudentId] = useState<number | null>(null);
  const [csNotes, setCsNotes] = useState('');
  const [csDate, setCsDate] = useState(todayISO());

  const [showMeetingModal, setShowMeetingModal] = useState(false);
  const [mtStudentId, setMtStudentId] = useState<number | null>(null);
  const [mtReason, setMtReason] = useState('');
  const [mtDate, setMtDate] = useState(todayISO());
  const [mtTime, setMtTime] = useState('11:00:00');
  const [mtLocation, setMtLocation] = useState('School Office');

  const studentIdParam = role === 'parent' ? selectedChildId ?? undefined : undefined;

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 300);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const loadData = useCallback(async () => {
    setError(null);
    if (DATA_SOURCE === 'MOCK') {
      setIncidents([]);
      setMeetings([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      if (isTeacher) {
        const [incList, bootRes, stuList, dashRes, meetList, fuList, csList] = await Promise.all([
          erpApi.behaviour.getIncidents({
            scope,
            search: debouncedSearch || undefined,
          }),
          erpApi.behaviour.getBootstrap().catch(() => ({} as Record<string, unknown>)),
          erpApi.behaviour.getStudents().catch(() => []),
          erpApi.behaviour.getDashboard().catch(() => ({} as Record<string, unknown>)),
          erpApi.behaviour.getParentMeetings().catch(() => []),
          erpApi.behaviour.getFollowups(followupFilter).catch(() => []),
          erpApi.behaviour.getCounselling().catch(() => []),
        ]);
        setIncidents(incList);
        setBootstrap(bootRes);
        setAuthStudents(stuList);
        setDashboardData(dashRes);
        setMeetings(meetList);
        setFollowups(fuList);
        setCounsellingList(csList);

        if (stuList[0]) {
          const firstSid = Number(stuList[0].student_id ?? stuList[0].id);
          setSelectedStudentIds((prev) => (prev.length > 0 ? prev : [firstSid]));
          setFuStudentId((prev) => prev ?? firstSid);
          setCsStudentId((prev) => prev ?? firstSid);
          setMtStudentId((prev) => prev ?? firstSid);
        }
        const types = asArray(bootRes.behaviour_types ?? bootRes.types);
        const cats = asArray(bootRes.behaviour_categories ?? bootRes.categories);
        const sevs = asArray(bootRes.severities);
        const locs = asArray(bootRes.locations);
        const closures = asArray(bootRes.closure_reasons);
        const auths = asArray(bootRes.authorities ?? bootRes.forwarding_authorities);

        if (types[0]?.id) setSelectedTypeId((p) => p || Number(types[0].id));
        if (cats[0]?.id) setSelectedCatId((p) => p || Number(cats[0].id));
        if (sevs[0]?.id) setSelectedSevId((p) => p || Number(sevs[0].id));
        if (locs[0]?.id) setSelectedLocationId((p) => p ?? Number(locs[0].id));
        if (closures[0]?.id) {
          setWfClosureReasonId((p) => p ?? Number(closures[0].id));
          setRecordClosureReasonId((p) => p ?? Number(closures[0].id));
        }
        if (auths[0]) {
          const uid = Number(auths[0].user_id ?? auths[0].id);
          setWfAuthorityId((p) => p ?? uid);
          setRecordForwardUserId((p) => p ?? uid);
        }
      } else {
        const [incList, meetList, prof] = await Promise.all([
          erpApi.behaviour.getIncidents({ scope: 'all', student_id: studentIdParam }),
          erpApi.behaviour.getParentMeetings({ student_id: studentIdParam }).catch(() => []),
          role === 'student'
            ? erpApi.profile.getStudentProfile().catch(() => null)
            : Promise.resolve(null),
        ]);
        setIncidents(incList);
        setMeetings(meetList);

        const resolvedSid = studentIdParam ?? (prof?.id ? String(prof.id) : undefined);
        if (resolvedSid) {
          const hist = await erpApi.behaviour.getStudentHistory(resolvedSid).catch(() => null);
          setHistorySummary((hist?.summary as Record<string, unknown>) ?? null);
        } else {
          setHistorySummary(null);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load behaviour records');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isTeacher, scope, debouncedSearch, followupFilter, role, studentIdParam]);

  useEffect(() => {
    setLoading(true);
    loadData();
  }, [loadData]);

  const openIncidentDetail = async (inc: Record<string, unknown>) => {
    setSelectedIncident(inc);
    setDetailData(null);
    setAckRemarks('');
    setTeacherRemark('');
    setWorkflowMode(null);
    if (DATA_SOURCE === 'API') {
      try {
        const detail = await erpApi.behaviour.getIncidentDetail(Number(inc.id));
        setDetailData(detail);
      } catch {
        setDetailData(inc);
      }
    }
  };

  const handleAcknowledge = async () => {
    if (!selectedIncident) return;
    setActionLoading(true);
    try {
      await erpApi.behaviour.acknowledgeIncident(
        Number(selectedIncident.id),
        ackRemarks.trim() || 'Noted, thank you'
      );
      setSelectedIncident(null);
      setSuccessMsg('Behaviour incident acknowledged.');
      loadData();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to acknowledge.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleTeacherQuickAction = async (action: 'accept' | 'remark') => {
    if (!selectedIncident) return;
    const incId = Number(selectedIncident.id);
    setActionLoading(true);
    try {
      if (action === 'accept') {
        await erpApi.behaviour.acceptIncident(incId);
        setSuccessMsg('Incident accepted for review.');
      } else {
        if (!teacherRemark.trim()) {
          setActionLoading(false);
          return;
        }
        await erpApi.behaviour.addRemarks(incId, { remarks: teacherRemark.trim() });
        setSuccessMsg('Remark added.');
      }
      setSelectedIncident(null);
      loadData();
    } catch (err) {
      Alert.alert('Action Error', err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSubmitWorkflowModal = async () => {
    if (!selectedIncident || !workflowMode) return;
    const incId = Number(selectedIncident.id);
    setActionLoading(true);
    try {
      if (workflowMode === 'forward') {
        if (!wfAuthorityId || !wfReason.trim()) {
          Alert.alert('Validation', 'Select authority and enter reason.');
          setActionLoading(false);
          return;
        }
        const auth = authorities.find(
          (a) => Number(a.user_id ?? a.id) === wfAuthorityId
        );
        await erpApi.behaviour.forwardIncident(incId, {
          forward_to_role_code: String(auth?.role_code ?? 'principal'),
          forward_to_user_id: wfAuthorityId,
          priority: wfPriority,
          reason: wfReason.trim(),
          recommended_action: wfRemarks.trim() || undefined,
          expected_response_date: wfExpectedDate || null,
          notify_authority: true,
        });
        setSuccessMsg('Incident forwarded.');
      } else if (workflowMode === 'return') {
        if (!wfReason.trim()) {
          Alert.alert('Validation', 'Please enter a return reason.');
          setActionLoading(false);
          return;
        }
        await erpApi.behaviour.returnIncident(incId, {
          return_to_user_id: Number(
            activeDetail?.reported_by_user_id ?? activeDetail?.created_by ?? 0
          ) || undefined,
          return_reason: wfReason.trim(),
          additional_info_required: wfRemarks.trim() || undefined,
          expected_response_date: wfExpectedDate || null,
        });
        setSuccessMsg('Incident returned for clarification.');
      } else if (workflowMode === 'close') {
        await erpApi.behaviour.closeIncident(incId, {
          closure_reason_id: wfClosureReasonId,
          closure_remarks: wfRemarks.trim() || 'Closed by teacher',
          notify_reporting_teacher: true,
          notify_parent: true,
          student_visibility: true,
          parent_visibility: true,
        });
        setSuccessMsg('Incident closed.');
      } else if (workflowMode === 'reopen') {
        if (!wfReason.trim()) {
          Alert.alert('Validation', 'Please enter a reopen reason.');
          setActionLoading(false);
          return;
        }
        await erpApi.behaviour.reopenIncident(incId, {
          reopen_reason: wfReason.trim(),
          reopen_remarks: wfRemarks.trim() || undefined,
          new_priority: wfPriority,
        });
        setSuccessMsg('Incident reopened.');
      }
      setWorkflowMode(null);
      setSelectedIncident(null);
      loadData();
    } catch (err) {
      Alert.alert('Workflow Error', err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setActionLoading(false);
    }
  };

  const handlePickFiles = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*'],
        multiple: true,
        copyToCacheDirectory: true,
      });
      if (!res.canceled && res.assets?.length) {
        setPickedFiles((prev) => [...prev, ...res.assets]);
      }
    } catch {
      Alert.alert('Error', 'Unable to pick attachment.');
    }
  };

  const handleCreateIncident = async () => {
    if (selectedStudentIds.length === 0 || !incidentTitle.trim() || !incidentDesc.trim()) {
      Alert.alert('Validation', 'Select at least one student and enter title and description.');
      return;
    }
    setSubmittingRecord(true);
    try {
      const auth = authorities.find(
        (a) => Number(a.user_id ?? a.id) === recordForwardUserId
      );
      const payload: CreateBehaviourIncidentPayload = {
        student_ids: selectedStudentIds,
        behaviour_type_id: selectedTypeId,
        behaviour_category_id: selectedCatId,
        severity_id: selectedSevId,
        location_id: selectedLocationId,
        incident_date: incidentDate.trim() || todayISO(),
        incident_time: incidentTime.trim() || nowTime(),
        incident_title: incidentTitle.trim(),
        incident_description: incidentDesc.trim(),
        priority,
        points: Number(points) || 0,
        witness_details: witnessDetails.trim() || null,
        action_master_ids: selectedActionIds,
        teacher_remarks: teacherRemarksInput.trim() || null,
        student_visibility: studentVisibility,
        parent_visibility: parentVisibility,
        notify_parent: notifyParent,
        followup_required: followupRequired,
        followup_date: followupRequired ? followupDate.trim() || todayISO() : null,
        submit_mode: submitMode,
        ...(submitMode === 'close'
          ? {
              closure_reason_id: recordClosureReasonId,
              closure_remarks: recordClosureRemarks.trim() || null,
            }
          : {}),
        ...(submitMode === 'forward'
          ? {
              forward_to_role_code: String(auth?.role_code ?? 'principal'),
              forward_to_user_id: recordForwardUserId,
              forward_remarks: recordForwardRemarks.trim() || null,
            }
          : {}),
      };
      await erpApi.behaviour.createIncident(payload, pickedFiles);
      setShowRecordModal(false);
      setIncidentTitle('');
      setIncidentDesc('');
      setWitnessDetails('');
      setTeacherRemarksInput('');
      setPickedFiles([]);
      setSuccessMsg('Behaviour record saved.');
      loadData();
    } catch (err) {
      Alert.alert('Record Error', err instanceof Error ? err.message : 'Failed to save record.');
    } finally {
      setSubmittingRecord(false);
    }
  };

  const handleCreateFollowup = async () => {
    if (!fuStudentId || !fuNotes.trim()) {
      Alert.alert('Validation', 'Select student and enter follow-up notes.');
      return;
    }
    try {
      await erpApi.behaviour.createFollowup({
        student_id: fuStudentId,
        followup_date: fuDate,
        notes: fuNotes.trim(),
        status: 'pending',
      });
      setShowFollowupModal(false);
      setFuNotes('');
      setSuccessMsg('Follow-up scheduled.');
      loadData();
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Failed to create follow-up.');
    }
  };

  const handleCompleteFollowup = async (id: number) => {
    try {
      await erpApi.behaviour.updateFollowup(id, { status: 'completed' });
      setSuccessMsg('Follow-up marked completed.');
      loadData();
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Failed to update follow-up.');
    }
  };

  const handleCreateCounselling = async () => {
    if (!csStudentId || !csNotes.trim()) {
      Alert.alert('Validation', 'Select student and enter counselling notes.');
      return;
    }
    try {
      await erpApi.behaviour.createCounselling({
        student_id: csStudentId,
        session_date: csDate,
        notes: csNotes.trim(),
        status: 'scheduled',
      });
      setShowCounsellingModal(false);
      setCsNotes('');
      setSuccessMsg('Counselling session saved.');
      loadData();
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Failed to create counselling.');
    }
  };

  const handleCreateMeeting = async () => {
    if (!mtStudentId || !mtReason.trim()) {
      Alert.alert('Validation', 'Select student and enter meeting reason.');
      return;
    }
    try {
      await erpApi.behaviour.createParentMeeting({
        student_id: mtStudentId,
        reason: mtReason.trim(),
        meeting_date: mtDate,
        meeting_time: mtTime,
        location: mtLocation.trim() || 'School Office',
      });
      setShowMeetingModal(false);
      setMtReason('');
      setSuccessMsg('Parent meeting scheduled.');
      loadData();
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Failed to schedule meeting.');
    }
  };

  const activeDetail = detailData ?? selectedIncident;
  const detailTimeline = useMemo(() => {
    if (!activeDetail) return [];
    const tl = activeDetail.timeline ?? activeDetail.activity_timeline;
    return Array.isArray(tl) ? (tl as Record<string, unknown>[]) : [];
  }, [activeDetail]);
  const detailAttachments = useMemo(() => {
    if (!activeDetail) return [];
    const atts = activeDetail.attachments ?? activeDetail.attachment_paths;
    return Array.isArray(atts) ? atts : [];
  }, [activeDetail]);

  const bTypes = asArray(bootstrap.behaviour_types ?? bootstrap.types);
  const bCats = asArray(bootstrap.behaviour_categories ?? bootstrap.categories);
  const bSevs = asArray(bootstrap.severities);
  const bLocations = asArray(bootstrap.locations);
  const bActions = asArray(bootstrap.actions ?? bootstrap.action_masters);
  const bClosures = asArray(bootstrap.closure_reasons);
  const authorities = asArray(bootstrap.authorities ?? bootstrap.forwarding_authorities);

  const dashSummary =
    (dashboardData.summary as Record<string, unknown>) ??
    (dashboardData.cards as Record<string, unknown>) ??
    dashboardData;

  return (
    <View style={styles.container}>
      <AppHeader
        title="Behaviour"
        subtitle={isTeacher ? 'Manage student behaviour & workflow' : 'Behaviour & Conduct'}
        showBack
        onBackPress={() => router.back()}
        unreadCount={unreadNotifications}
        onNotificationPress={() => router.push('/screen/notifications' as never)}
        rightElement={
          isTeacher ? (
            <TouchableOpacity style={styles.addBtn} onPress={() => setShowRecordModal(true)}>
              <Plus size={18} color={BrandColors.white} />
            </TouchableOpacity>
          ) : undefined
        }
      />

      {role === 'parent' && children.length > 1 ? (
        <View style={styles.childWrap}>
          <ChildSelector
            childrenList={children}
            selectedChildId={selectedChildId}
            onSelectChild={switchChild}
          />
        </View>
      ) : null}

      {/* Top Tabs */}
      {isTeacher ? (
        <View style={styles.tabRow}>
          {(['incidents', 'followups', 'counselling', 'meetings'] as TeacherTab[]).map((t) => {
            const active = tab === t;
            const label =
              t === 'incidents'
                ? 'Incidents'
                : t === 'followups'
                  ? 'Follow-ups'
                  : t === 'counselling'
                    ? 'Counselling'
                    : 'Meetings';
            return (
              <TouchableOpacity
                key={t}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
                onPress={() => setTab(t)}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]} numberOfLines={1}>
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ) : (
        <View style={styles.tabRow}>
          <TouchableOpacity
            style={[styles.tabBtn, tab === 'incidents' && styles.tabBtnActive]}
            onPress={() => setTab('incidents')}
          >
            <Text style={[styles.tabText, tab === 'incidents' && styles.tabTextActive]}>
              Incidents ({incidents.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabBtn, tab === 'meetings' && styles.tabBtnActive]}
            onPress={() => setTab('meetings')}
          >
            <Text style={[styles.tabText, tab === 'meetings' && styles.tabTextActive]}>
              Parent Meetings ({meetings.length})
            </Text>
          </TouchableOpacity>
        </View>
      )}

      <ScrollView
        contentContainerStyle={styles.content}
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
        {/* Teacher Dashboard KPI Strip */}
        {isTeacher && tab === 'incidents' && Object.keys(dashSummary).length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.kpiRow}
          >
            {[
              { label: 'My Recorded', val: dashSummary.my_recorded ?? dashSummary.total ?? 0 },
              { label: 'Positive', val: dashSummary.positive ?? dashSummary.positive_count ?? 0 },
              { label: 'Negative', val: dashSummary.negative ?? dashSummary.negative_count ?? 0 },
              { label: 'Open', val: dashSummary.open ?? dashSummary.open_count ?? 0 },
              { label: 'Received', val: dashSummary.received ?? 0 },
              { label: 'Forwarded', val: dashSummary.forwarded ?? 0 },
              { label: 'Follow-ups', val: dashSummary.pending_followups ?? 0 },
              { label: 'Closed', val: dashSummary.closed ?? dashSummary.closed_count ?? 0 },
            ].map((k) => (
              <View key={k.label} style={styles.kpiCard}>
                <Text style={styles.kpiVal}>{String(k.val)}</Text>
                <Text style={styles.kpiLabel}>{k.label}</Text>
              </View>
            ))}
          </ScrollView>
        ) : null}

        {/* Student/Parent Summary Strip */}
        {!isTeacher && historySummary ? (
          <View style={styles.summaryRow}>
            <View style={styles.summaryBox}>
              <Text style={styles.summaryVal}>
                {String(historySummary.positive_count ?? 0)}
              </Text>
              <Text style={styles.summaryLabel}>Positive</Text>
            </View>
            <View style={styles.summaryBox}>
              <Text style={[styles.summaryVal, { color: BrandColors.danger }]}>
                {String(historySummary.negative_count ?? 0)}
              </Text>
              <Text style={styles.summaryLabel}>Negative</Text>
            </View>
            <View style={styles.summaryBox}>
              <Text style={styles.summaryVal}>{String(historySummary.net_points ?? 0)}</Text>
              <Text style={styles.summaryLabel}>Net Points</Text>
            </View>
          </View>
        ) : null}

        {/* Teacher Incidents Scope & Search */}
        {isTeacher && tab === 'incidents' ? (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.scopeRow}
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'my_recorded', label: 'My Recorded' },
                  { id: 'received', label: 'Received' },
                  { id: 'forwarded', label: 'Forwarded' },
                  { id: 'closed', label: 'Closed' },
                ] as const
              ).map((sc) => (
                <TouchableOpacity
                  key={sc.id}
                  style={[styles.scopeChip, scope === sc.id && styles.scopeChipActive]}
                  onPress={() => setScope(sc.id)}
                >
                  <Text style={[styles.scopeText, scope === sc.id && styles.scopeTextActive]}>
                    {sc.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={styles.searchBox}>
              <Search size={16} color={BrandColors.textMuted} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search incidents..."
                placeholderTextColor={BrandColors.textMuted}
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery ? (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <X size={16} color={BrandColors.textMuted} />
                </TouchableOpacity>
              ) : null}
            </View>
          </>
        ) : null}

        {loading ? (
          <LoadingSkeleton lines={4} cardHeight={100} />
        ) : error ? (
          <ErrorView message={error} onRetry={loadData} />
        ) : tab === 'followups' && isTeacher ? (
          <>
            <View style={styles.actionHeaderRow}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.scopeRow}
              >
                {['all', 'pending', 'in_progress', 'completed', 'overdue'].map((st) => (
                  <TouchableOpacity
                    key={st}
                    style={[styles.scopeChip, followupFilter === st && styles.scopeChipActive]}
                    onPress={() => setFollowupFilter(st)}
                  >
                    <Text
                      style={[
                        styles.scopeText,
                        followupFilter === st && styles.scopeTextActive,
                      ]}
                    >
                      {st.replace('_', ' ').toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <TouchableOpacity
                style={styles.inlineAddBtn}
                onPress={() => setShowFollowupModal(true)}
              >
                <Plus size={14} color={BrandColors.white} />
                <Text style={styles.inlineAddText}>Add</Text>
              </TouchableOpacity>
            </View>

            {followups.length === 0 ? (
              <EmptyState title="No Follow-ups" description="No follow-ups in this status." />
            ) : (
              followups.map((f, idx) => (
                <View key={String(f.id ?? idx)} style={styles.card}>
                  <View style={styles.cardTop}>
                    <Text style={styles.cardTitle}>
                      {String(f.student_name ?? `Follow-up #${f.id ?? idx + 1}`)}
                    </Text>
                    <View style={styles.statusPill}>
                      <Text style={styles.statusText}>
                        {String(f.status ?? 'pending').toUpperCase()}
                      </Text>
                    </View>
                  </View>
                  {f.followup_date ? (
                    <Text style={styles.metaText}>Date: {String(f.followup_date)}</Text>
                  ) : null}
                  {f.notes || f.remarks ? (
                    <Text style={styles.body}>{String(f.notes ?? f.remarks)}</Text>
                  ) : null}
                  {String(f.status ?? '').toLowerCase() !== 'completed' && f.id ? (
                    <TouchableOpacity
                      style={styles.completeBtn}
                      onPress={() => handleCompleteFollowup(Number(f.id))}
                    >
                      <CheckCircle2 size={14} color={BrandColors.success} />
                      <Text style={styles.completeBtnText}>Mark Completed</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ))
            )}
          </>
        ) : tab === 'counselling' && isTeacher ? (
          <>
            <View style={styles.actionHeaderRow}>
              <Text style={styles.sectionSubTitle}>Counselling Sessions</Text>
              <TouchableOpacity
                style={styles.inlineAddBtn}
                onPress={() => setShowCounsellingModal(true)}
              >
                <Plus size={14} color={BrandColors.white} />
                <Text style={styles.inlineAddText}>Add Session</Text>
              </TouchableOpacity>
            </View>

            {counsellingList.length === 0 ? (
              <EmptyState
                title="No Counselling Sessions"
                description="No counselling sessions recorded yet."
              />
            ) : (
              counsellingList.map((c, idx) => (
                <View key={String(c.id ?? idx)} style={styles.card}>
                  <View style={styles.cardTop}>
                    <Text style={styles.cardTitle}>
                      {String(c.student_name ?? `Session #${c.id ?? idx + 1}`)}
                    </Text>
                    <View style={styles.statusPill}>
                      <Text style={styles.statusText}>
                        {String(c.status ?? 'scheduled').toUpperCase()}
                      </Text>
                    </View>
                  </View>
                  {c.session_date ? (
                    <Text style={styles.metaText}>Date: {String(c.session_date)}</Text>
                  ) : null}
                  {c.notes || c.summary ? (
                    <Text style={styles.body}>{String(c.notes ?? c.summary)}</Text>
                  ) : null}
                </View>
              ))
            )}
          </>
        ) : tab === 'meetings' ? (
          <>
            {isTeacher && (
              <View style={styles.actionHeaderRow}>
                <Text style={styles.sectionSubTitle}>Parent Meetings</Text>
                <TouchableOpacity
                  style={styles.inlineAddBtn}
                  onPress={() => setShowMeetingModal(true)}
                >
                  <Plus size={14} color={BrandColors.white} />
                  <Text style={styles.inlineAddText}>Schedule</Text>
                </TouchableOpacity>
              </View>
            )}
            {meetings.length === 0 ? (
              <EmptyState
                title="No parent meetings"
                description="No parent meeting requests for behaviour incidents."
                icon={<Users size={28} color={BrandColors.primary} />}
              />
            ) : (
              meetings.map((m, idx) => (
                <View key={String(m.id ?? idx)} style={styles.card}>
                  <View style={styles.cardTop}>
                    <Text style={styles.cardTitle}>
                      {String(m.student_name ?? m.title ?? 'Parent Meeting')}
                    </Text>
                    <View style={styles.statusPill}>
                      <Text style={styles.statusText}>
                        {String(m.status ?? 'scheduled').toUpperCase()}
                      </Text>
                    </View>
                  </View>
                  {m.meeting_date ? (
                    <Text style={styles.metaText}>
                      Date: {String(m.meeting_date)} {m.meeting_time ? `• ${m.meeting_time}` : ''}
                    </Text>
                  ) : null}
                  {m.reason || m.remarks || m.agenda ? (
                    <Text style={styles.body}>{String(m.reason ?? m.remarks ?? m.agenda)}</Text>
                  ) : null}
                </View>
              ))
            )}
          </>
        ) : incidents.length === 0 ? (
          <EmptyState
            title="No behaviour records"
            description={
              isTeacher
                ? 'Tap + in the header to record a behaviour incident.'
                : 'No behaviour incidents recorded yet.'
            }
            icon={<Award size={28} color={BrandColors.primary} />}
            actionLabel={isTeacher ? 'Record Behaviour' : undefined}
            onAction={isTeacher ? () => setShowRecordModal(true) : undefined}
          />
        ) : (
          incidents.map((inc, idx) => {
            const pts = Number(inc.points ?? 0);
            const isPositive =
              pts >= 0 && String(inc.behaviour_type_name ?? '').toLowerCase() !== 'negative';
            return (
              <TouchableOpacity
                key={String(inc.id ?? idx)}
                activeOpacity={0.85}
                style={styles.card}
                onPress={() => openIncidentDetail(inc)}
              >
                <View style={styles.cardTop}>
                  <View style={styles.typeBadge}>
                    {isPositive ? (
                      <ThumbsUp size={12} color={BrandColors.success} />
                    ) : (
                      <ShieldAlert size={12} color={BrandColors.danger} />
                    )}
                    <Text
                      style={[
                        styles.typeText,
                        { color: isPositive ? BrandColors.success : BrandColors.danger },
                      ]}
                    >
                      {String(inc.behaviour_type_name ?? inc.category_name ?? 'Behaviour')}
                    </Text>
                  </View>
                  <View style={styles.badgeGroup}>
                    {pts !== 0 ? (
                      <Text
                        style={[
                          styles.pointsText,
                          { color: pts > 0 ? BrandColors.success : BrandColors.danger },
                        ]}
                      >
                        {pts > 0 ? `+${pts}` : pts} pts
                      </Text>
                    ) : null}
                    <View style={styles.statusPill}>
                      <Text style={styles.statusText}>
                        {String(inc.status ?? 'open').toUpperCase()}
                      </Text>
                    </View>
                  </View>
                </View>

                <Text style={styles.cardTitle}>
                  {String(inc.incident_title ?? 'Behaviour Incident')}
                </Text>
                {inc.incident_description ? (
                  <Text style={styles.body} numberOfLines={2}>
                    {String(inc.incident_description)}
                  </Text>
                ) : null}

                <View style={styles.metaRow}>
                  {inc.student_name ? (
                    <Text style={styles.metaText}>{String(inc.student_name)}</Text>
                  ) : null}
                  {inc.incident_date ? (
                    <View style={styles.dateItem}>
                      <Calendar size={12} color={BrandColors.textSecondary} />
                      <Text style={styles.metaText}>{String(inc.incident_date)}</Text>
                    </View>
                  ) : null}
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      {/* Incident Detail Modal */}
      <Modal
        visible={Boolean(selectedIncident)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedIncident(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.cardTop}>
              <Text style={styles.modalTitle}>
                {String(activeDetail?.incident_title ?? 'Incident Details')}
              </Text>
              <TouchableOpacity onPress={() => setSelectedIncident(null)} hitSlop={8}>
                <X size={20} color={BrandColors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 360 }} contentContainerStyle={{ gap: 10 }}>
              <Text style={styles.metaText}>
                {String(activeDetail?.incident_date ?? '')} • Status:{' '}
                {String(activeDetail?.status ?? 'open').toUpperCase()}
              </Text>
              <Text style={styles.detailBody}>
                {String(activeDetail?.incident_description ?? '')}
              </Text>

              {detailAttachments.length > 0 ? (
                <View style={{ gap: 6 }}>
                  <Text style={styles.sectionLabel}>Attachments</Text>
                  {detailAttachments.map((att, i) => {
                    const path =
                      typeof att === 'string'
                        ? att
                        : String((att as Record<string, unknown>).file_path ?? '');
                    return (
                      <TouchableOpacity
                        key={`${path}-${i}`}
                        style={styles.attachBtn}
                        onPress={() => erpApi.behaviour.downloadAttachment(path)}
                      >
                        <Download size={14} color={BrandColors.primary} />
                        <Text style={styles.attachText}>{path.split('/').pop() || 'Download'}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : null}

              {detailTimeline.length > 0 ? (
                <View style={{ gap: 6 }}>
                  <Text style={styles.sectionLabel}>Timeline</Text>
                  {detailTimeline.map((tl, idx) => (
                    <View key={idx} style={styles.timelineItem}>
                      <CheckCircle2 size={14} color={BrandColors.primary} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.timelineTitle}>
                          {String(tl.action ?? tl.event ?? tl.title ?? 'Update')}
                        </Text>
                        {tl.created_at ? (
                          <Text style={styles.metaText}>{String(tl.created_at)}</Text>
                        ) : null}
                      </View>
                    </View>
                  ))}
                </View>
              ) : null}

              {role === 'parent' ? (
                <CustomInput
                  label="Acknowledgement Note (Optional)"
                  placeholder="Noted, thank you"
                  value={ackRemarks}
                  onChangeText={setAckRemarks}
                />
              ) : null}

              {isTeacher ? (
                <CustomInput
                  label="Add Remark"
                  placeholder="Add review remarks..."
                  value={teacherRemark}
                  onChangeText={setTeacherRemark}
                />
              ) : null}
            </ScrollView>

            {role === 'parent' ? (
              <CustomButton
                title="Acknowledge Update"
                loading={actionLoading}
                onPress={handleAcknowledge}
              />
            ) : null}

            {isTeacher ? (
              <View style={{ gap: 8 }}>
                <View style={styles.teacherActionRow}>
                  <CustomButton
                    title="Accept"
                    variant="secondary"
                    loading={actionLoading}
                    onPress={() => handleTeacherQuickAction('accept')}
                    style={{ flex: 1 }}
                  />
                  <CustomButton
                    title="Remark"
                    variant="outline"
                    loading={actionLoading}
                    onPress={() => handleTeacherQuickAction('remark')}
                    style={{ flex: 1 }}
                  />
                </View>
                <View style={styles.wfBtnRow}>
                  <TouchableOpacity
                    style={styles.wfChip}
                    onPress={() => {
                      setWfReason('');
                      setWfRemarks('');
                      setWorkflowMode('forward');
                    }}
                  >
                    <Forward size={13} color={BrandColors.primary} />
                    <Text style={styles.wfChipText}>Forward</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.wfChip}
                    onPress={() => {
                      setWfReason('');
                      setWfRemarks('');
                      setWorkflowMode('return');
                    }}
                  >
                    <RotateCcw size={13} color={BrandColors.warning} />
                    <Text style={[styles.wfChipText, { color: BrandColors.warning }]}>Return</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.wfChip}
                    onPress={() => {
                      setWfReason('');
                      setWfRemarks('');
                      setWorkflowMode('close');
                    }}
                  >
                    <CheckCircle2 size={13} color={BrandColors.success} />
                    <Text style={[styles.wfChipText, { color: BrandColors.success }]}>Close</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.wfChip}
                    onPress={() => {
                      setWfReason('');
                      setWfRemarks('');
                      setWorkflowMode('reopen');
                    }}
                  >
                    <RotateCcw size={13} color={BrandColors.danger} />
                    <Text style={[styles.wfChipText, { color: BrandColors.danger }]}>Reopen</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* Workflow Action Modal (Forward / Return / Close / Reopen) */}
      <Modal
        visible={Boolean(workflowMode)}
        transparent
        animationType="fade"
        onRequestClose={() => setWorkflowMode(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.cardTop}>
              <Text style={styles.modalTitle}>
                {workflowMode === 'forward'
                  ? 'Forward Incident'
                  : workflowMode === 'return'
                    ? 'Return Incident'
                    : workflowMode === 'close'
                      ? 'Close Incident'
                      : 'Reopen Incident'}
              </Text>
              <TouchableOpacity onPress={() => setWorkflowMode(null)}>
                <X size={20} color={BrandColors.textSecondary} />
              </TouchableOpacity>
            </View>

            {workflowMode === 'forward' && authorities.length > 0 && (
              <View style={{ gap: 6 }}>
                <Text style={styles.sectionLabel}>Forward To</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {authorities.map((a) => {
                    const uid = Number(a.user_id ?? a.id);
                    const active = wfAuthorityId === uid;
                    return (
                      <TouchableOpacity
                        key={uid}
                        style={[styles.scopeChip, active && styles.scopeChipActive]}
                        onPress={() => setWfAuthorityId(uid)}
                      >
                        <Text style={[styles.scopeText, active && styles.scopeTextActive]}>
                          {labelOf(a, `User #${uid}`)}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            {workflowMode === 'close' && bClosures.length > 0 && (
              <View style={{ gap: 6 }}>
                <Text style={styles.sectionLabel}>Closure Reason</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {bClosures.map((cr) => {
                    const cid = Number(cr.id);
                    const active = wfClosureReasonId === cid;
                    return (
                      <TouchableOpacity
                        key={cid}
                        style={[styles.scopeChip, active && styles.scopeChipActive]}
                        onPress={() => setWfClosureReasonId(cid)}
                      >
                        <Text style={[styles.scopeText, active && styles.scopeTextActive]}>
                          {labelOf(cr, 'Reason')}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            {workflowMode !== 'close' && (
              <CustomInput
                label="Reason *"
                placeholder="Enter reason..."
                value={wfReason}
                onChangeText={setWfReason}
              />
            )}

            <CustomInput
              label={workflowMode === 'close' ? 'Closure Remarks' : 'Additional Notes'}
              placeholder="Enter remarks..."
              multiline
              value={wfRemarks}
              onChangeText={setWfRemarks}
            />

            {(workflowMode === 'forward' || workflowMode === 'return') && (
              <CustomInput
                label="Expected Response Date (YYYY-MM-DD)"
                placeholder="2026-12-24"
                value={wfExpectedDate}
                onChangeText={setWfExpectedDate}
              />
            )}

            <CustomButton
              title="Confirm"
              loading={actionLoading}
              onPress={handleSubmitWorkflowModal}
            />
          </View>
        </View>
      </Modal>

      {/* Teacher Record Behaviour Modal */}
      <Modal
        visible={showRecordModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowRecordModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { maxHeight: '90%' }]}>
            <View style={styles.cardTop}>
              <Text style={styles.modalTitle}>Record Behaviour</Text>
              <TouchableOpacity onPress={() => setShowRecordModal(false)} hitSlop={8}>
                <X size={20} color={BrandColors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ gap: 10 }} showsVerticalScrollIndicator={false}>
              {/* Students Multi-select Dropdown */}
              <Text style={styles.sectionLabel}>Students * ({selectedStudentIds.length} selected)</Text>
              <TouchableOpacity
                style={styles.dropdownTrigger}
                onPress={() => setOpenDropdown((p) => (p === 'students' ? null : 'students'))}
              >
                <Text style={styles.dropdownText} numberOfLines={1}>
                  {selectedStudentIds.length > 0
                    ? authStudents
                        .filter((s) => selectedStudentIds.includes(Number(s.student_id ?? s.id)))
                        .map((s) =>
                          String(
                            s.full_name ??
                              `${s.first_name ?? ''} ${s.last_name ?? ''}`.trim()
                          )
                        )
                        .join(', ')
                    : 'Select student(s)'}
                </Text>
                <ChevronDown size={17} color={BrandColors.textSecondary} />
              </TouchableOpacity>
              {openDropdown === 'students' && (
                <View style={styles.dropdownMenu}>
                  <ScrollView style={{ maxHeight: 160 }} nestedScrollEnabled>
                    {authStudents.map((s, idx) => {
                      const sid = Number(s.student_id ?? s.id);
                      const active = selectedStudentIds.includes(sid);
                      const name = String(
                        s.full_name ??
                          (`${s.first_name ?? ''} ${s.last_name ?? ''}`.trim() || `Student #${sid}`)
                      );
                      return (
                        <TouchableOpacity
                          key={sid}
                          style={[
                            styles.dropdownItem,
                            idx > 0 && styles.dropdownItemBorder,
                            active && styles.dropdownItemActive,
                          ]}
                          onPress={() =>
                            setSelectedStudentIds((prev) =>
                              prev.includes(sid) ? prev.filter((id) => id !== sid) : [...prev, sid]
                            )
                          }
                        >
                          <Text style={styles.dropdownItemText}>{name}</Text>
                          {active && <Check size={15} color={BrandColors.primary} />}
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              {/* Type & Category Dropdowns */}
              {bTypes.length > 0 && (
                <>
                  <Text style={styles.sectionLabel}>Behaviour Type *</Text>
                  <TouchableOpacity
                    style={styles.dropdownTrigger}
                    onPress={() => setOpenDropdown((p) => (p === 'type' ? null : 'type'))}
                  >
                    <Text style={styles.dropdownText}>
                      {labelOf(bTypes.find((t) => Number(t.id) === selectedTypeId) ?? {}, 'Select type')}
                    </Text>
                    <ChevronDown size={17} color={BrandColors.textSecondary} />
                  </TouchableOpacity>
                  {openDropdown === 'type' && (
                    <View style={styles.dropdownMenu}>
                      {bTypes.map((t, idx) => {
                        const tid = Number(t.id);
                        const active = selectedTypeId === tid;
                        return (
                          <TouchableOpacity
                            key={tid}
                            style={[
                              styles.dropdownItem,
                              idx > 0 && styles.dropdownItemBorder,
                              active && styles.dropdownItemActive,
                            ]}
                            onPress={() => {
                              setSelectedTypeId(tid);
                              setOpenDropdown(null);
                            }}
                          >
                            <Text style={styles.dropdownItemText}>{labelOf(t)}</Text>
                            {active && <Check size={15} color={BrandColors.primary} />}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </>
              )}

              {bCats.length > 0 && (
                <>
                  <Text style={styles.sectionLabel}>Category *</Text>
                  <TouchableOpacity
                    style={styles.dropdownTrigger}
                    onPress={() => setOpenDropdown((p) => (p === 'category' ? null : 'category'))}
                  >
                    <Text style={styles.dropdownText}>
                      {labelOf(bCats.find((c) => Number(c.id) === selectedCatId) ?? {}, 'Select category')}
                    </Text>
                    <ChevronDown size={17} color={BrandColors.textSecondary} />
                  </TouchableOpacity>
                  {openDropdown === 'category' && (
                    <View style={styles.dropdownMenu}>
                      {bCats.map((c, idx) => {
                        const cid = Number(c.id);
                        const active = selectedCatId === cid;
                        return (
                          <TouchableOpacity
                            key={cid}
                            style={[
                              styles.dropdownItem,
                              idx > 0 && styles.dropdownItemBorder,
                              active && styles.dropdownItemActive,
                            ]}
                            onPress={() => {
                              setSelectedCatId(cid);
                              setOpenDropdown(null);
                            }}
                          >
                            <Text style={styles.dropdownItemText}>{labelOf(c)}</Text>
                            {active && <Check size={15} color={BrandColors.primary} />}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </>
              )}

              {bSevs.length > 0 && (
                <>
                  <Text style={styles.sectionLabel}>Severity *</Text>
                  <TouchableOpacity
                    style={styles.dropdownTrigger}
                    onPress={() => setOpenDropdown((p) => (p === 'severity' ? null : 'severity'))}
                  >
                    <Text style={styles.dropdownText}>
                      {labelOf(bSevs.find((s) => Number(s.id) === selectedSevId) ?? {}, 'Select severity')}
                    </Text>
                    <ChevronDown size={17} color={BrandColors.textSecondary} />
                  </TouchableOpacity>
                  {openDropdown === 'severity' && (
                    <View style={styles.dropdownMenu}>
                      {bSevs.map((s, idx) => {
                        const sid = Number(s.id);
                        const active = selectedSevId === sid;
                        return (
                          <TouchableOpacity
                            key={sid}
                            style={[
                              styles.dropdownItem,
                              idx > 0 && styles.dropdownItemBorder,
                              active && styles.dropdownItemActive,
                            ]}
                            onPress={() => {
                              setSelectedSevId(sid);
                              setOpenDropdown(null);
                            }}
                          >
                            <Text style={styles.dropdownItemText}>{labelOf(s)}</Text>
                            {active && <Check size={15} color={BrandColors.primary} />}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </>
              )}

              {bLocations.length > 0 && (
                <>
                  <Text style={styles.sectionLabel}>Location</Text>
                  <TouchableOpacity
                    style={styles.dropdownTrigger}
                    onPress={() => setOpenDropdown((p) => (p === 'location' ? null : 'location'))}
                  >
                    <Text style={styles.dropdownText}>
                      {labelOf(
                        bLocations.find((l) => Number(l.id) === selectedLocationId) ?? {},
                        'Select location'
                      )}
                    </Text>
                    <ChevronDown size={17} color={BrandColors.textSecondary} />
                  </TouchableOpacity>
                  {openDropdown === 'location' && (
                    <View style={styles.dropdownMenu}>
                      {bLocations.map((l, idx) => {
                        const lid = Number(l.id);
                        const active = selectedLocationId === lid;
                        return (
                          <TouchableOpacity
                            key={lid}
                            style={[
                              styles.dropdownItem,
                              idx > 0 && styles.dropdownItemBorder,
                              active && styles.dropdownItemActive,
                            ]}
                            onPress={() => {
                              setSelectedLocationId(lid);
                              setOpenDropdown(null);
                            }}
                          >
                            <Text style={styles.dropdownItemText}>{labelOf(l)}</Text>
                            {active && <Check size={15} color={BrandColors.primary} />}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </>
              )}

              {bActions.length > 0 && (
                <>
                  <Text style={styles.sectionLabel}>Action Taken</Text>
                  <TouchableOpacity
                    style={styles.dropdownTrigger}
                    onPress={() => setOpenDropdown((p) => (p === 'action' ? null : 'action'))}
                  >
                    <Text style={styles.dropdownText} numberOfLines={1}>
                      {selectedActionIds.length > 0
                        ? bActions
                            .filter((a) => selectedActionIds.includes(Number(a.id)))
                            .map((a) => labelOf(a))
                            .join(', ')
                        : 'Select action(s)'}
                    </Text>
                    <ChevronDown size={17} color={BrandColors.textSecondary} />
                  </TouchableOpacity>
                  {openDropdown === 'action' && (
                    <View style={styles.dropdownMenu}>
                      {bActions.map((a, idx) => {
                        const aid = Number(a.id);
                        const active = selectedActionIds.includes(aid);
                        return (
                          <TouchableOpacity
                            key={aid}
                            style={[
                              styles.dropdownItem,
                              idx > 0 && styles.dropdownItemBorder,
                              active && styles.dropdownItemActive,
                            ]}
                            onPress={() =>
                              setSelectedActionIds((prev) =>
                                prev.includes(aid) ? prev.filter((id) => id !== aid) : [...prev, aid]
                              )
                            }
                          >
                            <Text style={styles.dropdownItemText}>{labelOf(a)}</Text>
                            {active && <Check size={15} color={BrandColors.primary} />}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </>
              )}

              <CustomInput
                label="Incident Title *"
                placeholder="e.g. Helping Classmates"
                value={incidentTitle}
                onChangeText={setIncidentTitle}
              />
              <CustomInput
                label="Description *"
                placeholder="Describe what happened..."
                multiline
                value={incidentDesc}
                onChangeText={setIncidentDesc}
              />
              <View style={styles.row2}>
                <View style={{ flex: 1 }}>
                  <CustomInput
                    label="Date (YYYY-MM-DD)"
                    value={incidentDate}
                    onChangeText={setIncidentDate}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <CustomInput
                    label="Time (HH:MM:SS)"
                    value={incidentTime}
                    onChangeText={setIncidentTime}
                  />
                </View>
              </View>
              <View style={styles.row2}>
                <View style={{ flex: 1 }}>
                  <CustomInput
                    label="Points"
                    keyboardType="numeric"
                    value={points}
                    onChangeText={setPoints}
                  />
                </View>
                <View style={{ flex: 1, justifyContent: 'flex-end' }}>
                  <Text style={styles.sectionLabel}>Priority</Text>
                  <TouchableOpacity
                    style={styles.dropdownTrigger}
                    onPress={() => setOpenDropdown((p) => (p === 'priority' ? null : 'priority'))}
                  >
                    <Text style={styles.dropdownText}>{priority.toUpperCase()}</Text>
                    <ChevronDown size={16} color={BrandColors.textSecondary} />
                  </TouchableOpacity>
                </View>
              </View>
              {openDropdown === 'priority' && (
                <View style={styles.dropdownMenu}>
                  {(['low', 'normal', 'high', 'urgent'] as const).map((pr, idx) => (
                    <TouchableOpacity
                      key={pr}
                      style={[
                        styles.dropdownItem,
                        idx > 0 && styles.dropdownItemBorder,
                        priority === pr && styles.dropdownItemActive,
                      ]}
                      onPress={() => {
                        setPriority(pr);
                        setOpenDropdown(null);
                      }}
                    >
                      <Text style={styles.dropdownItemText}>{pr.toUpperCase()}</Text>
                      {priority === pr && <Check size={15} color={BrandColors.primary} />}
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              <CustomInput
                label="Teacher Remarks"
                placeholder="Keep it up..."
                value={teacherRemarksInput}
                onChangeText={setTeacherRemarksInput}
              />
              <CustomInput
                label="Witness Details (Optional)"
                placeholder="Names or notes..."
                value={witnessDetails}
                onChangeText={setWitnessDetails}
              />

              {/* Visibility & Follow-up Toggles */}
              <View style={styles.switchRow}>
                <Text style={styles.sectionLabel}>Visible to Student</Text>
                <Switch
                  value={studentVisibility}
                  onValueChange={setStudentVisibility}
                  trackColor={{ true: BrandColors.primary, false: BrandColors.border }}
                />
              </View>
              <View style={styles.switchRow}>
                <Text style={styles.sectionLabel}>Visible to Parent</Text>
                <Switch
                  value={parentVisibility}
                  onValueChange={setParentVisibility}
                  trackColor={{ true: BrandColors.primary, false: BrandColors.border }}
                />
              </View>
              <View style={styles.switchRow}>
                <Text style={styles.sectionLabel}>Notify Parent</Text>
                <Switch
                  value={notifyParent}
                  onValueChange={setNotifyParent}
                  trackColor={{ true: BrandColors.primary, false: BrandColors.border }}
                />
              </View>
              <View style={styles.switchRow}>
                <Text style={styles.sectionLabel}>Follow-up Required</Text>
                <Switch
                  value={followupRequired}
                  onValueChange={setFollowupRequired}
                  trackColor={{ true: BrandColors.primary, false: BrandColors.border }}
                />
              </View>
              {followupRequired && (
                <CustomInput
                  label="Follow-up Date (YYYY-MM-DD)"
                  value={followupDate}
                  onChangeText={setFollowupDate}
                />
              )}

              {/* Attachments */}
              <TouchableOpacity style={styles.attachPickerBtn} onPress={handlePickFiles}>
                <Paperclip size={15} color={BrandColors.primary} />
                <Text style={styles.attachPickerText}>
                  Attach Files ({pickedFiles.length})
                </Text>
              </TouchableOpacity>
              {pickedFiles.map((f, i) => (
                <View key={`${f.uri}-${i}`} style={styles.pickedFileRow}>
                  <Text style={styles.metaText} numberOfLines={1}>
                    {f.name}
                  </Text>
                  <TouchableOpacity
                    onPress={() => setPickedFiles((prev) => prev.filter((_, idx) => idx !== i))}
                  >
                    <X size={14} color={BrandColors.danger} />
                  </TouchableOpacity>
                </View>
              ))}

              {/* Submit Mode */}
              <Text style={styles.sectionLabel}>Submit Mode</Text>
              <View style={styles.wfBtnRow}>
                {(['submit', 'draft', 'close', 'forward'] as const).map((m) => (
                  <TouchableOpacity
                    key={m}
                    style={[styles.scopeChip, submitMode === m && styles.scopeChipActive]}
                    onPress={() => setSubmitMode(m)}
                  >
                    <Text style={[styles.scopeText, submitMode === m && styles.scopeTextActive]}>
                      {m.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {submitMode === 'close' && (
                <CustomInput
                  label="Closure Remarks"
                  placeholder="Closed directly..."
                  value={recordClosureRemarks}
                  onChangeText={setRecordClosureRemarks}
                />
              )}
              {submitMode === 'forward' && (
                <CustomInput
                  label="Forward Remarks"
                  placeholder="Forwarding for review..."
                  value={recordForwardRemarks}
                  onChangeText={setRecordForwardRemarks}
                />
              )}
            </ScrollView>

            <CustomButton
              title={submitMode === 'draft' ? 'Save Draft' : 'Save Behaviour Record'}
              loading={submittingRecord}
              onPress={handleCreateIncident}
            />
          </View>
        </View>
      </Modal>

      {/* Create Follow-up Modal */}
      <Modal
        visible={showFollowupModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowFollowupModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.cardTop}>
              <Text style={styles.modalTitle}>Schedule Follow-up</Text>
              <TouchableOpacity onPress={() => setShowFollowupModal(false)}>
                <X size={20} color={BrandColors.textSecondary} />
              </TouchableOpacity>
            </View>
            <CustomInput label="Follow-up Date (YYYY-MM-DD)" value={fuDate} onChangeText={setFuDate} />
            <CustomInput
              label="Notes *"
              placeholder="Follow-up action plan..."
              multiline
              value={fuNotes}
              onChangeText={setFuNotes}
            />
            <CustomButton title="Save Follow-up" onPress={handleCreateFollowup} />
          </View>
        </View>
      </Modal>

      {/* Create Counselling Modal */}
      <Modal
        visible={showCounsellingModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCounsellingModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.cardTop}>
              <Text style={styles.modalTitle}>Add Counselling Session</Text>
              <TouchableOpacity onPress={() => setShowCounsellingModal(false)}>
                <X size={20} color={BrandColors.textSecondary} />
              </TouchableOpacity>
            </View>
            <CustomInput label="Session Date (YYYY-MM-DD)" value={csDate} onChangeText={setCsDate} />
            <CustomInput
              label="Session Notes *"
              placeholder="Counselling summary..."
              multiline
              value={csNotes}
              onChangeText={setCsNotes}
            />
            <CustomButton title="Save Session" onPress={handleCreateCounselling} />
          </View>
        </View>
      </Modal>

      {/* Schedule Parent Meeting Modal */}
      <Modal
        visible={showMeetingModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowMeetingModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.cardTop}>
              <Text style={styles.modalTitle}>Schedule Parent Meeting</Text>
              <TouchableOpacity onPress={() => setShowMeetingModal(false)}>
                <X size={20} color={BrandColors.textSecondary} />
              </TouchableOpacity>
            </View>
            <CustomInput label="Meeting Date (YYYY-MM-DD)" value={mtDate} onChangeText={setMtDate} />
            <CustomInput label="Meeting Time (HH:MM:SS)" value={mtTime} onChangeText={setMtTime} />
            <CustomInput label="Location" value={mtLocation} onChangeText={setMtLocation} />
            <CustomInput
              label="Reason *"
              placeholder="Reason for parent meeting..."
              multiline
              value={mtReason}
              onChangeText={setMtReason}
            />
            <CustomButton title="Schedule Meeting" onPress={handleCreateMeeting} />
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
  container: { flex: 1, backgroundColor: BrandColors.background },
  addBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  childWrap: { padding: Spacing.lg, paddingBottom: 0 },
  tabRow: {
    flexDirection: 'row',
    margin: Spacing.lg,
    marginBottom: 0,
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: 4,
    borderWidth: 1,
    borderColor: BrandColors.border,
  },
  tabBtn: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: Radius.md },
  tabBtnActive: { backgroundColor: BrandColors.primary },
  tabText: { fontSize: 12, fontWeight: '600', color: BrandColors.textSecondary },
  tabTextActive: { color: BrandColors.white },
  content: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xxxl },
  kpiRow: { gap: 8 },
  kpiCard: {
    minWidth: 88,
    backgroundColor: BrandColors.card,
    borderRadius: Radius.md,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: BrandColors.border,
  },
  kpiVal: { fontSize: 18, fontWeight: '800', color: BrandColors.primary },
  kpiLabel: { fontSize: 11, fontWeight: '600', color: BrandColors.textSecondary, marginTop: 2 },
  summaryRow: { flexDirection: 'row', gap: Spacing.sm },
  summaryBox: {
    flex: 1,
    backgroundColor: BrandColors.card,
    borderRadius: Radius.md,
    padding: Spacing.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: BrandColors.border,
  },
  summaryVal: { fontSize: 18, fontWeight: '700', color: BrandColors.primary },
  summaryLabel: { fontSize: 11, color: BrandColors.textSecondary, marginTop: 2 },
  scopeRow: { gap: 8 },
  scopeChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: BrandColors.card,
    borderWidth: 1,
    borderColor: BrandColors.border,
  },
  scopeChipActive: { backgroundColor: BrandColors.primary, borderColor: BrandColors.primary },
  scopeText: { fontSize: 12, fontWeight: '600', color: BrandColors.textSecondary },
  scopeTextActive: { color: BrandColors.white },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: BrandColors.card,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: BrandColors.border,
    paddingHorizontal: 12,
    height: 42,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 13.5, color: BrandColors.text },
  actionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionSubTitle: { fontSize: 15, fontWeight: '700', color: BrandColors.text },
  inlineAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: BrandColors.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.md,
  },
  inlineAddText: { fontSize: 12.5, fontWeight: '700', color: BrandColors.white },
  completeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: Radius.sm,
    backgroundColor: BrandColors.successSoft,
  },
  completeBtnText: { fontSize: 12, fontWeight: '700', color: BrandColors.success },
  card: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: 8,
    borderWidth: 1,
    borderColor: BrandColors.border,
    ...Shadows.card,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: BrandColors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
  },
  typeText: { fontSize: 11, fontWeight: '700' },
  badgeGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pointsText: { fontSize: 12, fontWeight: '700' },
  statusPill: {
    backgroundColor: BrandColors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
  },
  statusText: { fontSize: 10, fontWeight: '700', color: BrandColors.primary },
  cardTitle: { fontSize: 15, fontWeight: '700', color: BrandColors.primary, flex: 1 },
  body: { fontSize: 13, color: BrandColors.text, lineHeight: 19 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dateItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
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
  modalTitle: { ...Typography.h3, color: BrandColors.primary, flex: 1 },
  detailBody: { fontSize: 14, color: BrandColors.text, lineHeight: 21 },
  sectionLabel: { ...Typography.label, color: BrandColors.primary },
  attachBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: BrandColors.primarySoft,
    padding: 8,
    borderRadius: Radius.sm,
  },
  attachText: { fontSize: 12, fontWeight: '600', color: BrandColors.primary },
  timelineItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  timelineTitle: { fontSize: 13, fontWeight: '600', color: BrandColors.primary },
  teacherActionRow: { flexDirection: 'row', gap: 8 },
  wfBtnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  wfChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: BrandColors.border,
    backgroundColor: BrandColors.background,
  },
  wfChipText: { fontSize: 12, fontWeight: '700', color: BrandColors.primary },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: BrandColors.background,
    borderWidth: 1,
    borderColor: BrandColors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  dropdownText: { flex: 1, fontSize: 13.5, fontWeight: '600', color: BrandColors.text },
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
  row2: { flexDirection: 'row', gap: 10 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  attachPickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: BrandColors.primary,
    borderRadius: Radius.md,
    paddingVertical: 10,
    backgroundColor: BrandColors.primarySoft,
  },
  attachPickerText: { fontSize: 13, fontWeight: '600', color: BrandColors.primary },
  pickedFileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: BrandColors.background,
    borderRadius: Radius.sm,
  },
});
