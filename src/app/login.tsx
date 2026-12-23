import { CustomButton } from '@/components/ui/CustomButton';
import { CustomInput } from '@/components/ui/CustomInput';
import { BrandColors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useAuthStore } from '@/store/useAuthStore';
import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { Lock, User } from 'lucide-react-native';
import { Controller, useForm } from 'react-hook-form';
import {
  Image,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { z } from 'zod';

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(3, 'Enter Email, Admission Number, Parent Username, or Mobile')
    .max(255, 'Identifier is too long'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginScreen() {
  const { login, isLoading, error, clearError } = useAuthStore();

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: 'meenakshi.sundaram@demo.school',
      password: 'Password@123',
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    clearError();
    try {
      await login({
        email: values.email,
        password: values.password,
        tenant_id: null,
        mfa_code: null,
      });
      router.replace('/(tabs)');
    } catch {
      // Error is handled in store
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
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.flex}
        >
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <View style={styles.topSpacer} />

            <View style={styles.card}>
              <Image
                source={require('../../assets/images/gyantutor-logo.png')}
                style={styles.cardLogo}
                resizeMode="contain"
              />
              <Text style={styles.cardTitle}>Sign In</Text>
              <Text style={styles.cardSubtitle}>
                Enter your Email, Admission Number, Parent Username, or Mobile Number.
              </Text>

              <View style={styles.form}>
                <Controller
                  control={control}
                  name="email"
                  render={({ field: { onChange, value } }) => (
                    <CustomInput
                      label="Email / Admission No. / Mobile"
                      autoCapitalize="none"
                      keyboardType="email-address"
                      value={value}
                      onChangeText={(text) => {
                        clearError();
                        onChange(text);
                      }}
                      placeholder="Enter email, admission no. or mobile"
                      error={errors.email?.message}
                      leftIcon={<User size={18} color={BrandColors.primary} />}
                    />
                  )}
                />

                <Controller
                  control={control}
                  name="password"
                  render={({ field: { onChange, value } }) => (
                    <CustomInput
                      label="Password"
                      isPassword
                      value={value}
                      onChangeText={(text) => {
                        clearError();
                        onChange(text);
                      }}
                      placeholder="Enter password"
                      error={errors.password?.message}
                      leftIcon={<Lock size={18} color={BrandColors.primary} />}
                    />
                  )}
                />

                {error ? <Text style={styles.errorBanner}>{error}</Text> : null}

                <CustomButton
                  title="Sign In"
                  onPress={handleSubmit(onSubmit)}
                  loading={isLoading}
                />
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: {
    flex: 1,
    backgroundColor: BrandColors.primary,
  },
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: Spacing.xxxl,
    flexGrow: 1,
    justifyContent: 'flex-end',
  },
  topSpacer: {
    height: 180,
  },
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
  cardTitle: {
    ...Typography.h2,
    color: BrandColors.primary,
  },
  cardSubtitle: {
    ...Typography.caption,
    lineHeight: 18,
  },
  form: {
    gap: Spacing.md,
    marginTop: 4,
  },
  errorBanner: {
    backgroundColor: BrandColors.dangerSoft,
    color: BrandColors.danger,
    fontSize: 13,
    padding: Spacing.sm,
    borderRadius: Radius.sm,
  },
});
