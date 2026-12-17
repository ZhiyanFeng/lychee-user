import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '../ui';
import { useTheme } from '../../hooks';
import { SPACING, FONT_SIZES } from '../../constants';

/**
 * Bookings tab's "History" segment currently has no backend data source at
 * all — `GET /rfqs/user/{userId}/open` only ever returns RFQs that are
 * "submitted but not completed/canceled" (per its own doc comment), so
 * there's nowhere to fetch COMPLETED/CANCELLED/EXPIRED moves from yet. This
 * renders a clear "nothing here yet" explanation instead of an empty blank
 * screen until the backend adds a completed-moves endpoint.
 */
export function HistoryEmptyState() {
  const { colors } = useTheme();

  return (
    <View style={styles.container}>
      <Text style={styles.icon}>🗂️</Text>
      <Text variant="body" style={styles.title}>No past moves yet</Text>
      <Text variant="caption" style={[styles.description, { color: colors.text }]}>
        Completed, cancelled, and expired moves will show up here once they're available.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.xl * 2,
    gap: SPACING.sm,
    paddingHorizontal: SPACING.lg,
  },
  icon: {
    fontSize: 48,
  },
  title: {
    fontWeight: '700',
    fontSize: FONT_SIZES.md,
  },
  description: {
    textAlign: 'center',
    opacity: 0.7,
  },
});
