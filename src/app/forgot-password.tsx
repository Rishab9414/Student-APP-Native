import React, { useState } from 'react';
import {
  Image,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Calendar, KeyRound, Lock, ShieldCheck, User, Users } from 'lucide-react-native';
import { SuccessModal } from '@/components/ui/ConfirmationModal';
import { CustomButton } from '@/components/ui/CustomButton';
import { CustomInput } from '@/components/ui/CustomInput';
import { BrandColors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { erpApi } from '@/services';

type Step = 1 | 2 | 3;

export default function ForgotPasswordScreen() {
  const [step, setStep] = useState<Step>(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1
  const [username, setUsername] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [fatherName, setFatherName] = useState('');

  // Step 2
  const [otpToken, setOtpToken] = useState('');
  const [maskedPhone, setMaskedPhone] = useState('');
  const [testOtpHint, setTestOtpHint] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');

  // Step 3
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetDone, setResetDone] = useState(false);

  const handleSendOtp = async () => {
    setError(null);
    if (!username.trim()) {
      setError('Enter Email, Admission No., Employee Code, or Phone number.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth.trim())) {
      setError('Enter Date of Birth in YYYY-MM-DD format.');
      return;
    }

    setLoading(true);
    try {
      const res = await erpApi.auth.forgotPasswordSendOtp({
        username: username.trim(),
        date_of_birth: dateOfBirth.trim(),
        father_name: fatherName.trim() || undefined,
      });
      setOtpToken(res.otp_token);
      setMaskedPhone(res.masked_phone ?? '');
      setTestOtpHint(res.test_otp ?? null);
      setOtpCode('');
      setStep(2);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Unable to verify account details.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError(null);
    if (!otpCode.trim()) {
      setError('Please enter the 6-digit OTP.');
      return;
    }

    setLoading(true);
    try {
      const res = await erpApi.auth.forgotPasswordVerifyOtp({
        otp_token: otpToken,
        otp_code: otpCode.trim(),
      });
      if (res.verified) {
        if (res.otp_token) setOtpToken(res.otp_token);
        setStep(3);
      } else {
        setError('OTP verification failed.');
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Invalid or expired OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    setError(null);
    if (newPassword.length < 8 || newPassword.length > 128) {
      setError('New password must be between 8 and 128 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirm password do not match.');
      return;
    }

    setLoading(true);
    try {
      await erpApi.auth.forgotPasswordReset({
        otp_token: otpToken,
        new_password: newPassword,
      });
      setResetDone(true);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Unable to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ImageBackground
      source={require('../../assets/images/login-bg.jpg')}
      style={styles.bg}
      resizeMode="cover"
    >
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
          style={styles.flex}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.topBar}>
              <TouchableOpacity style={styles.backPill} onPress={() => router.back()}>
                <ArrowLeft size={16} color={BrandColors.white} />
                <Text style={styles.backText}>Back to Login</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.card}>
              <Image
                source={require('../../assets/images/gyantutor-logo.png')}
                style={styles.cardLogo}
                resizeMode="contain"
              />

              {/* Stepper */}
              <View style={styles.stepRow}>
                {[1, 2, 3].map((n) => {
                  const active = step === n;
                  const done = step > n;
                  return (
                    <View
                      key={n}
                      style={[
                        styles.stepPill,
                        active && styles.stepPillActive,
                        done && styles.stepPillDone,
                      ]}
                    >
                      <Text
                        style={[
                          styles.stepPillText,
                          (active || done) && { color: BrandColors.white },
                        ]}
                      >
                        Step {n}
                      </Text>
                    </View>
                  );
                })}
              </View>

              <Text style={styles.cardTitle}>
                {step === 1
                  ? 'Verify Identity'
                  : step === 2
                    ? 'Verify OTP'
                    : 'Set New Password'}
              </Text>
              <Text style={styles.cardSubtitle}>
                {step === 1
                  ? 'Enter your account details to receive an OTP on your registered mobile number.'
                  : step === 2
                    ? `Enter the 6-digit OTP sent to ${maskedPhone || 'your registered mobile'}.`
                    : 'Create a strong new password (8–128 characters).'}
              </Text>

              {step === 1 && (
                <View style={styles.form}>
                  <CustomInput
                    label="Username / Email / Admission No. / Phone *"
                    autoCapitalize="none"
                    value={username}
                    onChangeText={(t) => {
                      setError(null);
                      setUsername(t);
                    }}
                    placeholder="e.g. ADM/2026-27/0002"
                    leftIcon={<User size={18} color={BrandColors.primary} />}
                  />
                  <CustomInput
                    label="Date of Birth (YYYY-MM-DD) *"
                    value={dateOfBirth}
                    onChangeText={(t) => {
                      setError(null);
                      setDateOfBirth(t);
                    }}
                    placeholder="2021-01-15"
                    leftIcon={<Calendar size={18} color={BrandColors.primary} />}
                  />
                  <CustomInput
                    label="Father's / Guardian's Name (Optional for Teacher)"
                    value={fatherName}
                    onChangeText={(t) => {
                      setError(null);
                      setFatherName(t);
                    }}
                    placeholder="Enter father's full name"
                    leftIcon={<Users size={18} color={BrandColors.primary} />}
                  />
                </View>
              )}

              {step === 2 && (
                <View style={styles.form}>
                  {testOtpHint ? (
                    <View style={styles.hintBanner}>
                      <Text style={styles.hintText}>Test OTP: {testOtpHint}</Text>
                    </View>
                  ) : null}
                  <CustomInput
                    label="6-Digit OTP *"
                    keyboardType="number-pad"
                    maxLength={6}
                    value={otpCode}
                    onChangeText={(t) => {
                      setError(null);
                      setOtpCode(t);
                    }}
                    placeholder="Enter 6-digit OTP"
                    leftIcon={<ShieldCheck size={18} color={BrandColors.primary} />}
                  />
                  <TouchableOpacity onPress={() => setStep(1)}>
                    <Text style={styles.resendLink}>Change details or resend OTP</Text>
                  </TouchableOpacity>
                </View>
              )}

              {step === 3 && (
                <View style={styles.form}>
                  <CustomInput
                    label="New Password *"
                    isPassword
                    value={newPassword}
                    onChangeText={(t) => {
                      setError(null);
                      setNewPassword(t);
                    }}
                    placeholder="Minimum 8 characters"
                    leftIcon={<Lock size={18} color={BrandColors.primary} />}
                  />
                  <CustomInput
                    label="Confirm New Password *"
                    isPassword
                    value={confirmPassword}
                    onChangeText={(t) => {
                      setError(null);
                      setConfirmPassword(t);
                    }}
                    placeholder="Re-enter new password"
                    leftIcon={<KeyRound size={18} color={BrandColors.primary} />}
                  />
                </View>
              )}

              {error ? <Text style={styles.errorBanner}>{error}</Text> : null}

              <CustomButton
                title={
                  step === 1
                    ? 'Send OTP'
                    : step === 2
                      ? 'Verify OTP'
                      : 'Update Password'
                }
                loading={loading}
                onPress={
                  step === 1
                    ? handleSendOtp
                    : step === 2
                      ? handleVerifyOtp
                      : handleResetPassword
                }
              />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>

      <SuccessModal
        visible={resetDone}
        title="Password Reset"
        message="Your password has been updated. Please sign in with your new password."
        onClose={() => {
          setResetDone(false);
          router.replace('/login');
        }}
      />
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: BrandColors.primary },
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: Spacing.xxxl,
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  topBar: {
    paddingTop: 8,
    alignItems: 'flex-start',
  },
  backPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0, 34, 77, 0.65)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.full,
  },
  backText: { color: BrandColors.white, fontSize: 13, fontWeight: '700' },
  card: {
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
    ...Shadows.elevated,
  },
  cardLogo: {
    width: 150,
    height: 34,
    alignSelf: 'center',
    marginBottom: 2,
  },
  stepRow: {
    flexDirection: 'row',
    gap: 8,
  },
  stepPill: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: BrandColors.background,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: BrandColors.border,
  },
  stepPillActive: {
    backgroundColor: BrandColors.primary,
    borderColor: BrandColors.primary,
  },
  stepPillDone: {
    backgroundColor: BrandColors.success,
    borderColor: BrandColors.success,
  },
  stepPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: BrandColors.textSecondary,
  },
  cardTitle: { ...Typography.h2, color: BrandColors.primary },
  cardSubtitle: { ...Typography.caption, lineHeight: 18 },
  form: { gap: Spacing.md, marginTop: 4 },
  hintBanner: {
    backgroundColor: BrandColors.primarySoft,
    padding: Spacing.sm,
    borderRadius: Radius.sm,
  },
  hintText: { fontSize: 12.5, fontWeight: '700', color: BrandColors.primary },
  resendLink: {
    fontSize: 12.5,
    fontWeight: '700',
    color: BrandColors.primary,
    textAlign: 'right',
  },
  errorBanner: {
    backgroundColor: BrandColors.dangerSoft,
    color: BrandColors.danger,
    fontSize: 13,
    padding: Spacing.sm,
    borderRadius: Radius.sm,
  },
});
