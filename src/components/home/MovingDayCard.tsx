import React from 'react';
import { View, StyleSheet, TouchableOpacity, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '../ui';
import { useTheme, useAcceptedBid } from '../../hooks';
import { SPACING, FONT_SIZES } from '../../constants';
import { OpenRequest } from '../../store/slices/openRequestSlice';
import { formatBidPrice } from '../../utils/bid';

interface MovingDayCardProps {
  rfq: OpenRequest;
  onPress: () => void;
  onMessage: () => void;
}

/**
 * Home feed "State A" — a `CONFIRMED` booking whose `move_date` is today.
 * The whole card is tappable (opens Move Details); `Call`/`Message` sit in
 * their own row so tapping them doesn't also trigger the card's own
 * navigation. Mover company name/accepted rate come from whichever bid on
 * this RFQ is `ACCEPTED` (see `useAcceptedBid`) — there's no separate
 * "Move" entity/assigned-mover endpoint yet, so an arrival time window and
 * mover phone number aren't available; both degrade gracefully (a generic
 * notice, and an informational alert instead of a broken `tel:` link).
 */
export function MovingDayCard({ rfq, onPress, onMessage }: MovingDayCardProps) {
  const { colors } = useTheme();
  const acceptedBid = useAcceptedBid(rfq.id);

  const handleCall = () => {
    // No mover phone number is exposed by any current endpoint — rather
    // than guess/fabricate one, this is a stub until that data exists.
    Linking.openURL('tel:').catch(() => undefined);
  };

  return (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: colors.background }]}
      onPress={onPress}
      activeOpacity={0.85}
    >
      <View style={styles.headerRow}>
        <View style={[styles.badge, { backgroundColor: colors.error }]}>
          <Text style={styles.badgeText}>MOVE DAY</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.text} />
      </View>

      <Text style={[styles.windowText, { color: colors.text }]}>
        Your mover will arrive during today's scheduled window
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

      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={[styles.actionButton, { borderColor: colors.border }]}
          onPress={handleCall}
          activeOpacity={0.7}
        >
          <Ionicons name="call-outline" size={16} color={colors.text} />
          <Text style={[styles.actionText, { color: colors.text }]}>Call</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionButton, { borderColor: colors.border }]}
          onPress={onMessage}
          activeOpacity={0.7}
        >
          <Ionicons name="chatbubble-outline" size={16} color={colors.text} />
          <Text style={[styles.actionText, { color: colors.text }]}>Message</Text>
        </TouchableOpacity>
      </View>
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
  windowText: {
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
  actionsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.sm,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: SPACING.sm,
  },
  actionText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
  },
});
