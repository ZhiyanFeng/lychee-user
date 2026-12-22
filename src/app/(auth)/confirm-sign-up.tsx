import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter, useLocalSearchParams, Link } from 'expo-router';
import { Container, Button, Input, Layout } from '../../components/ui';
import { Text as CustomText } from '../../components/ui/text';
import { useColors } from '../../hooks/useColors';
import { useAuth } from '../../contexts';
import { spacing } from '../../../themes';

/**
 * Cognito-required step that didn't exist under Firebase: after `signUp`,
 * the account can't sign in until the emailed verification code is
 * confirmed here. `signUp` was called with `autoSignIn: true`, so a
 * successful confirmation signs the user straight in rather than requiring
 * a separate login.
 */
export default function ConfirmSignUpScreen() {
  const router = useRouter();
  const colors = useColors();
  const { confirmSignUp } = useAuth();
  const { email, returnTo } = useLocalSearchParams<{ email?: string; returnTo?: string }>();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleConfirm = async () => {
    setError('');

    if (!email) {
      setError('Missing email — please sign up again.');
      return;
    }
    if (!code) {
      setError('Please enter the verification code sent to your email');
      return;
    }

    setLoading(true);
    try {
      const { nextStep } = await confirmSignUp(email, code);
      if (nextStep === 'COMPLETE_AUTO_SIGN_IN') {
        router.replace((returnTo as any) || '/(app)');
      } else {
        router.replace({ pathname: '/(auth)/login', params: returnTo ? { returnTo } : undefined });
      }
    } catch (err: any) {
      setError(err.message || 'Failed to confirm account. Please try again.');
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
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <Layout spacing={spacing.lg}>
            <View style={styles.header}>
              <CustomText variant="title" style={styles.title}>
                Verify Your Email
              </CustomText>
              <CustomText variant="body" style={[styles.subtitle, { color: colors.text }]}>
                Enter the verification code we sent to {email}
              </CustomText>
            </View>

            {error ? (
              <View style={[styles.errorContainer, { backgroundColor: `${colors.border}` }]}>
                <CustomText variant="caption" style={{ color: '#FF3B30' }}>
                  {error}
                </CustomText>
              </View>
            ) : null}

            <View style={styles.form}>
              <Input
                label="Verification Code"
                placeholder="Enter the code from your email"
                value={code}
                onChangeText={setCode}
                keyboardType="number-pad"
                autoCapitalize="none"
              />

              <Button
                title={loading ? 'Verifying...' : 'Verify'}
                onPress={handleConfirm}
                disabled={loading}
                style={styles.button}
              />
            </View>

            <View style={styles.footer}>
              <Link href="/(auth)/login" asChild>
                <Text style={[styles.loginLink, { color: colors.primary }]}>← Back to Login</Text>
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
    textAlign: 'center',
  },
  subtitle: {
    opacity: 0.7,
    textAlign: 'center',
  },
  errorContainer: {
    padding: spacing.md,
    borderRadius: 8,
    alignItems: 'center',
  },
  form: {
    width: '100%',
  },
  button: {
    marginTop: spacing.md,
  },
  footer: {
    alignItems: 'center',
    marginTop: spacing.xl,
  },
  loginLink: {
    fontWeight: '600',
  },
});
