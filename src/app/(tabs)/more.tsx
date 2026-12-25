import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { ChevronDown, ChevronRight, LogOut, RefreshCw, Repeat } from 'lucide-react-native';
import { AppHeader } from '@/components/ui/AppHeader';
import { ConfirmationModal, SuccessModal } from '@/components/ui/ConfirmationModal';
import { DynamicIcon } from '@/components/ui/DynamicIcon';
import { DATA_SOURCE } from '@/config/environment';
import { BrandColors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { DEMO_ACCOUNTS } from '@/mock/users';
import { navigateToScreenKey } from '@/navigation/ScreenRegistry';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';
import { UserRole } from '@/types/auth';

export default function MoreScreen() {
  const { user, role, switchDemoUser, logout } = useAuthStore();
  const { menus, unreadNotifications, resetAllDemoData } = useAppStore();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetDone, setResetDone] = useState(false);

  const extraMenus =
    DATA_SOURCE === 'API' ? menus : menus.filter((m) => !m.showInBottomTab);

  const handleSwitchUser = async (targetRole: UserRole) => {
    await switchDemoUser(targetRole);
    router.replace('/(tabs)');
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  return (
    <View style={styles.root}>
      <AppHeader
        title="More"
        subtitle={`${user?.name ? `${user.name} • ` : ''}${
          role === 'student'
            ? 'Student Dashboard'
            : role === 'teacher'
              ? 'Teacher Dashboard'
              : 'Parent Dashboard'
        }`}
        unreadCount={unreadNotifications}
        onNotificationPress={() => navigateToScreenKey('notifications')}
      />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            {role ? `${role.toUpperCase()} MENU` : 'MENU'}
          </Text>
          <View style={styles.card}>
            {extraMenus.map((item, idx) => {
              const hasSub = Boolean(item.submenus && item.submenus.length > 0);
              const isExpanded = expandedId === item.id;
              return (
                <View key={item.id}>
                  {idx > 0 ? <View style={styles.divider} /> : null}
                  <TouchableOpacity
                    style={styles.menuRow}
                    onPress={() => {
                      if (hasSub) {
                        setExpandedId(isExpanded ? null : item.id);
                      } else {
                        navigateToScreenKey(item.screenKey);
                      }
                    }}
                  >
                    <View
                      style={[
                        styles.iconBox,
                        { backgroundColor: `${item.color || BrandColors.primary}18` },
                      ]}
                    >
                      <DynamicIcon
                        name={item.icon}
                        size={18}
                        color={item.color || BrandColors.primary}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.menuText}>{item.name}</Text>
                      {item.subtitle ? (
                        <Text style={styles.menuSubtitle} numberOfLines={1}>
                          {item.subtitle}
                        </Text>
                      ) : null}
                    </View>
                    {item.badgeText || item.badgeCount ? (
                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>
                          {item.badgeText ?? item.badgeCount}
                        </Text>
                      </View>
                    ) : null}
                    {hasSub ? (
                      <ChevronDown
                        size={18}
                        color={BrandColors.textSecondary}
                        style={isExpanded ? { transform: [{ rotate: '180deg' }] } : undefined}
                      />
                    ) : (
                      <ChevronRight size={18} color={BrandColors.textSecondary} />
                    )}
                  </TouchableOpacity>

                  {hasSub && isExpanded ? (
                    <View style={styles.submenuWrap}>
                      {item.submenus!.map((sub) => (
                        <TouchableOpacity
                          key={sub.id}
                          style={styles.submenuRow}
                          onPress={() => navigateToScreenKey(sub.screenKey)}
                        >
                          <DynamicIcon name={sub.icon} size={16} color={BrandColors.textSecondary} />
                          <Text style={styles.submenuText}>{sub.name}</Text>
                          <ChevronRight size={16} color={BrandColors.textMuted} />
                        </TouchableOpacity>
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        </View>

        {DATA_SOURCE === 'MOCK' ? (
          <View style={styles.section}>
            <View style={styles.switchHeader}>
              <Repeat size={15} color={BrandColors.primary} />
              <Text style={styles.sectionTitle}>SWITCH DEMO USER</Text>
            </View>
            <View style={styles.roleRow}>
              {DEMO_ACCOUNTS.map((acc) => {
                const active = role === acc.role;
                return (
                  <TouchableOpacity
                    key={acc.id}
                    style={[styles.roleChip, active && styles.roleChipActive]}
                    onPress={() => !active && handleSwitchUser(acc.role)}
                  >
                    <Text style={[styles.roleChipText, active && styles.roleChipTextActive]}>
                      {acc.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ) : null}

        <View style={styles.actions}>
          {DATA_SOURCE === 'MOCK' ? (
            <TouchableOpacity style={styles.actionRow} onPress={() => setConfirmReset(true)}>
              <RefreshCw size={18} color={BrandColors.primary} />
              <Text style={styles.actionText}>Reset Demo Data</Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity style={styles.actionRow} onPress={handleLogout}>
            <LogOut size={18} color={BrandColors.danger} />
            <Text style={[styles.actionText, { color: BrandColors.danger }]}>Logout</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <ConfirmationModal
        visible={confirmReset}
        title="Reset Demo Data?"
        message="This will restore all mock attendance, fees, homework, and messages back to their initial sample state."
        confirmLabel="Reset"
        danger
        onCancel={() => setConfirmReset(false)}
        onConfirm={async () => {
          setConfirmReset(false);
          await resetAllDemoData(role);
          setResetDone(true);
        }}
      />

      <SuccessModal
        visible={resetDone}
        title="Demo Data Reset"
        message="All local demo records have been restored to default."
        onClose={() => setResetDone(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: BrandColors.background,
  },
  scroll: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  section: {
    gap: Spacing.sm,
  },
  sectionTitle: {
    ...Typography.label,
    letterSpacing: 0.6,
  },
  card: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.md,
    ...Shadows.card,
  },
  divider: {
    height: 1,
    backgroundColor: BrandColors.divider,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    gap: Spacing.md,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: BrandColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuText: {
    fontSize: 15,
    fontWeight: '600',
    color: BrandColors.text,
  },
  menuSubtitle: {
    fontSize: 11.5,
    color: BrandColors.textSecondary,
    marginTop: 1,
  },
  badge: {
    backgroundColor: BrandColors.primary,
    borderRadius: Radius.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: BrandColors.white,
  },
  submenuWrap: {
    backgroundColor: BrandColors.background,
    borderRadius: Radius.md,
    marginBottom: Spacing.sm,
    paddingHorizontal: Spacing.sm,
  },
  submenuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: 11,
    paddingHorizontal: Spacing.sm,
  },
  submenuText: {
    flex: 1,
    fontSize: 14,
    color: BrandColors.text,
  },
  switchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  roleRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  roleChip: {
    flex: 1,
    backgroundColor: BrandColors.card,
    borderWidth: 1,
    borderColor: BrandColors.border,
    borderRadius: Radius.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  roleChipActive: {
    backgroundColor: BrandColors.primary,
    borderColor: BrandColors.primary,
  },
  roleChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: BrandColors.text,
  },
  roleChipTextActive: {
    color: BrandColors.white,
  },
  actions: {
    gap: Spacing.sm,
  },
  actionRow: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.md,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    ...Shadows.card,
  },
  actionText: {
    fontSize: 15,
    fontWeight: '600',
    color: BrandColors.text,
  },
});
