import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AlertTriangle } from 'lucide-react-native';
import { BrandColors, Radius, Spacing, Typography } from '@/constants/theme';
import { CustomButton } from './CustomButton';

interface ErrorViewProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

export function ErrorView({
  title = 'Something went wrong',
  message = 'Unable to load this section right now. Please try again.',
  onRetry,
}: ErrorViewProps) {
  return (
    <View style={styles.container}>
      <View style={styles.iconBox}>
        <AlertTriangle size={28} color={BrandColors.danger} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      {onRetry ? (
        <CustomButton title="Try Again" onPress={onRetry} style={styles.btn} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: Spacing.xxl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: BrandColors.dangerSoft,
    marginVertical: Spacing.sm,
  },
  iconBox: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: BrandColors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  title: {
    ...Typography.subtitle,
    marginBottom: 4,
  },
  message: {
    ...Typography.caption,
    textAlign: 'center',
  },
  btn: {
    marginTop: Spacing.lg,
    minWidth: 140,
  },
});
