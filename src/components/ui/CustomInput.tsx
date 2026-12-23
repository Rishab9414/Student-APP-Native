import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
} from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { BrandColors, Radius, Spacing, Typography } from '@/constants/theme';

interface CustomInputProps extends TextInputProps {
  label?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  isPassword?: boolean;
}

export function CustomInput({
  label,
  error,
  leftIcon,
  isPassword = false,
  style,
  ...props
}: CustomInputProps) {
  const [hidden, setHidden] = useState(isPassword);

  return (
    <View style={styles.container}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[styles.inputWrapper, error ? styles.inputError : null]}>
        {leftIcon ? <View style={styles.leftIcon}>{leftIcon}</View> : null}
        <TextInput
          placeholderTextColor={BrandColors.textMuted}
          secureTextEntry={hidden}
          style={[styles.input, style]}
          {...props}
        />
        {isPassword ? (
          <TouchableOpacity
            onPress={() => setHidden((prev) => !prev)}
            hitSlop={10}
            style={styles.eyeButton}
          >
            {hidden ? (
              <EyeOff size={18} color={BrandColors.textSecondary} />
            ) : (
              <Eye size={18} color={BrandColors.textSecondary} />
            )}
          </TouchableOpacity>
        ) : null}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  label: {
    ...Typography.label,
    color: BrandColors.text,
  },
  inputWrapper: {
    minHeight: 48,
    backgroundColor: BrandColors.white,
    borderWidth: 1,
    borderColor: BrandColors.border,
    borderRadius: Radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
  },
  inputError: {
    borderColor: BrandColors.danger,
  },
  leftIcon: {
    marginRight: Spacing.sm,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: BrandColors.text,
    paddingVertical: 10,
  },
  eyeButton: {
    paddingLeft: Spacing.sm,
  },
  errorText: {
    fontSize: 12,
    color: BrandColors.danger,
  },
});
