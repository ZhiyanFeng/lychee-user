import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter, useLocalSearchParams, Link } from 'expo-router';
import { Container, Button, Input, Layout } from '../../components/ui';
import { Text as CustomText } from '../../components/ui/text';
import { useColors } from '../../hooks/useColors';
import { useAuth } from '../../contexts';
import { spacing } from '../../../themes';

export default function RegisterScreen() {
  const router = useRouter();
  const colors = useColors();
  const { signUp } = useAuth();
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRegister = async () => {
    setError('');

    if (!name || !email || !password || !confirmPassword) {
      setError('Please fill in all fields');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setLoading(true);

    try {
      const { nextStep } = await signUp(email, password);
      if (nextStep === 'CONFIRM_SIGN_UP') {
        // Cognito requires a verification code (emailed to the address just
        // submitted) before the account can sign in — unlike the previous
        // Firebase flow, which signed the user in immediately.
        router.push({
          pathname: '/(auth)/confirm-sign-up',
          params: { email, returnTo: (returnTo as string) || undefined },
        });
        return;
      }
      // Explicit navigation is required here rather than relying on
      // index.tsx's auth-state-listener redirect — a guest reaching this
      // screen mid-wizard (e.g. from the Small Moving Submit gate) never
      // mounts `/` at all, so that listener never fires. `returnTo` (when
      // present) sends them straight back to wherever they came from.
      router.replace((returnTo as any) || '/(app)');
    } catch (err: any) {
      setError(err.message || 'Failed to create account. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <Layout spacing={spacing.lg}>
            {/* Header */}
            <View style={styles.header}>
              <CustomText variant="title" style={styles.title}>
                Create Account
              </CustomText>
              <CustomText variant="body" style={[styles.subtitle, { color: colors.text }]}>
                Sign up to get started
              </CustomText>
            </View>

            {/* Error Message */}
            {error ? (
              <View style={[styles.errorContainer, { backgroundColor: `${colors.border}` }]}>
                <CustomText variant="caption" style={{ color: '#FF3B30' }}>
                  {error}
                </CustomText>
              </View>
            ) : null}

            {/* Form */}
            <View style={styles.form}>
              <Input
                label="Full Name"
                placeholder="Enter your full name"
                value={name}
                onChangeText={setName}
                autoCapitalize="words"
                autoComplete="name"
              />

              <Input
                label="Email"
                placeholder="Enter your email"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
              />

              <Input
                label="Password"
                placeholder="Create a password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoComplete="password-new"
              />

              <Input
                label="Confirm Password"
                placeholder="Confirm your password"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
                autoComplete="password-new"
              />

              <Button
                title={loading ? 'Creating Account...' : 'Sign Up'}
                onPress={handleRegister}
                disabled={loading}
                style={styles.registerButton}
              />
            </View>

            {/* Login Link */}
            <View style={styles.footer}>
              <Text style={{ color: colors.text }}>
                Already have an account?{' '}
              </Text>
              <Link
                href={{ pathname: '/(auth)/login', params: returnTo ? { returnTo } : undefined }}
                asChild
              >
                <Text style={[styles.loginLink, { color: colors.primary }]}>
                  Sign In
                </Text>
              </Link>
            </View>
          </Layout>
        </ScrollView>
      </KeyboardAvoidingView>
    </Container>
  );
}

const styles = StyleSheet.create({
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: spacing.xl,
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  title: {
    marginBottom: spacing.sm,
  },
  subtitle: {
    opacity: 0.7,
  },
  errorContainer: {
    padding: spacing.md,
    borderRadius: 8,
    alignItems: 'center',
  },
  form: {
    width: '100%',
  },
  registerButton: {
    marginTop: spacing.md,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.xl,
  },
  loginLink: {
    fontWeight: '600',
  },
});
