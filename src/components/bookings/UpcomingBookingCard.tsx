import React from 'react';
import { View, StyleSheet, TouchableOpacity, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, Button } from '../ui';
import { useTheme, useAcceptedBid } from '../../hooks';
import { SPACING, FONT_SIZES } from '../../constants';
import { OpenRequest } from '../../store/slices/openRequestSlice';
import { formatBidPrice } from '../../utils/bid';
import { formatDisplayDate } from '../../utils/date';

interface UpcomingBookingCardProps {
  rfq: OpenRequest;
  onMessage: () => void;
  onViewDetails: () => void;
}

/**
 * A single `CONFIRMED`/`SCHEDULED` booking card in the Bookings tab's
 * "Upcoming" segment. Mover company name/accepted price come from whichever
 * bid on this RFQ is `ACCEPTED` (see `useAcceptedBid`) — truck/crew size
 * aren't exposed by any current bid/RFQ field, so that line is omitted
 * rather than fabricated until the backend adds them.
 */
export function UpcomingBookingCard({ rfq, onMessage, onViewDetails }: UpcomingBookingCardProps) {
  const { colors } = useTheme();
  const acceptedBid = useAcceptedBid(rfq.id);

  const handleCall = () => {
    Linking.openURL('tel:').catch(() => undefined);
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.background, borderColor: colors.border }]}>
      <View style={styles.headerRow}>
        <View style={[styles.badge, { backgroundColor: colors.success }]}>
          <Text style={styles.badgeText}>CONFIRMED</Text>
        </View>
        <Text style={[styles.dateText, { color: colors.text }]}>
          {formatDisplayDate(rfq.moveDate, rfq.moveDate)}
        </Text>
      </View>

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
          style={[styles.iconAction, { borderColor: colors.border }]}
          onPress={handleCall}
          activeOpacity={0.7}
        >
          <Ionicons name="call-outline" size={16} color={colors.text} />
          <Text style={[styles.iconActionText, { color: colors.text }]}>Call</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.iconAction, { borderColor: colors.border }]}
          onPress={onMessage}
          activeOpacity={0.7}
        >
          <Ionicons name="chatbubble-outline" size={16} color={colors.text} />
          <Text style={[styles.iconActionText, { color: colors.text }]}>Message</Text>
        </TouchableOpacity>
      </View>

      <Button title="View Move Details" onPress={onViewDetails} variant="outline" style={styles.detailsButton} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: SPACING.md,
    gap: SPACING.xs,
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
  dateText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    opacity: 0.8,
  },
  moverName: {
    fontWeight: '700',
    marginTop: SPACING.xs,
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
  iconAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: SPACING.sm,
  },
  iconActionText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
  },
  detailsButton: {
    marginTop: SPACING.xs,
  },
});
