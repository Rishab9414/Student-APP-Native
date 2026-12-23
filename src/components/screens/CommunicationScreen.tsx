import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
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
  Archive,
  BellOff,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  Lock,
  MessageSquare,
  Paperclip,
  Plus,
  Send,
  X,
} from 'lucide-react-native';
import { tokenStore } from '@/api/tokenStore';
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
import { erpApi } from '@/services';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';

interface RecipientOption {
  key: string;
  label: string;
  recipient_kind: 'class_teacher' | 'subject_teacher' | 'department' | 'admin_principal';
  target_employee_id?: number | null;
  target_user_id?: number | null;
  department_id?: number | null;
  subject_id?: number | null;
  student_id?: number | null;
}

function extractRecipients(options: Record<string, unknown>): RecipientOption[] {
  const list: RecipientOption[] = [];
  const pushItem = (
    raw: Record<string, unknown>,
    defaultKind: RecipientOption['recipient_kind']
  ) => {
    const name = String(
      raw.full_name ?? raw.name ?? raw.teacher_name ?? raw.department_name ?? 'Recipient'
    );
    const sub = raw.subject_name ? ` (${raw.subject_name})` : '';
    list.push({
      key: `${defaultKind}-${raw.employee_id ?? raw.user_id ?? raw.department_id ?? raw.student_id ?? raw.id ?? list.length}`,
      label: `${name}${sub}`,
      recipient_kind: (raw.recipient_kind as RecipientOption['recipient_kind']) ?? defaultKind,
      target_employee_id:
        raw.employee_id != null ? Number(raw.employee_id) : raw.id != null ? Number(raw.id) : null,
      target_user_id: raw.user_id != null ? Number(raw.user_id) : null,
      department_id: raw.department_id != null ? Number(raw.department_id) : null,
      subject_id: raw.subject_id != null ? Number(raw.subject_id) : null,
      student_id: raw.student_id != null ? Number(raw.student_id) : null,
    });
  };

  if (options.class_teacher && typeof options.class_teacher === 'object') {
    pushItem(options.class_teacher as Record<string, unknown>, 'class_teacher');
  }
  const arrays: Array<[unknown, RecipientOption['recipient_kind']]> = [
    [options.recipients, 'subject_teacher'],
    [options.subject_teachers, 'subject_teacher'],
    [options.teachers, 'subject_teacher'],
    [options.parents, 'class_teacher'],
    [options.students, 'class_teacher'],
    [options.departments, 'department'],
    [options.admin_principal, 'admin_principal'],
    [options.admins, 'admin_principal'],
  ];
  for (const [arr, kind] of arrays) {
    if (Array.isArray(arr)) {
      for (const item of arr) {
        if (item && typeof item === 'object') {
          pushItem(item as Record<string, unknown>, kind);
        }
      }
    }
  }
  return list;
}

export function CommunicationScreen() {
  const { role, user, children, selectedChildId, switchChild } = useAuthStore();
  const unreadNotifications = useAppStore((s) => s.unreadNotifications);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'unread' | 'open' | 'resolved'>('all');

  const [conversations, setConversations] = useState<Record<string, unknown>[]>([]);
  const [chatDashboard, setChatDashboard] = useState<Record<string, unknown>>({});
  const [options, setOptions] = useState<Record<string, unknown>>({});
  const [ownStudentId, setOwnStudentId] = useState<number | null>(null);

  const isTeacher = role === 'teacher';

  // Compose Modal
  const [showCompose, setShowCompose] = useState(false);
  const [selectedRecipientIdx, setSelectedRecipientIdx] = useState(0);
  const [recipientDropdownOpen, setRecipientDropdownOpen] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
  const [convType, setConvType] = useState<'one_to_one' | 'department' | 'group'>('one_to_one');
  const [subject, setSubject] = useState('');
  const [initialMessage, setInitialMessage] = useState('');
  const [priority, setPriority] = useState<'low' | 'normal' | 'high' | 'urgent'>('normal');
  const [creating, setCreating] = useState(false);

  // Thread Internal Note toggle
  const [isInternalNote, setIsInternalNote] = useState(false);

  // Teacher Availability Modal
  const [showAvailability, setShowAvailability] = useState(false);
  const [availEnabled, setAvailEnabled] = useState(true);
  const [availStart, setAvailStart] = useState('09:00');
  const [availEnd, setAvailEnd] = useState('17:00');
  const [availNote, setAvailNote] = useState('');
  const [savingAvail, setSavingAvail] = useState(false);

  // Thread Detail View
  const [activeConv, setActiveConv] = useState<Record<string, unknown> | null>(null);
  const [messages, setMessages] = useState<Record<string, unknown>[]>([]);
  const [loadingThread, setLoadingThread] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [sending, setSending] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [typingUser, setTypingUser] = useState<string | null>(null);

  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const studentIdParam = role === 'parent' ? selectedChildId ?? undefined : undefined;

  const recipients = useMemo(() => extractRecipients(options), [options]);

  const loadInbox = useCallback(async () => {
    setError(null);
    if (DATA_SOURCE === 'MOCK') {
      setConversations([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      const [convList, opts, stuProf, dashRes] = await Promise.all([
        erpApi.chat.getMyConversations({
          student_id: studentIdParam,
          search: search.trim() || undefined,
          unread_only: filter === 'unread' ? true : undefined,
          status_filter: filter === 'open' || filter === 'resolved' ? filter : undefined,
          archived: false,
          limit: 50,
          offset: 0,
        }),
        erpApi.chat.getOptions(studentIdParam).catch(() => ({} as Record<string, unknown>)),
        role === 'student' ? erpApi.profile.getStudentProfile().catch(() => null) : Promise.resolve(null),
        erpApi.chat.getDashboard().catch(() => ({} as Record<string, unknown>)),
      ]);
      setConversations(convList);
      setOptions(opts);
      setChatDashboard(dashRes);
      const cats = Array.isArray(opts?.categories)
        ? (opts.categories as Record<string, unknown>[])
        : [];
      if (cats[0]?.id && selectedCategoryId == null) {
        setSelectedCategoryId(Number(cats[0].id));
      }
      const resolvedId =
        opts?.selected_student_id ??
        opts?.student_id ??
        (opts?.student as Record<string, unknown> | undefined)?.id ??
        stuProf?.id ??
        null;
      if (resolvedId != null) {
        setOwnStudentId(Number(resolvedId));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load conversations');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [studentIdParam, search, filter]);

  useEffect(() => {
    setLoading(true);
    loadInbox();
  }, [loadInbox]);

  const openThread = useCallback(async (conv: Record<string, unknown>) => {
    const convId = Number(conv.id ?? conv.conversation_id);
    setActiveConv(conv);
    setLoadingThread(true);
    setTypingUser(null);
    try {
      const detail = await erpApi.chat.getConversationDetail(convId, { limit: 50 });
      const msgs = Array.isArray(detail.messages) ? (detail.messages as Record<string, unknown>[]) : [];
      setMessages(msgs);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to load messages.');
    } finally {
      setLoadingThread(false);
    }
  }, []);

  // WebSocket real-time connection while inside an active thread
  useEffect(() => {
    if (!activeConv || DATA_SOURCE !== 'API') return;
    const convId = Number(activeConv.id ?? activeConv.conversation_id);
    let closed = false;

    (async () => {
      const token = await tokenStore.getAccessToken();
      if (!token || closed) return;
      const ws = new WebSocket(erpApi.chat.getWebSocketUrl(token));
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data) as Record<string, unknown>;
          const evtConvId = Number(payload.conversation_id ?? (payload.message as Record<string, unknown>)?.conversation_id);
          if (evtConvId && evtConvId !== convId) return;

          if (payload.type === 'new_message' || payload.message) {
            const msgObj = (payload.message as Record<string, unknown>) ?? payload;
            setMessages((prev) => {
              const id = msgObj.id;
              if (id && prev.some((m) => m.id === id)) return prev;
              return [...prev, msgObj];
            });
            setTypingUser(null);
          } else if (payload.type === 'typing_start') {
            setTypingUser(String(payload.user_name ?? 'Typing...'));
          } else if (payload.type === 'typing_stop') {
            setTypingUser(null);
          }
        } catch {
          // Ignore malformed ws frames
        }
      };
    })();

    return () => {
      closed = true;
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [activeConv]);

  const handleCreateConversation = async () => {
    if (!subject.trim() || !initialMessage.trim()) return;
    const rec = recipients[selectedRecipientIdx];
    const categories = Array.isArray(options.categories)
      ? (options.categories as Record<string, unknown>[])
      : [];
    const defaultCatId = selectedCategoryId ?? (categories[0]?.id ? Number(categories[0].id) : 1);

    setCreating(true);
    try {
      const effectiveStudentId =
        rec?.student_id ??
        (studentIdParam ? Number(studentIdParam) : null) ??
        ownStudentId ??
        (options.selected_student_id != null ? Number(options.selected_student_id) : null) ??
        (options.student_id != null ? Number(options.student_id) : null);

      const created = await erpApi.chat.createConversation({
        conversation_type: isTeacher
          ? convType
          : rec?.recipient_kind === 'department'
            ? 'department'
            : 'one_to_one',
        recipient_kind: rec?.recipient_kind ?? 'class_teacher',
        student_id: effectiveStudentId,
        subject_id: rec?.subject_id ?? null,
        department_id: rec?.department_id ?? null,
        category_id: defaultCatId,
        target_employee_id: rec?.target_employee_id ?? null,
        target_user_id: rec?.target_user_id ?? null,
        subject: subject.trim(),
        priority,
        initial_message: initialMessage.trim(),
      });
      setShowCompose(false);
      setSubject('');
      setInitialMessage('');
      setSuccessMsg('Conversation started.');
      loadInbox();
      if (created?.id) openThread(created);
    } catch (err) {
      Alert.alert(
        'Compose Error',
        err instanceof Error ? err.message : 'Unable to start conversation.'
      );
    } finally {
      setCreating(false);
    }
  };

  const handleSendText = async () => {
    if (!activeConv || !draftText.trim()) return;
    const convId = Number(activeConv.id ?? activeConv.conversation_id);
    const content = draftText.trim();
    setDraftText('');
    setSending(true);
    try {
      const msgType = isTeacher && isInternalNote ? 'internal_note' : 'text';
      const sent = await erpApi.chat.sendMessage(convId, {
        message_content: content,
        message_type: msgType,
        reply_to_message_id: null,
        attachment_ids: [],
        client_message_uid: `msg-${Date.now()}`,
      });
      setMessages((prev) => {
        if (sent?.id && prev.some((m) => m.id === sent.id)) return prev;
        return [
          ...prev,
          sent?.id
            ? sent
            : {
                id: Date.now(),
                sender_user_id: Number(user?.id ?? 0),
                message_content: content,
                message_type: msgType,
                created_at: 'Just now',
              },
        ];
      });
    } catch (err) {
      setDraftText(content);
      Alert.alert('Send Error', err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleSendAttachment = async () => {
    if (!activeConv) return;
    const convId = Number(activeConv.id ?? activeConv.conversation_id);
    try {
      const picked = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
      if (picked.canceled || !picked.assets?.[0]) return;
      const asset = picked.assets[0];

      setUploadingFile(true);
      const attachmentId = await erpApi.chat.uploadAttachment(convId, asset);
      const sent = await erpApi.chat.sendMessage(convId, {
        message_content: asset.name || 'Shared an attachment',
        message_type: 'attachment',
        attachment_ids: [attachmentId],
        client_message_uid: `msg-${Date.now()}`,
      });
      setMessages((prev) => [...prev, sent]);
    } catch (err) {
      Alert.alert(
        'Attachment Error',
        err instanceof Error ? err.message : 'Failed to upload attachment.'
      );
    } finally {
      setUploadingFile(false);
    }
  };

  const handleResolveThread = async () => {
    if (!activeConv) return;
    const convId = Number(activeConv.id ?? activeConv.conversation_id);
    try {
      await erpApi.chat.updateStatus(convId, {
        status: 'resolved',
        remarks: 'Resolved from mobile app',
        escalate: false,
      });
      setActiveConv((prev) => (prev ? { ...prev, status: 'resolved' } : prev));
      setSuccessMsg('Conversation marked as resolved.');
      loadInbox();
    } catch (err) {
      Alert.alert('Status Error', err instanceof Error ? err.message : 'Unable to update status.');
    }
  };

  const handleMuteThread = async () => {
    if (!activeConv) return;
    const convId = Number(activeConv.id ?? activeConv.conversation_id);
    try {
      await erpApi.chat.updatePreferences(convId, { is_muted: true, is_archived: false });
      setSuccessMsg('Conversation muted.');
    } catch {
      // Ignore
    }
  };

  const handleArchiveThread = async () => {
    if (!activeConv) return;
    const convId = Number(activeConv.id ?? activeConv.conversation_id);
    try {
      await erpApi.chat.updatePreferences(convId, { is_muted: false, is_archived: true });
      setActiveConv(null);
      setSuccessMsg('Conversation archived.');
      loadInbox();
    } catch {
      // Ignore
    }
  };

  const openAvailabilityModal = async () => {
    setShowAvailability(true);
    try {
      const av = await erpApi.chat.getAvailability();
      if (av.is_available !== undefined) setAvailEnabled(Boolean(av.is_available));
      if (av.start_time) setAvailStart(String(av.start_time));
      if (av.end_time) setAvailEnd(String(av.end_time));
      if (av.notes) setAvailNote(String(av.notes));
    } catch {
      // Use defaults
    }
  };

  const handleSaveAvailability = async () => {
    setSavingAvail(true);
    try {
      await erpApi.chat.updateAvailability({
        is_available: availEnabled,
        start_time: availStart.trim() || '09:00',
        end_time: availEnd.trim() || '17:00',
        notes: availNote.trim() || null,
      });
      setShowAvailability(false);
      setSuccessMsg('Chat availability updated.');
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Unable to save availability.');
    } finally {
      setSavingAvail(false);
    }
  };

  // Active Thread View
  if (activeConv) {
    return (
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <AppHeader
          title={String(activeConv.subject ?? 'Conversation')}
          subtitle={typingUser ? `${typingUser} is typing...` : String(activeConv.status ?? 'open').toUpperCase()}
          showBack
          showNotifications={false}
          onBackPress={() => {
            setActiveConv(null);
            loadInbox();
          }}
          rightElement={
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <TouchableOpacity style={styles.headerActionBtn} onPress={handleMuteThread}>
                <BellOff size={16} color={BrandColors.white} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.headerActionBtn} onPress={handleArchiveThread}>
                <Archive size={16} color={BrandColors.white} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.headerActionBtn} onPress={handleResolveThread}>
                <CheckCircle2 size={16} color={BrandColors.white} />
              </TouchableOpacity>
            </View>
          }
        />

        <ScrollView contentContainerStyle={styles.threadScroll}>
          {loadingThread ? (
            <LoadingSkeleton lines={4} />
          ) : messages.length === 0 ? (
            <EmptyState
              title="No messages yet"
              description="Send a message below to continue the conversation."
            />
          ) : (
            messages.map((msg, idx) => {
              const isMine =
                String(msg.sender_user_id ?? '') === String(user?.id ?? '') ||
                Boolean(msg.is_mine);
              const isNote = String(msg.message_type ?? '').toLowerCase() === 'internal_note';
              const atts = Array.isArray(msg.attachments)
                ? (msg.attachments as Record<string, unknown>[])
                : [];
              return (
                <View
                  key={String(msg.id ?? idx)}
                  style={[
                    styles.bubble,
                    isMine ? styles.bubbleMine : styles.bubbleOther,
                    isNote && styles.bubbleInternalNote,
                  ]}
                >
                  {isNote ? (
                    <View style={styles.internalNoteBadge}>
                      <Lock size={11} color={BrandColors.warning} />
                      <Text style={styles.internalNoteBadgeText}>Internal Staff Note</Text>
                    </View>
                  ) : null}
                  {!isMine && msg.sender_name ? (
                    <Text style={styles.senderName}>{String(msg.sender_name)}</Text>
                  ) : null}
                  <Text
                    style={[
                      styles.msgText,
                      isMine && !isNote && { color: BrandColors.white },
                    ]}
                  >
                    {String(msg.message_content ?? msg.content ?? '')}
                  </Text>
                  {atts.map((a, aIdx) => (
                    <TouchableOpacity
                      key={`att-${aIdx}`}
                      style={styles.msgAttachChip}
                      onPress={() =>
                        erpApi.chat.downloadAttachment(
                          Number(a.id ?? a.attachment_id),
                          String(a.file_name ?? 'attachment')
                        )
                      }
                    >
                      <Download size={12} color={BrandColors.primary} />
                      <Text style={styles.msgAttachText}>
                        {String(a.file_name ?? 'Download Attachment')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                  <Text style={[styles.msgTime, isMine && !isNote && { color: '#CBD9EC' }]}>
                    {String(msg.created_at ?? '')}
                  </Text>
                </View>
              );
            })
          )}
        </ScrollView>

        {isTeacher ? (
          <View style={styles.noteToggleBar}>
            <TouchableOpacity
              style={[styles.noteToggleChip, isInternalNote && styles.noteToggleChipActive]}
              onPress={() => setIsInternalNote((p) => !p)}
            >
              <Lock size={12} color={isInternalNote ? BrandColors.white : BrandColors.warning} />
              <Text
                style={[
                  styles.noteToggleText,
                  isInternalNote && { color: BrandColors.white },
                ]}
              >
                {isInternalNote ? 'Internal Staff Note (Hidden from Parent)' : 'Reply as Internal Note'}
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={styles.composerBar}>
          <TouchableOpacity
            style={styles.attachBtn}
            onPress={handleSendAttachment}
            disabled={uploadingFile}
          >
            <Paperclip size={18} color={BrandColors.primary} />
          </TouchableOpacity>
          <TextInput
            style={styles.composerInput}
            placeholder={isTeacher && isInternalNote ? 'Write internal staff note...' : 'Write a message...'}
            placeholderTextColor={BrandColors.textMuted}
            value={draftText}
            onChangeText={(txt) => {
              setDraftText(txt);
              if (wsRef.current?.readyState === WebSocket.OPEN) {
                wsRef.current.send(
                  JSON.stringify({
                    type: txt ? 'typing_start' : 'typing_stop',
                    conversation_id: Number(activeConv.id ?? activeConv.conversation_id),
                    user_name: user?.name ?? 'User',
                  })
                );
              }
            }}
          />
          <TouchableOpacity
            style={[styles.sendBtn, (!draftText.trim() || sending) && { opacity: 0.5 }]}
            disabled={!draftText.trim() || sending}
            onPress={handleSendText}
          >
            <Send size={17} color={BrandColors.white} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    );
  }

  // Inbox View
  return (
    <View style={styles.root}>
      <AppHeader
        title="Communication"
        subtitle="Messages & support threads"
        showBack
        unreadCount={unreadNotifications}
        onBackPress={() => router.back()}
        rightElement={
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            {isTeacher ? (
              <TouchableOpacity style={styles.headerActionBtn} onPress={openAvailabilityModal}>
                <Clock size={17} color={BrandColors.white} />
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity style={styles.headerAddBtn} onPress={() => setShowCompose(true)}>
              <Plus size={18} color={BrandColors.primary} />
            </TouchableOpacity>
          </View>
        }
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadInbox();
            }}
          />
        }
      >
        {isTeacher && Object.keys(chatDashboard).length > 0 ? (
          <View style={styles.kpiRow}>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiVal}>
                {String(chatDashboard.open_count ?? chatDashboard.open ?? 0)}
              </Text>
              <Text style={styles.kpiLabel}>Open</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiVal}>
                {String(chatDashboard.unread_count ?? chatDashboard.unread ?? 0)}
              </Text>
              <Text style={styles.kpiLabel}>Unread</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiVal}>
                {String(chatDashboard.pending_response_count ?? chatDashboard.pending ?? 0)}
              </Text>
              <Text style={styles.kpiLabel}>Pending</Text>
            </View>
          </View>
        ) : null}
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
          placeholder="Search conversations..."
        />

        <View style={styles.filterRow}>
          {(['all', 'unread', 'open', 'resolved'] as const).map((f) => {
            const active = filter === f;
            return (
              <TouchableOpacity
                key={f}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setFilter(f)}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {f.charAt(0).toUpperCase() + f.slice(1)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {loading ? (
          <LoadingSkeleton lines={4} />
        ) : error ? (
          <ErrorView message={error} onRetry={loadInbox} />
        ) : conversations.length === 0 ? (
          <EmptyState
            title="No conversations"
            description="Tap the + button in the header to start a new conversation."
            icon={<MessageSquare size={28} color={BrandColors.primary} />}
            actionLabel="New Message"
            onAction={() => setShowCompose(true)}
          />
        ) : (
          conversations.map((conv, idx) => {
            const unread = Number(conv.unread_count ?? 0);
            return (
              <TouchableOpacity
                key={String(conv.id ?? idx)}
                activeOpacity={0.85}
                style={styles.card}
                onPress={() => openThread(conv)}
              >
                <View style={styles.cardTop}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {String(conv.subject ?? 'Conversation')}
                  </Text>
                  <View style={styles.badgeGroup}>
                    {unread > 0 ? (
                      <View style={styles.unreadBadge}>
                        <Text style={styles.unreadText}>{unread}</Text>
                      </View>
                    ) : null}
                    <View style={styles.statusPill}>
                      <Text style={styles.statusText}>
                        {String(conv.status ?? 'open').toUpperCase()}
                      </Text>
                    </View>
                  </View>
                </View>

                {conv.recipient_name || conv.participant_names ? (
                  <Text style={styles.metaText} numberOfLines={1}>
                    {String(conv.recipient_name ?? conv.participant_names)}
                  </Text>
                ) : null}

                {conv.last_message || conv.last_message_preview ? (
                  <Text style={styles.body} numberOfLines={2}>
                    {String(conv.last_message ?? conv.last_message_preview)}
                  </Text>
                ) : null}
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      {/* Compose Modal */}
      <Modal
        visible={showCompose}
        transparent
        animationType="slide"
        onRequestClose={() => setShowCompose(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.cardTop}>
              <Text style={styles.modalTitle}>New Conversation</Text>
              <TouchableOpacity onPress={() => setShowCompose(false)} hitSlop={8}>
                <X size={20} color={BrandColors.textSecondary} />
              </TouchableOpacity>
            </View>

            {isTeacher ? (
              <View style={{ gap: 6 }}>
                <Text style={styles.modalLabel}>Conversation Type</Text>
                <View style={styles.filterRow}>
                  {(['one_to_one', 'department', 'group'] as const).map((ct) => {
                    const active = convType === ct;
                    return (
                      <TouchableOpacity
                        key={ct}
                        style={[styles.filterChip, active && styles.filterChipActive]}
                        onPress={() => setConvType(ct)}
                      >
                        <Text style={[styles.filterText, active && styles.filterTextActive]}>
                          {ct.replace('_', ' ').toUpperCase()}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {recipients.length > 0 ? (
              <View style={{ gap: 6 }}>
                <Text style={styles.modalLabel}>Recipient</Text>
                <TouchableOpacity
                  style={styles.dropdownTrigger}
                  onPress={() => {
                    setRecipientDropdownOpen((p) => !p);
                    setCategoryDropdownOpen(false);
                  }}
                >
                  <Text style={styles.dropdownText} numberOfLines={1}>
                    {recipients[selectedRecipientIdx]?.label ?? 'Select recipient'}
                  </Text>
                  <ChevronDown size={17} color={BrandColors.textSecondary} />
                </TouchableOpacity>
                {recipientDropdownOpen ? (
                  <View style={styles.dropdownMenu}>
                    <ScrollView style={{ maxHeight: 150 }} nestedScrollEnabled>
                      {recipients.map((rec, idx) => {
                        const active = idx === selectedRecipientIdx;
                        return (
                          <TouchableOpacity
                            key={rec.key}
                            style={[
                              styles.dropdownItem,
                              idx > 0 && styles.dropdownItemBorder,
                              active && styles.dropdownItemActive,
                            ]}
                            onPress={() => {
                              setSelectedRecipientIdx(idx);
                              setRecipientDropdownOpen(false);
                            }}
                          >
                            <Text style={styles.dropdownItemText}>{rec.label}</Text>
                            {active && <Check size={15} color={BrandColors.primary} />}
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>
                ) : null}
              </View>
            ) : null}

            {Array.isArray(options.categories) && options.categories.length > 0 ? (
              <View style={{ gap: 6 }}>
                <Text style={styles.modalLabel}>Category</Text>
                <TouchableOpacity
                  style={styles.dropdownTrigger}
                  onPress={() => {
                    setCategoryDropdownOpen((p) => !p);
                    setRecipientDropdownOpen(false);
                  }}
                >
                  <Text style={styles.dropdownText} numberOfLines={1}>
                    {String(
                      (options.categories as Record<string, unknown>[]).find(
                        (c) => Number(c.id) === selectedCategoryId
                      )?.name ?? 'Select category'
                    )}
                  </Text>
                  <ChevronDown size={17} color={BrandColors.textSecondary} />
                </TouchableOpacity>
                {categoryDropdownOpen ? (
                  <View style={styles.dropdownMenu}>
                    {(options.categories as Record<string, unknown>[]).map((cat, idx) => {
                      const cid = Number(cat.id);
                      const active = cid === selectedCategoryId;
                      return (
                        <TouchableOpacity
                          key={cid}
                          style={[
                            styles.dropdownItem,
                            idx > 0 && styles.dropdownItemBorder,
                            active && styles.dropdownItemActive,
                          ]}
                          onPress={() => {
                            setSelectedCategoryId(cid);
                            setCategoryDropdownOpen(false);
                          }}
                        >
                          <Text style={styles.dropdownItemText}>{String(cat.name ?? 'Category')}</Text>
                          {active && <Check size={15} color={BrandColors.primary} />}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ) : null}
              </View>
            ) : null}

            <View style={{ gap: 6 }}>
              <Text style={styles.modalLabel}>Priority</Text>
              <View style={styles.filterRow}>
                {(['low', 'normal', 'high', 'urgent'] as const).map((p) => {
                  const active = priority === p;
                  return (
                    <TouchableOpacity
                      key={p}
                      style={[styles.filterChip, active && styles.filterChipActive]}
                      onPress={() => setPriority(p)}
                    >
                      <Text style={[styles.filterText, active && styles.filterTextActive]}>
                        {p.toUpperCase()}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <CustomInput
              label="Subject"
              placeholder="e.g. Homework clarification"
              value={subject}
              onChangeText={setSubject}
            />

            <CustomInput
              label="Message"
              placeholder="Write your message..."
              multiline
              value={initialMessage}
              onChangeText={setInitialMessage}
            />

            <View style={styles.modalActions}>
              <CustomButton
                title="Cancel"
                variant="outline"
                onPress={() => setShowCompose(false)}
                style={{ flex: 1 }}
              />
              <CustomButton
                title="Send"
                onPress={handleCreateConversation}
                loading={creating}
                disabled={!subject.trim() || !initialMessage.trim()}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Teacher Availability Modal */}
      <Modal
        visible={showAvailability}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAvailability(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.cardTop}>
              <Text style={styles.modalTitle}>Chat Availability</Text>
              <TouchableOpacity onPress={() => setShowAvailability(false)} hitSlop={8}>
                <X size={20} color={BrandColors.textSecondary} />
              </TouchableOpacity>
            </View>
            <View style={styles.switchRow}>
              <Text style={styles.modalLabel}>Available for Parent Chat</Text>
              <Switch
                value={availEnabled}
                onValueChange={setAvailEnabled}
                trackColor={{ true: BrandColors.primary, false: BrandColors.border }}
              />
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <CustomInput label="Start Time" value={availStart} onChangeText={setAvailStart} />
              </View>
              <View style={{ flex: 1 }}>
                <CustomInput label="End Time" value={availEnd} onChangeText={setAvailEnd} />
              </View>
            </View>
            <CustomInput
              label="Notes (Optional)"
              placeholder="e.g. Available after school hours"
              value={availNote}
              onChangeText={setAvailNote}
            />
            <CustomButton
              title="Save Availability"
              loading={savingAvail}
              onPress={handleSaveAvailability}
            />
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
  threadScroll: { padding: Spacing.md, gap: 10, paddingBottom: Spacing.xl },
  headerAddBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: BrandColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterRow: { flexDirection: 'row', gap: 8 },
  filterChip: {
    backgroundColor: BrandColors.card,
    borderWidth: 1,
    borderColor: BrandColors.border,
    borderRadius: Radius.full,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  filterChipActive: { backgroundColor: BrandColors.primary, borderColor: BrandColors.primary },
  filterText: { fontSize: 12, fontWeight: '600', color: BrandColors.primary },
  filterTextActive: { color: BrandColors.white },
  card: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: 6,
    borderWidth: 1,
    borderColor: BrandColors.divider,
    ...Shadows.card,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: BrandColors.primary, flex: 1 },
  badgeGroup: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: BrandColors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  unreadText: { fontSize: 11, fontWeight: '700', color: BrandColors.white },
  statusPill: {
    backgroundColor: BrandColors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.xs,
  },
  statusText: { fontSize: 10, fontWeight: '700', color: BrandColors.primary },
  metaText: { fontSize: 12, color: BrandColors.textSecondary, fontWeight: '600' },
  body: { fontSize: 13, color: BrandColors.textSecondary, lineHeight: 18 },
  bubble: {
    maxWidth: '82%',
    borderRadius: Radius.md,
    padding: 12,
    gap: 4,
    ...Shadows.card,
  },
  bubbleMine: {
    alignSelf: 'flex-end',
    backgroundColor: BrandColors.primary,
  },
  bubbleOther: {
    alignSelf: 'flex-start',
    backgroundColor: BrandColors.card,
    borderWidth: 1,
    borderColor: BrandColors.divider,
  },
  senderName: { fontSize: 11, fontWeight: '700', color: BrandColors.primary },
  msgText: { fontSize: 14, color: BrandColors.text, lineHeight: 19 },
  msgTime: { fontSize: 10, color: BrandColors.textMuted, alignSelf: 'flex-end' },
  msgAttachChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: BrandColors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: Radius.xs,
    marginTop: 4,
  },
  msgAttachText: { fontSize: 11.5, fontWeight: '600', color: BrandColors.primary },
  composerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: Spacing.md,
    backgroundColor: BrandColors.card,
    borderTopWidth: 1,
    borderTopColor: BrandColors.border,
  },
  attachBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: BrandColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composerInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 100,
    backgroundColor: '#F5F7FB',
    borderRadius: Radius.full,
    paddingHorizontal: 14,
    fontSize: 14,
    color: BrandColors.text,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: BrandColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiCard: {
    flex: 1,
    backgroundColor: BrandColors.card,
    borderRadius: Radius.md,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: BrandColors.border,
  },
  kpiVal: { fontSize: 18, fontWeight: '800', color: BrandColors.primary },
  kpiLabel: { fontSize: 11, fontWeight: '600', color: BrandColors.textSecondary, marginTop: 2 },
  bubbleInternalNote: {
    alignSelf: 'stretch',
    maxWidth: '100%',
    backgroundColor: BrandColors.warningSoft,
    borderWidth: 1,
    borderColor: BrandColors.warning,
  },
  internalNoteBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 2 },
  internalNoteBadgeText: { fontSize: 11, fontWeight: '700', color: BrandColors.warning },
  noteToggleBar: {
    paddingHorizontal: Spacing.md,
    paddingTop: 8,
    backgroundColor: BrandColors.card,
    borderTopWidth: 1,
    borderTopColor: BrandColors.divider,
  },
  noteToggleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
    backgroundColor: BrandColors.warningSoft,
    borderWidth: 1,
    borderColor: BrandColors.warning,
  },
  noteToggleChipActive: { backgroundColor: BrandColors.warning },
  noteToggleText: { fontSize: 11.5, fontWeight: '700', color: BrandColors.warning },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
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
});
