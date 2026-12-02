import { zodResolver } from '@hookform/resolvers/zod';
import { type LoginInput, loginSchema } from '@rec/validation';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { Button, HelperText, Text, TextInput } from 'react-native-paper';

import { ApiError } from '../../src/api/client';
import { useAuth } from '../../src/auth/AuthContext';
import { API_URL } from '../../src/config';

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
      // The root AuthGate routes to the role's home once the user is set.
    } catch (error) {
      if (error instanceof ApiError) {
        setServerError(error.status === 429 ? 'Too many attempts. Please wait a minute.' : error.message);
      } else {
        setServerError(`Cannot reach the server at ${API_URL}. Check your network and EXPO_PUBLIC_API_URL.`);
      }
    }
  });

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.container}>
        <Text variant="headlineMedium" style={styles.title}>
          REC Wellness
        </Text>
        <Text variant="bodyMedium" style={styles.subtitle}>
          Sign in with your college account
        </Text>

        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="Email"
              mode="outlined"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={Boolean(errors.email)}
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
                  icon={showPassword ? 'eye-off' : 'eye'}
                  onPress={() => setShowPassword((current) => !current)}
                />
              }
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={Boolean(errors.password)}
            />
          )}
        />
        <HelperText type="error" visible={Boolean(errors.password)}>
          {errors.password?.message}
        </HelperText>

        {serverError ? (
          <HelperText type="error" visible>
            {serverError}
          </HelperText>
        ) : null}

        <Button
          mode="contained"
          onPress={() => void onSubmit()}
          loading={isSubmitting}
          disabled={isSubmitting}
          style={styles.button}
        >
          Sign in
        </Button>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, justifyContent: 'center', padding: 24 },
  title: { textAlign: 'center' },
  subtitle: { textAlign: 'center', marginBottom: 24, opacity: 0.7 },
  button: { marginTop: 16 },
});
