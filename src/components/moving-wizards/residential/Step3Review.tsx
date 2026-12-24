import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text, formatPropertyTypeLabel } from '../../ui';
import type { PropertyTypeOption } from '../../ui';
import type { AddressDetails, SpecialtyItem } from '../../../store/slices/movingRequestSlice';
import { useColors } from '../../../hooks/useColors';
import { formatDisplayDate } from '../../../utils/date';
import { spacing } from '../../../../themes';

interface Step3ReviewProps {
  fromAddress: AddressDetails | null;
  toAddress: AddressDetails | null;
  pickupPropertyType: PropertyTypeOption | null;
  destinationPropertyType: PropertyTypeOption | null;
  moveDate: string;
  timeWindow: string;
  notes: string;
  specialtyItems: SpecialtyItem[];
  /** Precomputed display label for the RFQ-level "How much are you moving?"
   *  choice (e.g. "2 Bed"), or `null` if not yet selected — mapping from the
   *  raw `roomsToMove` number to a label lives at the call site (see
   *  `ROOMS_TO_MOVE_OPTIONS` in `Step2Schedule`) so this component doesn't
   *  need its own copy of that option list. */
  roomsToMoveLabel?: string | null;
  submitError: string | null;
  /** True if the signed-in Firebase user has no `users` row yet — surfaces a
   * "Complete your profile first" banner in that case; the actual
   * Submit/Create Profile action lives in the wizard's sticky bottom
   * footer (see `BookingFlow`), not in this component. */
  needsProfile: boolean;
  /** True if there's no signed-in Firebase user at all (guest browsing the
   * wizard) — surfaces a "Create an account first" banner, taking
   * precedence over `needsProfile` since there's nothing to check a
   * profile against without a Firebase account. */
  needsAuth: boolean;
}

/**
 * Step 3 of the booking wizard: a read-only summary of everything captured
 * in steps 1-2, and an explainer banner for the hourly-bidding pricing model
 * (no fixed quote shown here — movers bid after reviewing logistics). The
 * final Submit/Create Profile action is rendered by the parent's sticky
 * bottom footer, not here, so it stays visible at the bottom of the screen
 * while this summary scrolls.
 */
export function Step3Review({
  fromAddress,
  toAddress,
  pickupPropertyType,
  destinationPropertyType,
  moveDate,
  timeWindow,
  notes,
  specialtyItems,
  roomsToMoveLabel,
  submitError,
  needsProfile,
  needsAuth,
}: Step3ReviewProps) {
  const colors = useColors();
  const pickupLabel = pickupPropertyType ? ` (${formatPropertyTypeLabel(pickupPropertyType)})` : '';
  const dropoffLabel = destinationPropertyType
    ? ` (${formatPropertyTypeLabel(destinationPropertyType)})`
    : '';
  const specialtyItemsSummary = specialtyItems
    .map((item) => `${item.itemName} x${item.quantity}`)
    .join(', ');

  return (
    <View>
      <View style={[styles.card, { borderColor: colors.border }]}>
        <Text variant="body">
          📍 Pickup: {fromAddress?.formattedAddress ?? '—'}
          {pickupLabel}
        </Text>
        <Text variant="body">
          📍 Dropoff: {toAddress?.formattedAddress ?? '—'}
          {dropoffLabel}
        </Text>
        <Text variant="body">
          📅 Date: {formatDisplayDate(moveDate, '—')}
          {timeWindow ? ` (${timeWindow} Slot)` : ''}
        </Text>
        {roomsToMoveLabel ? <Text variant="body">🏠 Moving: {roomsToMoveLabel}</Text> : null}
        {notes.trim() ? <Text variant="body">📝 Notes: {notes.trim()}</Text> : null}
        {specialtyItemsSummary ? (
          <Text variant="body">📦 Special Items: {specialtyItemsSummary}</Text>
        ) : null}
      </View>

      <View
        style={[
          styles.banner,
          { borderColor: colors.primary, backgroundColor: `${colors.primary}1A` },
        ]}
      >
        <Text variant="body" style={[styles.bannerTitle, { color: colors.primary }]}>
          ℹ️ Hourly Bidding Model
        </Text>
        <Text variant="caption" style={{ color: colors.text, opacity: 0.8 }}>
          Movers will inspect your pickup/delivery access details and submit
          hourly bids — you pick the best offer once bids come in, rather
          than paying a fixed flat quote upfront.
        </Text>
      </View>

      {needsAuth ? (
        <View
          style={[
            styles.banner,
            { borderColor: '#FF9500', backgroundColor: '#FF95001A' },
          ]}
        >
          <Text variant="body" style={[styles.bannerTitle, { color: '#FF9500' }]}>
            ⚠️ Create an account first
          </Text>
          <Text variant="caption" style={{ color: colors.text, opacity: 0.8 }}>
            You'll need an account so movers can reach you about quotes.
            Create one, then come back here to submit.
          </Text>
        </View>
      ) : needsProfile ? (
        <View
          style={[
            styles.banner,
            { borderColor: '#FF9500', backgroundColor: '#FF95001A' },
          ]}
        >
          <Text variant="body" style={[styles.bannerTitle, { color: '#FF9500' }]}>
            ⚠️ Complete your profile first
          </Text>
          <Text variant="caption" style={{ color: colors.text, opacity: 0.8 }}>
            Movers need your name and phone number to reach you about quotes.
            Create your profile, then come back here to submit.
          </Text>
        </View>
      ) : null}

      {submitError ? (
        <Text variant="caption" style={{ color: '#FF3B30' }}>
          {submitError}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 12,
    padding: spacing.md,
    gap: spacing.xs,
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  banner: {
    borderWidth: 1,
    borderRadius: 12,
    padding: spacing.md,
    gap: spacing.xs,
    marginBottom: spacing.lg,
  },
  bannerTitle: {
    fontWeight: '700',
  },
});

