import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { CheckCircle2, User } from 'lucide-react-native';
import { BrandColors, Radius, Spacing, Typography } from '@/constants/theme';
import { ChildSummary } from '@/types/parent';

interface ChildSelectorProps {
  childrenList: ChildSummary[];
  selectedChildId: string | null;
  onSelectChild: (childId: string) => void;
}

export function ChildSelector({
  childrenList,
  selectedChildId,
  onSelectChild,
}: ChildSelectorProps) {
  if (childrenList.length === 0) return null;

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>Selected Child</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {childrenList.map((child) => {
          const active = child.id === selectedChildId;
          return (
            <TouchableOpacity
              key={child.id}
              activeOpacity={0.85}
              onPress={() => onSelectChild(child.id)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <View style={[styles.iconWrap, active && styles.iconWrapActive]}>
                <User size={16} color={active ? BrandColors.white : BrandColors.primary} />
              </View>
              <View>
                <Text style={[styles.name, active && styles.textActive]}>{child.name}</Text>
                <Text style={[styles.sub, active && styles.subActive]}>{child.classSection}</Text>
              </View>
              {active ? <CheckCircle2 size={16} color={BrandColors.white} /> : null}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 8,
  },
  label: {
    ...Typography.label,
  },
  row: {
    gap: Spacing.sm,
    paddingRight: Spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: BrandColors.card,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: BrandColors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  chipActive: {
    backgroundColor: BrandColors.primary,
    borderColor: BrandColors.primary,
  },
  iconWrap: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: BrandColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: {
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  name: {
    fontSize: 13,
    fontWeight: '600',
    color: BrandColors.text,
  },
  sub: {
    fontSize: 11,
    color: BrandColors.textSecondary,
  },
  textActive: {
    color: BrandColors.white,
  },
  subActive: {
    color: '#E5E5E5',
  },
});
