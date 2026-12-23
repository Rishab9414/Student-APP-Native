import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Bell, CheckCheck, ChevronRight } from 'lucide-react-native';
import { AppHeader } from '@/components/ui/AppHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorView } from '@/components/ui/ErrorView';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { DATA_SOURCE } from '@/config/environment';
import { BrandColors, Radius, Shadows, Spacing } from '@/constants/theme';
import { navigateToScreenKey } from '@/navigation/ScreenRegistry';
import { erpApi, notificationService } from '@/services';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';
import { ErpNotificationItem } from '@/types/common';

function resolveNotificationTarget(item: ErpNotificationItem): string | null {
  const text = `${item.route ?? ''} ${item.source} ${item.key}`.toLowerCase();
  if (text.includes('behav') || text.startsWith('bhv:')) return 'behaviour';
  if (text.includes('announcement') || text.includes('notice') || text.startsWith('ann:')) {
    return 'notices';
  }
  if (text.includes('attendance') || text.startsWith('att:')) return 'attendance';
  if (text.includes('fee') || text.includes('invoice') || text.startsWith('fee:')) return 'fees';
  if (text.includes('assignment') || text.includes('homework') || text.startsWith('hw:')) {
    return 'homework';
  }
  if (text.includes('timetable')) return 'timetable';
  if (text.includes('exam') || text.includes('hall')) return 'examinations';
  if (text.includes('result') || text.includes('report')) return 'results';
  if (text.includes('ptm')) return 'ptm_booking';
  if (text.includes('chat') || text.includes('message')) return 'parent_communication';
  if (text.includes('leave')) return 'leave_request';
  return null;
}

export function NotificationsScreen() {
  const role = useAuthStore((s) => s.role);
  const { unreadNotifications, refreshUnreadCount } = useAppStore();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<ErpNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(unreadNotifications);

  const loadNotifications = useCallback(async () => {
    setError(null);
    try {
      if (DATA_SOURCE === 'MOCK') {
        const mockList = await notificationService.getNotifications(role ?? 'student');
        setItems(
          mockList.map((n) => ({
            key: n.id,
            source: n.type,
            title: n.title,
            body: n.message,
            route: n.targetScreen ?? null,
            is_read: n.read,
            created_at: n.timestamp,
          }))
        );
        setUnreadCount(mockList.filter((n) => !n.read).length);
        setLoading(false);
        setRefreshing(false);
        return;
      }

      const res = await erpApi.notifications.getMyNotifications(40);
      setItems(res.items ?? []);
      setUnreadCount(res.unread_count ?? 0);
      if (role) refreshUnreadCount(role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load notifications');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [role, refreshUnreadCount]);

  useEffect(() => {
    setLoading(true);
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkAllRead = async () => {
    try {
      if (DATA_SOURCE === 'API') {
        await erpApi.notifications.markRead({ mark_all: true });
      }
      setItems((prev) => prev.map((it) => ({ ...it, is_read: true })));
      setUnreadCount(0);
      if (role) refreshUnreadCount(role);
    } catch {
      // Ignore
    }
  };

  const handlePressItem = async (item: ErpNotificationItem) => {
    if (!item.is_read) {
      setItems((prev) =>
        prev.map((it) => (it.key === item.key ? { ...it, is_read: true } : it))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      if (DATA_SOURCE === 'API') {
        erpApi.notifications.markRead({ keys: [item.key] }).then(() => {
          if (role) refreshUnreadCount(role);
        }).catch(() => {});
      }
    }

    const target = resolveNotificationTarget(item);
    if (target) {
      navigateToScreenKey(target);
    }
  };

  return (
    <View style={styles.root}>
      <AppHeader
        title="Notifications"
        subtitle={`${unreadCount} unread`}
        showBack
        showNotifications={false}
        onBackPress={() => router.back()}
        rightElement={
          unreadCount > 0 ? (
            <TouchableOpacity style={styles.markAllBtn} onPress={handleMarkAllRead}>
              <CheckCheck size={16} color={BrandColors.white} />
              <Text style={styles.markAllText}>Read all</Text>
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
              loadNotifications();
            }}
          />
        }
      >
        {loading ? (
          <LoadingSkeleton lines={4} />
        ) : error ? (
          <ErrorView message={error} onRetry={loadNotifications} />
        ) : items.length === 0 ? (
          <EmptyState
            title="You're all caught up"
            description="No notifications to show right now."
            icon={<Bell size={28} color={BrandColors.primary} />}
          />
        ) : (
          items.map((item) => (
            <TouchableOpacity
              key={item.key}
              activeOpacity={0.85}
              style={[styles.card, !item.is_read && styles.cardUnread]}
              onPress={() => handlePressItem(item)}
            >
              <View style={styles.cardTop}>
                <View style={styles.sourceRow}>
                  {!item.is_read ? <View style={styles.unreadDot} /> : null}
                  <View style={styles.sourcePill}>
                    <Text style={styles.sourceText}>{item.source}</Text>
                  </View>
                </View>
                <Text style={styles.dateText}>{item.created_at}</Text>
              </View>

              <View style={styles.bodyRow}>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={styles.title}>{item.title}</Text>
                  <Text style={styles.body} numberOfLines={3}>
                    {item.body}
                  </Text>
                </View>
                <ChevronRight size={16} color={BrandColors.textMuted} />
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BrandColors.background },
  scroll: { padding: Spacing.lg, gap: Spacing.sm, paddingBottom: Spacing.xxxl },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: Radius.full,
  },
  markAllText: { fontSize: 12, fontWeight: '700', color: BrandColors.white },
  card: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: 6,
    borderWidth: 1,
    borderColor: BrandColors.divider,
    ...Shadows.card,
  },
  cardUnread: {
    borderColor: '#BFD6F6',
    backgroundColor: '#F7FAFF',
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sourceRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: BrandColors.danger },
  sourcePill: {
    backgroundColor: BrandColors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  sourceText: { fontSize: 10.5, fontWeight: '700', color: BrandColors.primary },
  dateText: { fontSize: 11, color: BrandColors.textMuted },
  bodyRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 14, fontWeight: '700', color: BrandColors.primary },
  body: { fontSize: 12.5, color: BrandColors.textSecondary, lineHeight: 18 },
});
