import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Text } from '../ui';
import { useTheme } from '../../hooks';
import { SPACING, FONT_SIZES } from '../../constants';

export type BookingsSegment = 'upcoming' | 'history';

interface BookingsTabBarProps {
  segment: BookingsSegment;
  onChange: (segment: BookingsSegment) => void;
  /** Count badge on the "Upcoming" segment — omitted/0 hides the badge. */
  upcomingCount?: number;
}

/**
 * Bookings tab's top segmented control — `Upcoming` (with an active-count
 * badge) and `History`.
 */
export function BookingsTabBar({ segment, onChange, upcomingCount = 0 }: BookingsTabBarProps) {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.border + '30' }]}>
      {(['upcoming', 'history'] as BookingsSegment[]).map((value) => {
        const active = segment === value;
        return (
          <TouchableOpacity
            key={value}
            style={[
              styles.segment,
              active && { backgroundColor: colors.background, shadowOpacity: 0.08 },
            ]}
            onPress={() => onChange(value)}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.segmentText,
                { color: active ? colors.primary : colors.text, opacity: active ? 1 : 0.7 },
              ]}
            >
              {value === 'upcoming' ? 'Upcoming' : 'History'}
            </Text>
            {value === 'upcoming' && upcomingCount > 0 ? (
              <View style={[styles.badge, { backgroundColor: colors.primary }]}>
                <Text style={styles.badgeText}>{upcomingCount > 9 ? '9+' : upcomingCount}</Text>
              </View>
            ) : null}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 4,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
    paddingVertical: SPACING.sm,
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 2,
  },
  segmentText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
  },
  badge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
});
