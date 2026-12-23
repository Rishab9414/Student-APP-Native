import React from 'react';
import { StyleSheet, View } from 'react-native';
import { BrandColors, Radius, Spacing } from '@/constants/theme';

interface LoadingSkeletonProps {
  lines?: number;
  cardHeight?: number;
}

export function LoadingSkeleton({ lines = 3, cardHeight = 84 }: LoadingSkeletonProps) {
  return (
    <View style={styles.container}>
      {Array.from({ length: lines }).map((_, idx) => (
        <View key={idx} style={[styles.card, { height: cardHeight }]}>
          <View style={styles.row}>
            <View style={styles.avatar} />
            <View style={styles.lines}>
              <View style={styles.lineWide} />
              <View style={styles.lineShort} />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  card: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.md,
    padding: Spacing.lg,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: BrandColors.divider,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: BrandColors.primarySoft,
  },
  lines: {
    flex: 1,
    gap: Spacing.sm,
  },
  lineWide: {
    height: 14,
    width: '75%',
    borderRadius: 6,
    backgroundColor: BrandColors.primarySoft,
  },
  lineShort: {
    height: 11,
    width: '45%',
    borderRadius: 6,
    backgroundColor: '#F2F2F2',
  },
});
