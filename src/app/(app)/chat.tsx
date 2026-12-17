import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Container, Text } from '../../components/ui';
import { useColors } from '../../hooks/useColors';

/**
 * Placeholder Chat screen — there's no chat/messaging slice or endpoint in
 * this codebase yet, so this explains how to actually reach a mover today
 * (via a bid on an open request) instead of showing a fake inbox.
 */
export default function ChatScreen() {
  const colors = useColors();

  return (
    <Container>
      <View style={styles.content}>
        <Text style={styles.icon}>💬</Text>
        <Text variant="body" style={styles.title}>No conversations yet</Text>
        <Text variant="caption" style={[styles.description, { color: colors.text }]}>
          Once a mover sends you a bid, you can message them directly from that bid on your
          Bookings tab.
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
