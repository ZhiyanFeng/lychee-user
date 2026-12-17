import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Text } from '../ui';
import { OpenRequest } from '../../store/slices/openRequestSlice';
import { useAppSelector } from '../../store';
import { selectBidsForRfq } from '../../store/slices/bidSlice';

interface OpenRequestRowProps {
  rfq: OpenRequest;
  onPress: () => void;
}

/** Formats an ISO `YYYY-MM-DD` move date as a short label, e.g. "Dec 10". */
function formatShortDate(moveDate: string): string {
  const parsed = new Date(moveDate);
  if (Number.isNaN(parsed.getTime())) return moveDate;
  return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/**
 * A single open/bidding request card — consumer-marketplace style: a
 * summary title + status pill up top, a vertical route timeline (pickup
 * dot → connector → drop-off square), and a single compact CTA button.
 * Cards with at least one bid are visually promoted (blue border, "N BID"
 * pill, solid blue CTA) over zero-bid cards, which stay calm/secondary
 * (neutral border, "OPEN" pill, muted CTA).
 */
function OpenRequestRow({ rfq, onPress }: OpenRequestRowProps) {
  // Already-fetched bid counts only (no extra fetch triggered here) — the
  // Live Bidding Feed screen this row opens is what actually loads/refreshes
  // bids for a given RFQ; this just reflects whatever's already cached.
  const bidCount = useAppSelector(selectBidsForRfq(rfq.id)).length;
  const hasBids = bidCount > 0;
  const summaryTitle = `${rfq.serviceName || 'Moving Request'} • ${formatShortDate(rfq.moveDate)}`;

  return (
    <View style={[styles.card, hasBids ? styles.cardWithBids : styles.cardNoBids]}>
      {/* Header row */}
      <View style={styles.headerRow}>
        <Text style={styles.summaryTitle} numberOfLines={1}>
          {summaryTitle}
        </Text>
        <View style={[styles.badge, hasBids ? styles.bidBadge : styles.openBadge]}>
          <Text style={[styles.badgeText, hasBids ? styles.bidBadgeText : styles.openBadgeText]}>
            {hasBids ? `${bidCount} BID${bidCount > 1 ? 'S' : ''}` : 'OPEN'}
          </Text>
        </View>
      </View>

      {/* Route timeline */}
      <View style={styles.routeTimeline}>
        <View style={styles.routeColumn}>
          <View style={styles.pickupDot} />
          <View style={styles.connectorLine} />
          <View style={styles.dropoffSquare} />
        </View>
        <View style={styles.routeTextColumn}>
          <Text style={styles.routeText} numberOfLines={1}>
            {rfq.originAddress.formattedAddress}
          </Text>
          <View style={styles.routeTextSpacer} />
          <Text style={styles.routeText} numberOfLines={1}>
            {rfq.destinationAddress.formattedAddress}
          </Text>
        </View>
      </View>

      {/* Action CTA */}
      <TouchableOpacity
        style={[styles.ctaButton, hasBids ? styles.ctaButtonWithBids : styles.ctaButtonNoBids]}
        onPress={onPress}
        activeOpacity={0.7}
      >
        {hasBids ? null : <View style={styles.pulseDot} />}
        <Text style={[styles.ctaText, hasBids ? styles.ctaTextWithBids : styles.ctaTextNoBids]}>
          {hasBids ? `Review ${bidCount} Bid${bidCount > 1 ? 's' : ''} →` : 'Waiting for bids • View Feed →'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

interface OpenRequestsSectionProps {
  requests: OpenRequest[];
  onPressRequest: (rfq: OpenRequest) => void;
}

/**
 * Home feed's "Open Requests" section — shown whenever at least one
 * `BIDDING`/`OPEN` RFQ exists, below the Today's/Upcoming Move card (if
 * any). Lists every active request as a compact route-timeline card;
 * tapping one opens that RFQ's Live Bidding Feed.
 */
export function OpenRequestsSection({ requests, onPressRequest }: OpenRequestsSectionProps) {
  if (requests.length === 0) return null;

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Open Requests</Text>
      <View style={styles.list}>
        {requests.map((rfq) => (
          <OpenRequestRow key={rfq.id} rfq={rfq} onPress={() => onPressRequest(rfq)} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {},
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 10,
  },
  list: {
    gap: 12,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    gap: 12,
  },
  cardNoBids: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardWithBids: {
    borderWidth: 1.5,
    borderColor: '#2563EB',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  summaryTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  badge: {
    borderRadius: 16,
    paddingVertical: 3,
    paddingHorizontal: 8,
  },
  openBadge: {
    backgroundColor: '#DCFCE7',
  },
  bidBadge: {
    backgroundColor: '#DBEAFE',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  openBadgeText: {
    color: '#15803D',
  },
  bidBadgeText: {
    color: '#1D4ED8',
  },
  routeTimeline: {
    flexDirection: 'row',
    gap: 10,
  },
  routeColumn: {
    alignItems: 'center',
    paddingTop: 4,
  },
  pickupDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#2563EB',
  },
  connectorLine: {
    width: 1,
    flex: 1,
    minHeight: 14,
    backgroundColor: '#CBD5E1',
    marginVertical: 3,
  },
  dropoffSquare: {
    width: 8,
    height: 8,
    backgroundColor: '#0F172A',
  },
  routeTextColumn: {
    flex: 1,
    justifyContent: 'space-between',
  },
  routeTextSpacer: {
    height: 14,
  },
  routeText: {
    fontSize: 13,
    color: '#475569',
  },
  ctaButton: {
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  ctaButtonNoBids: {
    height: 38,
    backgroundColor: '#F1F5F9',
  },
  ctaButtonWithBids: {
    height: 40,
    backgroundColor: '#2563EB',
  },
  pulseDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#22C55E',
  },
  ctaText: {
    fontSize: 13,
    fontWeight: '700',
  },
  ctaTextNoBids: {
    color: '#475569',
  },
  ctaTextWithBids: {
    color: '#FFFFFF',
  },
});
