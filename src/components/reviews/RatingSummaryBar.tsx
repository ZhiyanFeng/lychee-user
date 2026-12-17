import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '../ui';
import { StarRating } from './StarRating';
import { useTheme } from '../../hooks';
import { SPACING, FONT_SIZES } from '../../constants';
import type { RatingSummary } from '../../types';

interface RatingSummaryBarProps {
  summary: RatingSummary | undefined;
  loading?: boolean;
}

/** Mover profile header: average rating, star display, review count, a
 * 5-to-1 star histogram, and top attribute tags. Renders a "No reviews
 * yet" state when `summary` is undefined/has no reviews, since a new
 * mover's `averageRating` is `null` (distinct from an actual 0-star
 * average). */
export function RatingSummaryBar({ summary, loading }: RatingSummaryBarProps) {
  const { colors } = useTheme();

  if (loading && !summary) {
    return (
      <View style={styles.container}>
        <Text variant="body" style={{ opacity: 0.6 }}>
          Loading rating…
        </Text>
      </View>
    );
  }

  if (!summary || summary.reviewCount === 0 || summary.averageRating === null) {
    return (
      <View style={styles.container}>
        <Text variant="body" style={{ opacity: 0.6 }}>
          No reviews yet
        </Text>
      </View>
    );
  }

  const maxCount = Math.max(1, ...Object.values(summary.ratingHistogram));

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text variant="title">{summary.averageRating.toFixed(1)}</Text>
        <View style={styles.headerStars}>
          <StarRating rating={summary.averageRating} size={18} readOnly />
          <Text variant="caption" style={{ opacity: 0.6 }}>
            {summary.reviewCount} review{summary.reviewCount === 1 ? '' : 's'}
          </Text>
        </View>
      </View>

      <View style={styles.histogram}>
        {[5, 4, 3, 2, 1].map((star) => {
          const count = summary.ratingHistogram[String(star)] ?? 0;
          const widthPct = (count / maxCount) * 100;
          return (
            <View key={star} style={styles.histogramRow}>
              <Text variant="caption" style={styles.histogramLabel}>
                {star}★
              </Text>
              <View style={[styles.histogramTrack, { backgroundColor: colors.border }]}>
                <View
                  style={[
                    styles.histogramFill,
                    { width: `${widthPct}%`, backgroundColor: colors.warning },
                  ]}
                />
              </View>
              <Text variant="caption" style={styles.histogramCount}>
                {count}
              </Text>
            </View>
          );
        })}
      </View>

      {summary.topTags.length > 0 && (
        <View style={styles.tagsRow}>
          {summary.topTags.map((tag) => (
            <View key={tag.code} style={[styles.tag, { borderColor: colors.border }]}>
              <Text style={styles.tagText}>
                {tag.label} ({tag.count})
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: SPACING.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  headerStars: {
    gap: 2,
  },
  histogram: {
    gap: 4,
  },
  histogramRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  histogramLabel: {
    width: 24,
  },
  histogramTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  histogramFill: {
    height: '100%',
    borderRadius: 3,
  },
  histogramCount: {
    width: 24,
    textAlign: 'right',
    opacity: 0.6,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
    marginTop: SPACING.xs,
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
});
