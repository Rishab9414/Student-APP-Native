import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { BrandColors, Radius, Shadows, Spacing } from '@/constants/theme';
import { SummaryCardData } from '@/types/dashboard';
import { DynamicIcon } from './DynamicIcon';

const TONE_COLORS: Record<SummaryCardData['tone'], { bg: string; fg: string }> = {
  default: { bg: BrandColors.primarySoft, fg: BrandColors.primary },
  success: { bg: BrandColors.successSoft, fg: BrandColors.success },
  warning: { bg: BrandColors.warningSoft, fg: BrandColors.warning },
  danger: { bg: BrandColors.dangerSoft, fg: BrandColors.danger },
  info: { bg: BrandColors.infoSoft, fg: BrandColors.info },
};

export function DashboardSummaryCard({
  item,
  onPress,
}: {
  item: SummaryCardData;
  onPress: () => void;
}) {
  const tone = TONE_COLORS[item.tone];
  return (
    <TouchableOpacity activeOpacity={0.85} onPress={onPress} style={styles.card}>
      <View style={[styles.iconCircle, { backgroundColor: tone.bg }]}>
        <DynamicIcon name={item.icon} size={20} color={tone.fg} />
      </View>
      <Text style={styles.value} numberOfLines={1}>
        {item.value}
      </Text>
      <Text style={styles.title} numberOfLines={1}>
        {item.title}
      </Text>
      {item.subtitle ? (
        <Text style={styles.subtitle} numberOfLines={1}>
          {item.subtitle}
        </Text>
      ) : null}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: '46%',
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: 4,
    ...Shadows.card,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  value: {
    fontSize: 18,
    fontWeight: '700',
    color: BrandColors.text,
  },
  title: {
    fontSize: 13,
    fontWeight: '600',
    color: BrandColors.textSecondary,
  },
  subtitle: {
    fontSize: 11,
    color: BrandColors.textMuted,
  },
});
