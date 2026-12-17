import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text, Button } from '../ui';
import { useTheme } from '../../hooks';
import { SPACING, FONT_SIZES } from '../../constants';

interface UpcomingEmptyStateProps {
  onCreateBooking: () => void;
}

/** "No confirmed moves yet" placeholder shown inside the `Upcoming`
 * segment — rendered alongside (not instead of) `BookingsTabBar`, so the
 * `History` segment stays reachable even while `Upcoming` is empty. */
export function UpcomingEmptyState({ onCreateBooking }: UpcomingEmptyStateProps) {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, { borderColor: colors.border }]}>
      <Text style={styles.icon}>📅</Text>
      <Text variant="body" style={styles.title}>No upcoming bookings</Text>
      <Text variant="caption" style={[styles.description, { color: colors.text }]}>
        Once a mover's bid is accepted, your confirmed move will show up here.
      </Text>
      <Button title="+ New Booking" onPress={onCreateBooking} style={styles.button} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: SPACING.lg,
    padding: SPACING.xl,
    borderRadius: 12,
    borderWidth: 2,
    borderStyle: 'dashed',
    alignItems: 'center',
    gap: SPACING.sm,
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
  button: {
    marginTop: SPACING.sm,
    alignSelf: 'stretch',
  },
});
