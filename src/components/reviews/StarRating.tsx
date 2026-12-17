import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../hooks';
import { SPACING } from '../../constants';

interface StarRatingProps {
  /** Current rating, 1-5. `0` renders all stars empty (nothing picked yet). */
  rating: number;
  /** Omit for a read-only display (e.g. `ReviewCard`); provide to make the
   * stars tappable (e.g. the "Rate your move" screen). */
  onChange?: (rating: number) => void;
  size?: number;
  /** Visually hidden when `onChange` is omitted either way, but kept for
   * clarity at call sites that explicitly want the read-only look. */
  readOnly?: boolean;
}

/**
 * Five tappable/display-only stars, 1-5. Where the "stars" actually come
 * from: this is the only UI for the backend's `mover_reviews.rating`
 * SMALLINT column (1-5, DB `CHECK` constraint) — there's no separate
 * star-rating concept server-side, it's just this integer rendered as
 * filled/outline star icons.
 */
export function StarRating({ rating, onChange, size = 32, readOnly = !onChange }: StarRatingProps) {
  const { colors } = useTheme();
  const stars = [1, 2, 3, 4, 5];

  return (
    <View style={styles.row}>
      {stars.map((star) => {
        const filled = star <= Math.round(rating);
        const icon = filled ? 'star' : 'star-outline';
        if (readOnly) {
          return (
            <Ionicons key={star} name={icon} size={size} color={colors.warning} style={styles.star} />
          );
        }
        return (
          <Pressable key={star} onPress={() => onChange?.(star)} hitSlop={6} style={styles.star}>
            <Ionicons name={icon} size={size} color={colors.warning} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
  },
  star: {
    marginRight: SPACING.xs,
  },
});
