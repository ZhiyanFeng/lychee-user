import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, Button } from '../ui';
import { useTheme } from '../../hooks';
import { SPACING, FONT_SIZES } from '../../constants';

const HIGHLIGHTS = [
  'Compare verified local movers',
  'Upfront transparent quotes',
  'Direct in-app mover chat',
];

interface OnboardingCardProps {
  onPressGetQuotes: () => void;
}

/**
 * Home feed "State C" — shown when the signed-in user has zero confirmed
 * bookings and zero open `BIDDING` RFQs (a brand-new or fully "idle" user),
 * so the feed is never a bare empty screen.
 */
export function OnboardingCard({ onPressGetQuotes }: OnboardingCardProps) {
  const { colors } = useTheme();

  return (
    <View style={[styles.card, { backgroundColor: colors.background, borderColor: colors.border }]}>
      <Text variant="title" style={styles.title}>
        Ready for your next move?
      </Text>

      <View style={styles.highlights}>
        {HIGHLIGHTS.map((highlight) => (
          <View key={highlight} style={styles.highlightRow}>
            <Ionicons name="checkmark-circle" size={18} color={colors.success} />
            <Text style={[styles.highlightText, { color: colors.text }]}>{highlight}</Text>
          </View>
        ))}
      </View>

      <Button title="Get Free Quotes" onPress={onPressGetQuotes} style={styles.cta} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  title: {
    textAlign: 'center',
  },
  highlights: {
    gap: SPACING.sm,
  },
  highlightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  highlightText: {
    fontSize: FONT_SIZES.sm,
    flex: 1,
  },
  cta: {
    marginTop: SPACING.xs,
  },
});
