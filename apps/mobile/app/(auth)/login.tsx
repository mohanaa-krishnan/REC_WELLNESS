import { MaterialCommunityIcons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { type LoginInput, loginSchema } from '@rec/validation';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import { ApiError } from '../../src/api/client';
import { useAuth } from '../../src/auth/AuthContext';
import { API_URL } from '../../src/config';
import { fontFamily, palette, radius } from '../../src/theme';

const HIGHLIGHTS = [
  'Students confirm weekly mentoring availability and review mentor remarks',
  'Faculty mentors record attendance, conduct sessions, and request reschedules',
  'Counsellors stay aligned across REC departments with strict role isolation',
] as const;

export default function LoginScreen(): React.JSX.Element {
  const { signIn } = useAuth();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null);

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
          error.status === 429 ? 'Too many login attempts. Please wait a minute.' : error.message,
        );
      } else {
        setServerError(
          `Cannot reach the API at ${API_URL}. Verify the backend server is running.`,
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
        contentContainerStyle={[styles.page, isWide ? styles.pageRow : styles.pageColumn]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Left institutional panel — matches Admin Portal split layout & typography */}
        <View style={[styles.brandPanel, isWide ? styles.brandPanelWide : styles.brandPanelCompact]}>
          <View style={styles.brandTop}>
            <View style={styles.brandIcon}>
              <MaterialCommunityIcons name="shield-check-outline" size={22} color={palette.white} />
            </View>
            <View>
              <Text style={styles.brandName}>REC Student Wellness</Text>
              <Text style={styles.brandSub}>Rajalakshmi Engineering College, Chennai</Text>
            </View>
          </View>

          <View style={styles.brandMiddle}>
            <Text style={[styles.heroTitle, isWide && styles.heroTitleWide]}>
              Weekly Mentoring &amp; Student Wellness Portal
            </Text>
            <Text style={styles.heroBody}>
              Stay connected with your assigned mentor, confirm weekly mentoring sessions, track
              attendance, and review session remarks in one calm workspace.
            </Text>

            <View style={styles.bulletList}>
              {HIGHLIGHTS.map((item) => (
                <View key={item} style={styles.bulletRow}>
                  <MaterialCommunityIcons
                    name="check-circle-outline"
                    size={16}
                    color="#A7F3D0"
                    style={styles.bulletIcon}
                  />
                  <Text style={styles.bulletText}>{item}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.brandFooter}>
            <MaterialCommunityIcons name="lock-outline" size={14} color="rgba(255,255,255,0.72)" />
            <Text style={styles.brandFooterText}>
              HODs and Super Admins sign in via the web Admin Portal.
            </Text>
          </View>
        </View>

        {/* Right sign-in panel — exact Admin Portal card, label, input, and button styling */}
        <View style={[styles.formPanel, isWide ? styles.formPanelWide : styles.formPanelCompact]}>
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>Sign in to Student Wellness</Text>
              <Text style={styles.cardSubtitle}>
                Enter your REC Student, Faculty Mentor, or Counsellor credentials.
              </Text>
            </View>

            <View style={styles.formBody}>
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>College email</Text>
                <Controller
                  control={control}
                  name="email"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <TextInput
                      placeholder="student1.cse@rec.edu.in"
                      placeholderTextColor="#8B919C"
                      autoCapitalize="none"
                      autoComplete="email"
                      keyboardType="email-address"
                      returnKeyType="next"
                      value={value}
                      onChangeText={onChange}
                      onFocus={() => setFocusedField('email')}
                      onBlur={() => {
                        setFocusedField(null);
                        onBlur();
                      }}
                      style={[
                        styles.input,
                        focusedField === 'email' && styles.inputFocused,
                        Boolean(errors.email) && styles.inputError,
                      ]}
                    />
                  )}
                />
                {errors.email ? (
                  <Text style={styles.fieldError}>{errors.email.message}</Text>
                ) : null}
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Password</Text>
                <View
                  style={[
                    styles.passwordWrap,
                    focusedField === 'password' && styles.inputFocused,
                    Boolean(errors.password) && styles.inputError,
                  ]}
                >
                  <Controller
                    control={control}
                    name="password"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <TextInput
                        placeholder="Enter your password"
                        placeholderTextColor="#8B919C"
                        autoCapitalize="none"
                        secureTextEntry={!showPassword}
                        returnKeyType="go"
                        onSubmitEditing={() => void onSubmit()}
                        value={value}
                        onChangeText={onChange}
                        onFocus={() => setFocusedField('password')}
                        onBlur={() => {
                          setFocusedField(null);
                          onBlur();
                        }}
                        style={styles.passwordInput}
                      />
                    )}
                  />
                  <Pressable
                    onPress={() => setShowPassword((prev) => !prev)}
                    hitSlop={8}
                    style={styles.eyeButton}
                    accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                  >
                    <MaterialCommunityIcons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={18}
                      color={palette.inkSecondary}
                    />
                  </Pressable>
                </View>
                {errors.password ? (
                  <Text style={styles.fieldError}>{errors.password.message}</Text>
                ) : null}
              </View>

              {serverError ? (
                <View style={styles.errorAlert} accessibilityRole="alert">
                  <MaterialCommunityIcons
                    name="alert-circle-outline"
                    size={16}
                    color={palette.dangerInk}
                    style={styles.errorAlertIcon}
                  />
                  <Text style={styles.errorAlertText}>{serverError}</Text>
                </View>
              ) : null}

              <Pressable
                onPress={() => void onSubmit()}
                disabled={isSubmitting}
                style={({ pressed }) => [
                  styles.submitButton,
                  pressed && styles.submitButtonPressed,
                  isSubmitting && styles.submitButtonDisabled,
                ]}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color={palette.white} />
                ) : (
                  <Text style={styles.submitButtonText}>Sign in</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const baseFont = fontFamily ? { fontFamily } : {};

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: palette.bg },
  page: { flexGrow: 1, minHeight: '100%' },
  pageRow: { flexDirection: 'row' },
  pageColumn: { flexDirection: 'column' },

  /* Left institutional teal panel */
  brandPanel: {
    backgroundColor: palette.primary,
    justifyContent: 'space-between',
  },
  brandPanelWide: {
    flex: 5,
    padding: 48,
  },
  brandPanelCompact: {
    width: '100%',
    paddingHorizontal: 24,
    paddingVertical: 28,
  },
  brandTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  brandIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    ...baseFont,
    fontSize: 16,
    fontWeight: '600',
    color: palette.white,
    letterSpacing: -0.2,
  },
  brandSub: {
    ...baseFont,
    fontSize: 12,
    color: 'rgba(255,255,255,0.75)',
    marginTop: 1,
  },
  brandMiddle: {
    marginVertical: 32,
  },
  heroTitle: {
    ...baseFont,
    fontSize: 24,
    fontWeight: '600',
    lineHeight: 31,
    letterSpacing: -0.4,
    color: palette.white,
  },
  heroTitleWide: {
    fontSize: 30,
    lineHeight: 38,
  },
  heroBody: {
    ...baseFont,
    marginTop: 14,
    maxWidth: 440,
    fontSize: 14,
    lineHeight: 22,
    color: 'rgba(255,255,255,0.85)',
  },
  bulletList: {
    marginTop: 22,
    gap: 10,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  bulletIcon: {
    marginTop: 2,
  },
  bulletText: {
    ...baseFont,
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(255,255,255,0.92)',
  },
  brandFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandFooterText: {
    ...baseFont,
    fontSize: 12,
    color: 'rgba(255,255,255,0.72)',
  },

  /* Right sign-in panel */
  formPanel: {
    backgroundColor: palette.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formPanelWide: {
    flex: 7,
    padding: 40,
  },
  formPanelCompact: {
    width: '100%',
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  card: {
    width: '100%',
    maxWidth: 448,
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    padding: 32,
    shadowColor: '#171A1F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 1,
  },
  cardHeader: {
    marginBottom: 24,
  },
  cardTitle: {
    ...baseFont,
    fontSize: 20,
    fontWeight: '600',
    letterSpacing: -0.3,
    color: palette.ink,
  },
  cardSubtitle: {
    ...baseFont,
    marginTop: 6,
    fontSize: 14,
    lineHeight: 20,
    color: palette.inkSecondary,
  },
  formBody: {
    gap: 16,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    ...baseFont,
    fontSize: 14,
    fontWeight: '500',
    color: palette.ink,
  },
  input: {
    ...baseFont,
    height: 40,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.borderStrong,
    backgroundColor: palette.surface,
    paddingHorizontal: 12,
    fontSize: 14,
    color: palette.ink,
  },
  passwordWrap: {
    height: 40,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.borderStrong,
    backgroundColor: palette.surface,
    flexDirection: 'row',
    alignItems: 'center',
  },
  passwordInput: {
    ...baseFont,
    flex: 1,
    height: '100%',
    paddingHorizontal: 12,
    fontSize: 14,
    color: palette.ink,
  },
  eyeButton: {
    paddingHorizontal: 12,
    height: '100%',
    justifyContent: 'center',
  },
  inputFocused: {
    borderColor: palette.primary,
    borderWidth: 1.5,
  },
  inputError: {
    borderColor: palette.dangerInk,
  },
  fieldError: {
    ...baseFont,
    fontSize: 12,
    color: palette.dangerInk,
  },
  errorAlert: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.dangerBorder,
    backgroundColor: palette.dangerBg,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  errorAlertIcon: {
    marginTop: 2,
  },
  errorAlertText: {
    ...baseFont,
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    color: palette.dangerInk,
  },
  submitButton: {
    height: 42,
    borderRadius: radius.md,
    backgroundColor: palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  submitButtonPressed: {
    backgroundColor: palette.primaryHover,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    ...baseFont,
    fontSize: 14,
    fontWeight: '500',
    color: palette.white,
  },
});
