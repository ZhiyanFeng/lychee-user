import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '../ui';
import { useTheme, useAcceptedBid } from '../../hooks';
import { SPACING, FONT_SIZES } from '../../constants';
import { OpenRequest } from '../../store/slices/openRequestSlice';
import { formatBidPrice } from '../../utils/bid';
import { formatCountdownLabel } from '../../utils/date';

interface UpcomingMoveCardProps {
  rfq: OpenRequest;
  onPress: () => void;
}

/**
 * Home feed "State B" — a `CONFIRMED` booking whose `move_date` is after
 * today. Unlike `MovingDayCard`, there's no Call/Message row here (that
 * urgency only applies once it's actually moving day); the whole card is
 * tappable to open Move Details instead.
 */
export function UpcomingMoveCard({ rfq, onPress }: UpcomingMoveCardProps) {
  const { colors } = useTheme();
  const acceptedBid = useAcceptedBid(rfq.id);

  return (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: colors.background }]}
      onPress={onPress}
      activeOpacity={0.85}
    >
      <View style={styles.headerRow}>
        <View style={[styles.badge, { backgroundColor: colors.success }]}>
          <Text style={styles.badgeText}>CONFIRMED</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.text} />
      </View>

      <Text style={[styles.countdownText, { color: colors.text }]}>
        {formatCountdownLabel(rfq.moveDate)}
      </Text>

      <View style={[styles.divider, { backgroundColor: colors.border }]} />

      <Text variant="body" style={styles.moverName} numberOfLines={1}>
        {acceptedBid?.moverName ?? 'Mover details pending'}
      </Text>
      {acceptedBid ? (
        <Text style={[styles.rate, { color: colors.primary }]}>{formatBidPrice(acceptedBid)}</Text>
      ) : null}

      <Text style={[styles.routeText, { color: colors.text }]} numberOfLines={1}>
        {rfq.originAddress.formattedAddress} → {rfq.destinationAddress.formattedAddress}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    padding: SPACING.md,
    gap: SPACING.xs,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badge: {
    borderRadius: 16,
    paddingVertical: SPACING.xs / 2,
    paddingHorizontal: SPACING.sm,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: FONT_SIZES.xs,
    fontWeight: '800',
  },
  countdownText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: SPACING.xs,
  },
  moverName: {
    fontWeight: '700',
  },
  rate: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
  },
  routeText: {
    fontSize: FONT_SIZES.sm,
    opacity: 0.8,
    marginTop: SPACING.xs / 2,
  },
});
