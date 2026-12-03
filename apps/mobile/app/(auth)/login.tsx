import { MaterialCommunityIcons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { type LoginInput, loginSchema } from '@rec/validation';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Button, HelperText, Text, TextInput } from 'react-native-paper';

import { ApiError } from '../../src/api/client';
import { useAuth } from '../../src/auth/AuthContext';
import { API_URL } from '../../src/config';
import { palette, radius } from '../../src/theme';

export default function LoginScreen(): React.JSX.Element {
  const { signIn } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await signIn(values.email, values.password);
    } catch (error) {
      if (error instanceof ApiError) {
        setServerError(
          error.status === 429 ? 'Too many attempts. Please wait a minute.' : error.message,
        );
      } else {
        setServerError(
          `Cannot reach the server at ${API_URL}. Check your network and EXPO_PUBLIC_API_URL.`,
        );
      }
    }
  });

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <View style={styles.brandHeader}>
            <View style={styles.brandIcon}>
              <MaterialCommunityIcons name="shield-check-outline" size={26} color={palette.white} />
            </View>
            <Text variant="headlineSmall" style={styles.title}>
              REC Student Wellness
            </Text>
            <Text variant="bodySmall" style={styles.subtitle}>
              Rajalakshmi Engineering College · Student, Mentor &amp; Counsellor Portal
            </Text>
          </View>

          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                label="College email"
                mode="outlined"
                placeholder="student1.cse@rec.edu.in"
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={Boolean(errors.email)}
                style={styles.input}
              />
            )}
          />
          <HelperText type="error" visible={Boolean(errors.email)}>
            {errors.email?.message}
          </HelperText>

          <Controller
            control={control}
            name="password"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                label="Password"
                mode="outlined"
                autoCapitalize="none"
                secureTextEntry={!showPassword}
                right={
                  <TextInput.Icon
                    icon={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    onPress={() => setShowPassword((current) => !current)}
                  />
                }
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={Boolean(errors.password)}
                style={styles.input}
              />
            )}
          />
          <HelperText type="error" visible={Boolean(errors.password)}>
            {errors.password?.message}
          </HelperText>

          {serverError ? (
            <View style={styles.errorBox}>
              <MaterialCommunityIcons
                name="alert-circle-outline"
                size={18}
                color={palette.dangerInk}
              />
              <Text variant="bodySmall" style={styles.errorText}>
                {serverError}
              </Text>
            </View>
          ) : null}

          <Button
            mode="contained"
            onPress={() => void onSubmit()}
            loading={isSubmitting}
            disabled={isSubmitting}
            contentStyle={styles.buttonContent}
            style={styles.button}
          >
            Sign in
          </Button>

          <Text variant="labelSmall" style={styles.footerNote}>
            HODs and Super Admins sign in via the web Admin Portal.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: palette.bg },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    padding: 24,
  },
  brandHeader: {
    alignItems: 'center',
    marginBottom: 24,
  },
  brandIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  title: {
    color: palette.ink,
    fontWeight: '700',
    textAlign: 'center',
  },
  subtitle: {
    color: palette.inkSecondary,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
  input: {
    backgroundColor: palette.surface,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: palette.dangerBg,
    borderWidth: 1,
    borderColor: palette.dangerBorder,
    borderRadius: radius.md,
    padding: 12,
    marginBottom: 12,
  },
  errorText: {
    flex: 1,
    color: palette.dangerInk,
    lineHeight: 18,
  },
  button: {
    marginTop: 6,
    borderRadius: radius.md,
  },
  buttonContent: {
    height: 46,
  },
  footerNote: {
    marginTop: 18,
    textAlign: 'center',
    color: palette.inkMuted,
  },
});
