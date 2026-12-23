import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Trophy } from 'lucide-react-native';
import { BrandColors, Radius, Shadows, Spacing } from '@/constants/theme';

export function AchievementBanner({ onPress }: { onPress?: () => void }) {
  return (
    <TouchableOpacity activeOpacity={0.9} onPress={onPress} style={styles.banner}>
      <View style={styles.textWrap}>
        <Text style={styles.eyebrow}>GYANTUTOR MOTTO</Text>
        <Text style={styles.title}>Dream Big...</Text>
        <Text style={styles.subtitle}>Achieve More...</Text>
        <Text style={styles.tagline}>Learn • Practice • Excel</Text>
      </View>
      <View style={styles.trophyWrap}>
        <Trophy size={42} color="#F2C94C" />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: BrandColors.primaryDark,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...Shadows.card,
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    color: '#CFCFCF',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: BrandColors.white,
  },
  subtitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#E5E5E5',
  },
  tagline: {
    fontSize: 12,
    color: '#BDBDBD',
    marginTop: 4,
  },
  trophyWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
