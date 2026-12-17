import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, Text } from '../ui';
import { StarRating } from './StarRating';
import { useTheme } from '../../hooks';
import { formatDisplayDate } from '../../utils/date';
import { SPACING, FONT_SIZES } from '../../constants';
import type { MoverReview } from '../../types';

interface ReviewCardProps {
  review: MoverReview;
}

/** Read-only card for one mover review — rating, "Verified" badge, tags,
 * optional comment, reviewer's first name, and date. Used by the mover
 * profile's reviews tab/list. */
export function ReviewCard({ review }: ReviewCardProps) {
  const { colors } = useTheme();

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <StarRating rating={review.rating} size={16} readOnly />
        {review.verified && (
          <View style={styles.verifiedBadge}>
            <Ionicons name="checkmark-circle" size={14} color={colors.success} />
            <Text style={[styles.verifiedText, { color: colors.success }]}>Verified</Text>
          </View>
        )}
      </View>

      {review.tags.length > 0 && (
        <View style={styles.tagsRow}>
          {review.tags.map((tag) => (
            <View
              key={tag.code}
              style={[
                styles.tag,
                { borderColor: tag.sentiment === 'NEGATIVE' ? colors.error : colors.border },
              ]}
            >
              <Text style={styles.tagText}>{tag.label}</Text>
            </View>
          ))}
        </View>
      )}

      {!!review.comment && (
        <Text variant="body" style={styles.comment}>
          {review.comment}
        </Text>
      )}

      <Text variant="caption" style={[styles.meta, { color: colors.text }]}>
        {review.customerFirstName || 'Anonymous'} · {formatDisplayDate(review.createdAt.slice(0, 10), '')}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: SPACING.sm,
    gap: SPACING.xs,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  verifiedText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  tag: {
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 2,
    paddingHorizontal: SPACING.sm,
  },
  tagText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
  },
  comment: {
    marginTop: SPACING.xs / 2,
  },
  meta: {
    opacity: 0.6,
    marginTop: SPACING.xs / 2,
  },
});
