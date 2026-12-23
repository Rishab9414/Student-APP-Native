import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Layers } from 'lucide-react-native';
import { BrandColors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useAuthStore } from '@/store/useAuthStore';
import { AppHeader } from './AppHeader';
import { CustomButton } from './CustomButton';

interface ModulePlaceholderProps {
  title: string;
  screenKey: string;
  description?: string;
}

export function ModulePlaceholder({
  title,
  screenKey,
  description = 'This module is wired into the dynamic role navigation and ready for Phase 5–7 implementation.',
}: ModulePlaceholderProps) {
  const role = useAuthStore((s) => s.role);

  return (
    <View style={styles.root}>
      <AppHeader
        title={title}
        subtitle={role ? `${role.toUpperCase()} MODULE` : undefined}
        showBack
        showNotifications={false}
        onBackPress={() => router.back()}
      />
      <View style={styles.body}>
        <View style={styles.card}>
          <View style={styles.iconWrap}>
            <Layers size={30} color={BrandColors.primary} />
          </View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.badge}>Screen Key: {screenKey}</Text>
          <Text style={styles.desc}>{description}</Text>
          <CustomButton title="Go Back" onPress={() => router.back()} variant="outline" />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: BrandColors.background,
  },
  body: {
    flex: 1,
    padding: Spacing.lg,
    justifyContent: 'center',
  },
  card: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: Spacing.xxl,
    alignItems: 'center',
    gap: Spacing.md,
    ...Shadows.card,
  },
  iconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: BrandColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...Typography.h2,
    textAlign: 'center',
  },
  badge: {
    fontSize: 12,
    fontWeight: '600',
    color: BrandColors.primary,
    backgroundColor: BrandColors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  desc: {
    ...Typography.body,
    color: BrandColors.textSecondary,
    textAlign: 'center',
  },
});
