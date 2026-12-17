import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Container, Text } from '../../components/ui';
import { useColors } from '../../hooks/useColors';

/**
 * Placeholder Notifications screen — there is no in-app notifications-list
 * endpoint yet (the backend only exposes push-token device registration
 * under `/notifications/devices`, not a feed of past notifications), so
 * this renders a simple empty state rather than faking data. No unread
 * badge count is wired up anywhere else in the app for the same reason.
 */
export default function NotificationsScreen() {
  const colors = useColors();

  return (
    <Container>
      <View style={styles.content}>
        <Text style={styles.icon}>🔔</Text>
        <Text variant="body" style={styles.title}>No notifications yet</Text>
        <Text variant="caption" style={[styles.description, { color: colors.text }]}>
          We'll let you know here when movers respond to your requests.
        </Text>
      </View>
    </Container>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 24,
  },
  icon: {
    fontSize: 48,
  },
  title: {
    fontWeight: '700',
    fontSize: 16,
  },
  description: {
    textAlign: 'center',
    opacity: 0.7,
  },
});
