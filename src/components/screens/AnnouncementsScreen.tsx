import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { router } from 'expo-router';
import {
  Calendar,
  Download,
  Edit3,
  FileText,
  KeyRound,
  Megaphone,
  Plus,
  X,
} from 'lucide-react-native';
import { AppHeader } from '@/components/ui/AppHeader';
import { SuccessModal } from '@/components/ui/ConfirmationModal';
import { CustomButton } from '@/components/ui/CustomButton';
import { CustomInput } from '@/components/ui/CustomInput';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorView } from '@/components/ui/ErrorView';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { SearchBar } from '@/components/ui/SearchBar';
import { DATA_SOURCE } from '@/config/environment';
import { BrandColors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { erpApi, notificationService } from '@/services';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';
import { ErpAnnouncementItem } from '@/types/common';

type AudienceOption = 'all' | 'class' | 'section' | 'parents' | 'staff' | 'emergency';

const AUDIENCE_OPTIONS: AudienceOption[] = [
  'all',
  'parents',
  'class',
  'section',
  'staff',
  'emergency',
];

export function AnnouncementsScreen() {
  const { role } = useAuthStore();
  const unreadNotifications = useAppStore((s) => s.unreadNotifications);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<ErpAnnouncementItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<ErpAnnouncementItem | null>(null);

  // Teacher create/edit modal
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audienceType, setAudienceType] = useState<AudienceOption>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [submittingForm, setSubmittingForm] = useState(false);

  // OTP publish modal
  const [otpTargetId, setOtpTargetId] = useState<number | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [submittingOtp, setSubmittingOtp] = useState(false);

  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadAnnouncements = useCallback(async () => {
    setError(null);
    try {
      if (DATA_SOURCE === 'MOCK') {
        const mockList = await notificationService.getNotices(role ?? 'student');
        setItems(
          mockList.map((n, i) => ({
            id: i + 1,
            title: n.title,
            body: n.content,
            audience_type: 'all',
            start_date: n.date,
            attachment_paths: [],
            status: 'sent',
          }))
        );
        setLoading(false);
        setRefreshing(false);
        return;
      }

      const list = await erpApi.announcements.list();
      setItems(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load announcements');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [role]);

  useEffect(() => {
    setLoading(true);
    loadAnnouncements();
  }, [loadAnnouncements]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.body.toLowerCase().includes(q) ||
        (a.audience_type ?? '').toLowerCase().includes(q)
    );
  }, [items, search]);

  const openCreateModal = () => {
    setEditingId(null);
    setTitle('');
    setBody('');
    setAudienceType('all');
    setStartDate(new Date().toISOString().split('T')[0]);
    setEndDate('');
    setShowFormModal(true);
  };

  const openEditModal = (item: ErpAnnouncementItem) => {
    setEditingId(item.id);
    setTitle(item.title);
    setBody(item.body);
    setAudienceType((item.audience_type as AudienceOption) ?? 'all');
    setStartDate(item.start_date ?? '');
    setEndDate(item.end_date ?? '');
    setShowFormModal(true);
  };

  const handleSave = async () => {
    if (!title.trim() || !body.trim()) return;
    setSubmittingForm(true);
    try {
      const payload = {
        title: title.trim(),
        body: body.trim(),
        audience_type: audienceType,
        start_date: startDate.trim() || null,
        end_date: endDate.trim() || null,
      };
      const saved = editingId
        ? await erpApi.announcements.update(editingId, payload)
        : await erpApi.announcements.create(payload);

      setShowFormModal(false);
      if (saved.requires_otp_to_publish && saved.status === 'pending_otp') {
        setOtpTargetId(saved.id);
        setOtpCode('');
      } else {
        setSuccessMsg(editingId ? 'Announcement updated.' : 'Announcement published.');
      }
      loadAnnouncements();
    } catch (err) {
      Alert.alert(
        'Announcement Error',
        err instanceof Error ? err.message : 'Unable to save announcement.'
      );
    } finally {
      setSubmittingForm(false);
    }
  };

  const handlePublishOtp = async () => {
    if (!otpTargetId || !otpCode.trim()) return;
    setSubmittingOtp(true);
    try {
      await erpApi.announcements.publishWithOtp(otpTargetId, otpCode.trim());
      setOtpTargetId(null);
      setOtpCode('');
      setSuccessMsg('Announcement published with OTP.');
      loadAnnouncements();
    } catch (err) {
      Alert.alert('OTP Error', err instanceof Error ? err.message : 'Invalid OTP.');
    } finally {
      setSubmittingOtp(false);
    }
  };

  const handleDownloadAttachment = async (path: string) => {
    try {
      await erpApi.announcements.downloadAndOpenAttachment(path);
    } catch (err) {
      Alert.alert(
        'Attachment Error',
        err instanceof Error ? err.message : 'Unable to open attachment.'
      );
    }
  };

  return (
    <View style={styles.root}>
      <AppHeader
        title="Announcements"
        subtitle="Circulars & school notices"
        showBack
        unreadCount={unreadNotifications}
        onBackPress={() => router.back()}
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
              loadAnnouncements();
            }}
          />
        }
      >
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search announcements or circulars..."
        />

        {loading ? (
          <LoadingSkeleton lines={4} />
        ) : error ? (
          <ErrorView message={error} onRetry={loadAnnouncements} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No announcements"
            description="No school notices or circulars found."
            icon={<Megaphone size={28} color={BrandColors.primary} />}
            actionLabel={role === 'teacher' ? 'Create Announcement' : undefined}
            onAction={role === 'teacher' ? openCreateModal : undefined}
          />
        ) : (
          filtered.map((item) => {
            const isPendingOtp = item.status === 'pending_otp';
            const isEmergency = item.audience_type === 'emergency';
            return (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.85}
                style={styles.card}
                onPress={() => setSelectedItem(item)}
              >
                <View style={styles.cardTop}>
                  <View
                    style={[
                      styles.audiencePill,
                      isEmergency && { backgroundColor: BrandColors.dangerSoft },
                    ]}
                  >
                    <Text
                      style={[
                        styles.audienceText,
                        isEmergency && { color: BrandColors.danger },
                      ]}
                    >
                      {(item.audience_type ?? 'all').toUpperCase()}
                    </Text>
                  </View>
                  {item.status ? (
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
                  ) : null}
                </View>

                <Text style={styles.title}>{item.title}</Text>
                <Text style={styles.body} numberOfLines={3}>
                  {item.body}
                </Text>

                {item.start_date || item.end_date ? (
                  <View style={styles.metaItem}>
                    <Calendar size={13} color={BrandColors.textSecondary} />
                    <Text style={styles.metaText}>
                      {item.start_date ?? ''}
                      {item.end_date ? ` → ${item.end_date}` : ''}
                    </Text>
                  </View>
                ) : null}

                {item.attachment_paths && item.attachment_paths.length > 0 ? (
                  <View style={styles.attachRow}>
                    {item.attachment_paths.map((path, idx) => (
                      <TouchableOpacity
                        key={`${path}-${idx}`}
                        style={styles.attachChip}
                        onPress={(e) => {
                          e.stopPropagation();
                          handleDownloadAttachment(path);
                        }}
                      >
                        <Download size={13} color={BrandColors.primary} />
                        <Text style={styles.attachText} numberOfLines={1}>
                          {path.split('/').pop() || `Attachment ${idx + 1}`}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : null}

                {role === 'teacher' ? (
                  <View style={styles.teacherActions}>
                    <TouchableOpacity
                      style={styles.smallBtn}
                      onPress={() => openEditModal(item)}
                    >
                      <Edit3 size={14} color={BrandColors.primary} />
                      <Text style={styles.smallBtnText}>Edit</Text>
                    </TouchableOpacity>
                    {isPendingOtp ? (
                      <TouchableOpacity
                        style={[styles.smallBtn, { backgroundColor: BrandColors.warningSoft }]}
                        onPress={() => {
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

      {/* Detail Modal */}
      <Modal
        visible={Boolean(selectedItem)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedItem(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.cardTop}>
              <Text style={styles.modalTitle}>{selectedItem?.title}</Text>
              <TouchableOpacity onPress={() => setSelectedItem(null)} hitSlop={8}>
                <X size={20} color={BrandColors.textSecondary} />
              </TouchableOpacity>
            </View>
            {selectedItem?.start_date ? (
              <Text style={styles.metaText}>
                {selectedItem.start_date}
                {selectedItem.end_date ? ` to ${selectedItem.end_date}` : ''}
              </Text>
            ) : null}
            <ScrollView style={{ maxHeight: 240 }}>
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
                    <Text style={styles.attachText}>{p.split('/').pop() || 'Download'}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}
            <CustomButton title="Close" onPress={() => setSelectedItem(null)} />
          </View>
        </View>
      </Modal>

      {/* Teacher Create / Edit Modal */}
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
                {editingId ? 'Update Announcement' : 'New Announcement'}
              </Text>
              <TouchableOpacity onPress={() => setShowFormModal(false)} hitSlop={8}>
                <X size={20} color={BrandColors.textSecondary} />
              </TouchableOpacity>
            </View>

            <CustomInput
              label="Title"
              placeholder="e.g. Annual Sports Day 2026"
              value={title}
              onChangeText={setTitle}
            />

            <CustomInput
              label="Message / Body"
              placeholder="Write announcement details..."
              multiline
              value={body}
              onChangeText={setBody}
            />

            <View style={{ gap: 6 }}>
              <Text style={styles.modalLabel}>Audience</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
                {AUDIENCE_OPTIONS.map((aud) => {
                  const active = audienceType === aud;
                  return (
                    <TouchableOpacity
                      key={aud}
                      style={[styles.filterChip, active && styles.filterChipActive]}
                      onPress={() => setAudienceType(aud)}
                    >
                      <Text style={[styles.filterText, active && styles.filterTextActive]}>
                        {aud.toUpperCase()}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            <View style={styles.modalActions}>
              <View style={{ flex: 1 }}>
                <CustomInput
                  label="Start Date"
                  placeholder="YYYY-MM-DD"
                  value={startDate}
                  onChangeText={setStartDate}
                />
              </View>
              <View style={{ flex: 1 }}>
                <CustomInput
                  label="End Date"
                  placeholder="YYYY-MM-DD"
                  value={endDate}
                  onChangeText={setEndDate}
                />
              </View>
            </View>

            <View style={styles.modalActions}>
              <CustomButton
                title="Cancel"
                variant="outline"
                onPress={() => setShowFormModal(false)}
                style={{ flex: 1 }}
              />
              <CustomButton
                title={editingId ? 'Update' : 'Publish'}
                onPress={handleSave}
                loading={submittingForm}
                disabled={!title.trim() || !body.trim()}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* OTP Modal */}
      <Modal
        visible={Boolean(otpTargetId)}
        transparent
        animationType="fade"
        onRequestClose={() => setOtpTargetId(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>OTP Required to Publish</Text>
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
  audiencePill: {
    backgroundColor: BrandColors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  audienceText: { fontSize: 10.5, fontWeight: '700', color: BrandColors.primary },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.xs },
  statusText: { fontSize: 10, fontWeight: '700' },
  title: { fontSize: 15, fontWeight: '700', color: BrandColors.primary },
  body: { fontSize: 13, color: BrandColors.textSecondary, lineHeight: 19 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { fontSize: 12, color: BrandColors.textSecondary },
  attachRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 2 },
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
  teacherActions: { flexDirection: 'row', gap: 8, paddingTop: 4 },
  smallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: BrandColors.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.sm,
  },
  smallBtnText: { fontSize: 12, fontWeight: '600', color: BrandColors.primary },
  filterRow: { flexDirection: 'row', gap: 8 },
  filterChip: {
    backgroundColor: BrandColors.card,
    borderWidth: 1,
    borderColor: BrandColors.border,
    borderRadius: Radius.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  filterChipActive: { backgroundColor: BrandColors.primary, borderColor: BrandColors.primary },
  filterText: { fontSize: 11, fontWeight: '600', color: BrandColors.primary },
  filterTextActive: { color: BrandColors.white },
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
  modalActions: { flexDirection: 'row', gap: Spacing.md },
});
