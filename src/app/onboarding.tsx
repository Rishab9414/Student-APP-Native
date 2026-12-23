import React, { useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { BookOpen, GraduationCap, Users } from 'lucide-react-native';
import { CustomButton } from '@/components/ui/CustomButton';
import { BrandColors, Radius, Spacing, Typography } from '@/constants/theme';
import { useAuthStore } from '@/store/useAuthStore';

const SLIDES = [
  {
    id: '1',
    title: 'Student Learning Hub',
    description:
      'Track daily attendance, download homework, check exam schedules, and view report cards in one place.',
    icon: GraduationCap,
  },
  {
    id: '2',
    title: 'Smart Teacher Workspace',
    description:
      'Mark class attendance, assign and evaluate homework, enter marks, and connect with parents effortlessly.',
    icon: BookOpen,
  },
  {
    id: '3',
    title: 'Connected Parent Portal',
    description:
      'Switch between children, pay school fees, monitor transport, and book PTM appointments anytime.',
    icon: Users,
  },
];

export default function OnboardingScreen() {
  const [step, setStep] = useState(0);
  const completeOnboarding = useAuthStore((s) => s.completeOnboarding);

  const slide = SLIDES[step];
  const Icon = slide.icon;
  const isLast = step === SLIDES.length - 1;

  const handleFinish = async () => {
    await completeOnboarding();
    router.replace('/login');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topRow}>
        <Image
          source={require('../../assets/images/gyantutor-logo.png')}
          style={styles.brandLogo}
          resizeMode="contain"
        />
        <TouchableOpacity onPress={handleFinish} hitSlop={10}>
          <Text style={styles.skip}>Skip</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.center}>
        <View style={styles.illustration}>
          <Icon size={64} color={BrandColors.primary} />
        </View>
        <Text style={styles.title}>{slide.title}</Text>
        <Text style={styles.desc}>{slide.description}</Text>

        <View style={styles.dots}>
          {SLIDES.map((s, idx) => (
            <View key={s.id} style={[styles.dot, idx === step && styles.dotActive]} />
          ))}
        </View>
      </View>

      <View style={styles.footer}>
        {step > 0 ? (
          <CustomButton
            title="Back"
            variant="outline"
            onPress={() => setStep((s) => s - 1)}
            style={styles.backBtn}
          />
        ) : null}
        <CustomButton
          title={isLast ? 'Get Started' : 'Next'}
          onPress={isLast ? handleFinish : () => setStep((s) => s + 1)}
          style={styles.nextBtn}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BrandColors.background,
    padding: Spacing.xl,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandLogo: {
    width: 130,
    height: 30,
  },
  skip: {
    fontSize: 14,
    fontWeight: '600',
    color: BrandColors.textSecondary,
  },
  center: {
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    gap: Spacing.md,
  },
  illustration: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: BrandColors.card,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: BrandColors.border,
  },
  title: {
    ...Typography.h1,
    textAlign: 'center',
  },
  desc: {
    ...Typography.body,
    color: BrandColors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  dots: {
    flexDirection: 'row',
    gap: 8,
    marginTop: Spacing.md,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: BrandColors.border,
  },
  dotActive: {
    width: 24,
    backgroundColor: BrandColors.primary,
  },
  footer: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  backBtn: {
    flex: 1,
  },
  nextBtn: {
    flex: 2,
  },
});
