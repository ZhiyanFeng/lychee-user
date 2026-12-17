import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useTheme } from '../../hooks';
import { SPACING, FONT_SIZES } from '../../constants';
import { formatBidTotal } from '../../utils/bid';
import { BidStatusBadge, BidBreakdown } from '../bids';
import { StarRating } from '../reviews';
import { BidTruck, BidLineItem } from '../../store/slices/bidSlice';
import { useAppDispatch, useAppSelector } from '../../store';
import { fetchRatingSummary, selectRatingSummaryForMover } from '../../store/slices/reviewSlice';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/**
 * A single mover's quote on the active moving request — mirrors a bid
 * returned by `GET /bids/rfq/{rfqId}` (see `store/slices/bidSlice`).
 */
export interface Bid {
  id: string;
  moverId: string;
  moverName: string;
  rfqId: string;
  /** Backend-defined, open string (e.g. "PENDING"/"ACCEPTED"/"REJECTED"/
   * "WITHDRAWN") — new values can appear without a client update. */
  status: string;
  /** "FIXED" = flat job price; "HOURLY" = rate per hour (see `minHours`). */
  pricingType: 'FIXED' | 'HOURLY';
  price: number;
  /** Only meaningful when `pricingType === 'HOURLY'`. */
  minHours: number;
  crewSize: number;
  details: string;
  trucks: BidTruck[];
  lineItems: BidLineItem[];
  createdAt: string | null;
}

/** The request being bid on — drives the "Request Blueprint" summary card. */
export interface RequestBlueprint {
  fromAddress: string;
  toAddress: string;
  moveDate: string;
  /** e.g. "1x Piano" — a single headline specialty-item badge. Optional
   * since not every request has heavy/special items called out. */
  specialtyItemLabel?: string;
}

interface ActiveRequestBiddingFeedProps {
  /** The RFQ movers are bidding on — sourced from `openRequestSlice` (no
   * local default; omit only while that data hasn't resolved yet). */
  request?: RequestBlueprint;
  /** Bids to render — sourced from `bidSlice`'s `fetchBidsForRfq`. */
  bids: Bid[];
  /** True while the initial/refresh fetch of `bids` is in flight. */
  loading?: boolean;
  /** Set if the bids fetch failed — shown in place of the feed. */
  error?: string | null;
  onAcceptBid?: (bid: Bid) => void;
  onDeclineBid?: (bid: Bid) => void;
  /** Navigates to the full (non-truncated) bid detail screen — omit to
   * hide the "View full detail" link on each card. */
  onViewBidDetail?: (bid: Bid) => void;
  /** Navigates to the mover's full reviews list — omit to hide the
   * tappable rating row on each card. */
  onViewMoverReviews?: (bid: Bid) => void;
}


// ---------------------------------------------------------------------------
// Bid card
// ---------------------------------------------------------------------------

interface BidCardProps {
  bid: Bid;
  onAccept: () => void;
  onDecline: () => void;
  onViewDetail?: () => void;
  onViewMoverReviews?: () => void;
}

function BidCard({ bid, onAccept, onDecline, onViewDetail, onViewMoverReviews }: BidCardProps) {
  const { colors } = useTheme();
  const dispatch = useAppDispatch();
  const ratingSummary = useAppSelector(selectRatingSummaryForMover(bid.moverId));
  const isDecided = bid.status !== 'PENDING';
  const [expanded, setExpanded] = useState(false);
  const hasBreakdown = bid.crewSize > 0 || bid.trucks.length > 0 || bid.lineItems.length > 0;

  // Fetch once per mover — cheap no-op on re-render since `ratingSummary`
  // is already cached in `reviewSlice.summaryByMover` after the first fetch.
  useEffect(() => {
    if (!ratingSummary) {
      dispatch(fetchRatingSummary(bid.moverId));
    }
  }, [dispatch, bid.moverId, ratingSummary]);

  return (
    <View style={[styles.bidCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
      <View style={styles.bidCardHeader}>
        <View style={styles.bidCardMoverInfo}>
          <Text style={[styles.moverName, { color: colors.text }]}>{bid.moverName}</Text>
          <TouchableOpacity
            onPress={onViewMoverReviews}
            disabled={!onViewMoverReviews}
            activeOpacity={0.6}
            style={styles.ratingRow}
          >
            {ratingSummary && ratingSummary.reviewCount > 0 && ratingSummary.averageRating !== null ? (
              <>
                <StarRating rating={ratingSummary.averageRating} size={13} readOnly />
                <Text style={[styles.ratingText, { color: colors.text }]}>
                  {ratingSummary.averageRating.toFixed(1)} ({ratingSummary.reviewCount})
                </Text>
              </>
            ) : (
              <Text style={[styles.ratingText, { color: colors.text, opacity: 0.6 }]}>No reviews yet</Text>
            )}
          </TouchableOpacity>
          <Text style={[styles.moverMeta, { color: colors.text }]}>
            {bid.pricingType === 'HOURLY' ? 'Hourly rate' : 'Flat rate'}
          </Text>
        </View>
        <View style={styles.bidCardPriceColumn}>
          <Text style={[styles.price, { color: colors.primary }]}>{formatBidTotal(bid)}</Text>
          <BidStatusBadge status={bid.status} />
        </View>
      </View>

      {bid.details ? <Text style={[styles.notes, { color: colors.text }]}>{bid.details}</Text> : null}

      {hasBreakdown ? (
        <>
          <TouchableOpacity
            style={styles.expandToggle}
            onPress={() => setExpanded((prev) => !prev)}
            activeOpacity={0.6}
          >
            <Text style={[styles.expandToggleText, { color: colors.primary }]}>
              {expanded ? 'Hide breakdown' : 'View breakdown'}
            </Text>
          </TouchableOpacity>
          {expanded ? (
            <BidBreakdown crewSize={bid.crewSize} trucks={bid.trucks} lineItems={bid.lineItems} />
          ) : null}
        </>
      ) : null}

      {onViewDetail ? (
        <TouchableOpacity onPress={onViewDetail} activeOpacity={0.6}>
          <Text style={[styles.viewDetailLink, { color: colors.primary }]}>View full detail →</Text>
        </TouchableOpacity>
      ) : null}

      {!isDecided && (
        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={[styles.actionButton, styles.declineButton, { borderColor: colors.border }]}
            onPress={onDecline}
            activeOpacity={0.7}
          >
            <Text style={[styles.declineButtonText, { color: colors.text }]}>Decline</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionButton, styles.acceptButton, { backgroundColor: colors.primary }]}
            onPress={onAccept}
            activeOpacity={0.8}
          >
            <Text style={styles.acceptButtonText}>Accept Bid</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Main screen component
// ---------------------------------------------------------------------------

/**
 * "Active Request & Bidding Feed" screen: a live-status banner, a read-only
 * summary of the request movers are bidding on ("Request Blueprint"), and a
 * scrollable feed of incoming quotes the customer can Accept or Decline.
 *
 * Bids are mirrored into local `useState` (seeded from the `bids` prop) so
 * declining a bid filters it out of the feed immediately without waiting on
 * a round-trip; the local copy is re-synced whenever the `bids` prop changes
 * (e.g. the caller's redux-backed fetch resolves/refreshes) via the effect
 * below. `request`/`bids` must come from the caller (Redux-backed — see
 * `app/(app)/bookings.tsx`) — this component holds no data of its own.
 */
export function ActiveRequestBiddingFeed({
  request,
  bids: bidsProp,
  loading = false,
  error = null,
  onAcceptBid,
  onDeclineBid,
  onViewBidDetail,
  onViewMoverReviews,
}: ActiveRequestBiddingFeedProps) {
  const { colors } = useTheme();
  const [bids, setBids] = useState<Bid[]>(bidsProp);

  // Re-sync local state whenever the caller hands us a fresh `bids` array
  // (initial fetch resolving, pull-to-refresh, etc.) — without this, the
  // feed would be stuck showing whatever was present on first mount.
  useEffect(() => {
    setBids(bidsProp);
  }, [bidsProp]);

  const handleDecline = (bid: Bid) => {
    setBids((prev) => prev.filter((b) => b.id !== bid.id));
    onDeclineBid?.(bid);
  };

  const handleAccept = (bid: Bid) => {
    onAcceptBid?.(bid);
  };

  if (loading && bids.length === 0) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <ActivityIndicator color={colors.primary} />
        <Text style={[styles.emptyText, { color: colors.text, marginTop: SPACING.sm }]}>
          Loading bids…
        </Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <Text style={[styles.emptyText, { color: colors.error }]}>{error}</Text>
      </View>
    );
  }

  if (!request) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <Text style={[styles.emptyText, { color: colors.text }]}>
          No active request found.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {/* 1. Live Status Banner */}
      <View style={[styles.liveBanner, { backgroundColor: `${colors.primary}1A` }]}>
        <View style={[styles.liveDot, { backgroundColor: colors.primary }]} />
        <Text style={[styles.liveBannerText, { color: colors.primary }]}>
          Live Auction: {bids.length} Offers Available
        </Text>
      </View>

      {/* 2. Request Blueprint Card */}
      <View style={[styles.blueprintCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <Text style={[styles.routeText, { color: colors.text }]}>📍 From: {request.fromAddress}</Text>
        <Text style={[styles.routeText, { color: colors.text }]}>🏁 To: {request.toAddress}</Text>

        <View style={styles.badgeRow}>
          <View style={[styles.badge, styles.badgeNeutral, { backgroundColor: colors.border + '40' }]}>
            <Text style={[styles.badgeText, { color: colors.text }]}>📅 {request.moveDate}</Text>
          </View>
          {request.specialtyItemLabel ? (
            <View style={[styles.badge, styles.badgeWarning]}>
              <Text style={[styles.badgeText, styles.badgeWarningText]}>
                🎹 {request.specialtyItemLabel}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* 3. Live Bidding Feed Section */}
      <Text style={[styles.sectionTitle, { color: colors.text }]}>Received Quotes</Text>

      {bids.length === 0 ? (
        <Text style={[styles.emptyText, { color: colors.text }]}>
          No offers remaining — check back soon for more quotes.
        </Text>
      ) : (
        bids.map((bid) => (
          <BidCard
            key={bid.id}
            bid={bid}
            onAccept={() => handleAccept(bid)}
            onDecline={() => handleDecline(bid)}
            onViewDetail={onViewBidDetail ? () => onViewBidDetail(bid) : undefined}
            onViewMoverReviews={onViewMoverReviews ? () => onViewMoverReviews(bid) : undefined}
          />
        ))
      )}
    </ScrollView>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: SPACING.md,
    paddingBottom: SPACING.xl,
  },

  // Live Status Banner
  liveBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    borderRadius: 10,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.md,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  liveBannerText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
  },

  // Request Blueprint Card
  blueprintCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: SPACING.md,
    gap: SPACING.xs,
    marginBottom: SPACING.lg,
  },
  routeText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '500',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginTop: SPACING.sm,
  },
  badge: {
    borderRadius: 16,
    paddingVertical: SPACING.xs,
    paddingHorizontal: SPACING.sm,
  },
  badgeNeutral: {
    // backgroundColor set inline from theme (colors.border + alpha)
  },
  badgeWarning: {
    backgroundColor: '#FF95001A',
    borderWidth: 1,
    borderColor: '#FF9500',
  },
  badgeText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
  },
  badgeWarningText: {
    color: '#FF9500',
  },

  // Section header
  sectionTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    marginBottom: SPACING.sm,
  },
  emptyText: {
    fontSize: FONT_SIZES.sm,
    opacity: 0.7,
  },

  // Bid Card
  bidCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    gap: SPACING.sm,
  },
  bidCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  bidCardMoverInfo: {
    flex: 1,
    paddingRight: SPACING.sm,
    gap: 2,
  },
  moverName: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
  },
  moverMeta: {
    fontSize: FONT_SIZES.xs,
    opacity: 0.7,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ratingText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
  },
  bidCardPriceColumn: {
    alignItems: 'flex-end',
    gap: 6,
  },
  price: {
    fontSize: FONT_SIZES.xl,
    fontWeight: '800',
  },
  notes: {
    fontSize: FONT_SIZES.sm,
    opacity: 0.85,
    lineHeight: 20,
  },
  expandToggle: {
    alignSelf: 'flex-start',
  },
  expandToggleText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
  },
  viewDetailLink: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
    alignSelf: 'flex-start',
  },

  // Actions
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  actionButton: {
    borderRadius: 8,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  declineButton: {
    borderWidth: 1,
    backgroundColor: 'transparent',
  },
  declineButtonText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    opacity: 0.6,
  },
  acceptButton: {
    // backgroundColor set inline from theme (colors.primary)
  },
  acceptButtonText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});

