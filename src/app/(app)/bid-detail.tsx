import React, { useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { BidStatusBadge } from '../../components/bids';
import { StarRating, RatingSummaryBar, ReviewCard } from '../../components/reviews';
import { useAppDispatch, useAppSelector } from '../../store';
import {
  fetchBidById,
  selectBidById,
  selectBidDetailLoading,
  selectBidDetailError,
  markBidAcceptedLocally,
  removeBidLocally,
} from '../../store/slices/bidSlice';
import {
  fetchRatingSummary,
  fetchMoverReviews,
  selectRatingSummaryForMover,
  selectMoverReviews,
} from '../../store/slices/reviewSlice';
import { fetchMoverProfile, selectMoverProfile } from '../../store/slices/moverSlice';
import { formatBidTotal, formatBidPrice } from '../../utils/bid';
import { useTheme } from '../../hooks';

/** Up to 2 uppercase initials from a mover/company name, e.g. "Toronto
 * Movers Inc." -> "TM" — used by the avatar circle on Card 1. */
function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return words
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');
}

/**
 * Full, non-truncated detail view of a single bid — reached via "View full
 * detail" on the compare-bids feed (`open-request-feed.tsx`). Fetches
 * `GET /bids/{id}` directly rather than relying on whatever's already
 * cached from the RFQ-scoped list fetch, so this screen is correct even if
 * reached from a deep link or push notification.
 */
export default function BidDetailScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { bidId, rfqId } = useLocalSearchParams<{ bidId?: string; rfqId?: string }>();
  const dispatch = useAppDispatch();
  const router = useRouter();

  const bid = useAppSelector(selectBidById(bidId));
  const loading = useAppSelector(selectBidDetailLoading);
  const error = useAppSelector(selectBidDetailError);
  const ratingSummary = useAppSelector(selectRatingSummaryForMover(bid?.moverId));
  const reviews = useAppSelector(selectMoverReviews(bid?.moverId));
  const moverProfile = useAppSelector(selectMoverProfile(bid?.moverId));

  useEffect(() => {
    if (bidId) {
      dispatch(fetchBidById(bidId));
    }
  }, [dispatch, bidId]);

  // Rating summary + a couple of reviews as a teaser — only once the bid
  // (and therefore its `moverId`) has resolved.
  useEffect(() => {
    if (bid?.moverId) {
      dispatch(fetchRatingSummary(bid.moverId));
      dispatch(fetchMoverReviews({ moverId: bid.moverId, page: 0 }));
      dispatch(fetchMoverProfile(bid.moverId));
    }
  }, [dispatch, bid?.moverId]);

  // Same optimistic accept/decline actions `open-request-feed.tsx` dispatches
  // from its own bid cards — reused here so this screen's Accept/Decline
  // buttons behave identically rather than duplicating that logic.
  const handleAccept = () => {
    if (!bid || !rfqId) return;
    dispatch(markBidAcceptedLocally({ rfqId, bidId: bid.id }));
  };

  const handleDecline = () => {
    if (!bid || !rfqId) return;
    dispatch(removeBidLocally({ rfqId, bidId: bid.id }));
    // The bid this screen shows no longer exists in the feed once
    // declined — head back there rather than leaving the customer on a
    // now-dangling detail view.
    router.navigate({ pathname: '/(app)/open-request-feed', params: { rfqId } });
  };

  if (loading && !bid) {
    return (
      <View className="flex-1 items-center justify-center bg-slate-50">
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (error && !bid) {
    return (
      <View className="flex-1 items-center justify-center bg-slate-50 p-4">
        <Text style={{ color: colors.error }}>{error}</Text>
      </View>
    );
  }

  if (!bid) {
    return (
      <View className="flex-1 items-center justify-center bg-slate-50 p-4">
        <Text className="text-slate-700">This bid could no longer be found.</Text>
      </View>
    );
  }

  const hasReviews = Boolean(ratingSummary && ratingSummary.reviewCount > 0 && ratingSummary.averageRating !== null);
  const teaserReviews = reviews.filter((review) => !!review.comment?.trim()).slice(0, 2);
  const bio = moverProfile?.description?.trim();

  return (
    <View className="flex-1 bg-slate-50">
      <ScrollView contentContainerStyle={{ gap: 14, paddingHorizontal: 16, paddingVertical: 16, paddingBottom: 32 }}>
        {/* Card 1: Mover + Quote */}
        <View className="rounded-2xl bg-white p-4">
          <View className="flex-row items-start justify-between gap-2">
            <View className="flex-row items-center gap-3 flex-1">
              <View className="h-11 w-11 items-center justify-center rounded-full bg-blue-100">
                <Text className="text-sm font-bold text-blue-700">{getInitials(bid.moverName)}</Text>
              </View>
              <View className="flex-1">
                <Text className="text-base font-bold text-slate-900" numberOfLines={1}>
                  {bid.moverName}
                </Text>
                {hasReviews ? (
                  <Text className="mt-0.5 text-xs text-slate-600">
                    ★ {ratingSummary!.averageRating!.toFixed(1)} ({ratingSummary!.reviewCount})
                  </Text>
                ) : (
                  <Text className="mt-0.5 text-xs text-slate-400">New mover · No reviews yet</Text>
                )}
              </View>
            </View>
            <BidStatusBadge status={bid.status} />
          </View>

          <View className="my-3 h-px bg-slate-200" />

          <Text className="text-2xl font-extrabold text-blue-600">{formatBidTotal(bid)}</Text>
          <Text className="mt-0.5 text-sm text-slate-500">
            {bid.pricingType === 'HOURLY'
              ? `${formatBidPrice(bid)} • ${bid.minHours}hr minimum`
              : `${formatBidPrice(bid)} flat rate`}
          </Text>
        </View>

        {/* Card 2: Breakdown */}
        <View className="rounded-2xl bg-white p-4">
          <Text className="text-xs font-bold tracking-wide text-slate-500">BREAKDOWN</Text>
          <View className="mt-2 flex-row items-center justify-between">
            <Text className="text-sm text-slate-500">Crew size</Text>
            <Text className="text-sm font-semibold text-slate-900">
              {bid.crewSize === 1 ? '1 mover' : bid.crewSize > 0 ? `${bid.crewSize} movers` : 'Not specified'}
            </Text>
          </View>

          {bid.trucks.length > 0 ? (
            <>
              <View className="my-3 h-px bg-slate-200" />
              <Text className="text-xs font-bold tracking-wide text-slate-500">TRUCKS OFFERED</Text>
              {bid.trucks.map((truck, index) => (
                <View
                  key={`${truck.truckTypeCode}-${index}`}
                  className="mt-2 flex-row items-center justify-between"
                >
                  <Text className="text-sm text-slate-700">
                    {truck.truckTypeDisplayName || truck.truckTypeCode}
                  </Text>
                  <View className="rounded-full bg-slate-100 px-2 py-0.5">
                    <Text className="text-xs font-semibold text-slate-700">×{truck.quantity}</Text>
                  </View>
                </View>
              ))}
            </>
          ) : null}
        </View>

        {/* Card 3: About the Mover — only when there's an actual bio */}
        {bio ? (
          <View className="rounded-2xl bg-white p-4">
            <Text className="text-xs font-bold tracking-wide text-slate-500">ABOUT THE MOVER</Text>
            <Text className="mt-2 text-sm leading-5 text-slate-700 not-italic">{bio}</Text>
          </View>
        ) : null}

        {/* Card 4: Ratings & Reviews */}
        <View className="rounded-2xl bg-white p-4">
          <View className="flex-row items-center justify-between">
            <Text className="text-xs font-bold tracking-wide text-slate-500">RATINGS & REVIEWS</Text>
            {hasReviews ? (
              <TouchableOpacity
                onPress={() =>
                  router.push({
                    pathname: '/(app)/mover-reviews',
                    params: {
                      moverId: bid.moverId,
                      returnTo: '/(app)/bid-detail',
                      returnParams: JSON.stringify({ bidId: bid.id, rfqId }),
                    },
                  })
                }
              >
                <Text className="text-xs font-bold text-blue-600">See all reviews →</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <View className="mt-2">
            {hasReviews ? (
              <>
                <RatingSummaryBar summary={ratingSummary} />
                {teaserReviews.map((review) => (
                  <ReviewCard key={review.id} review={review} />
                ))}
              </>
            ) : (
              <Text className="text-sm text-slate-400">No reviews yet for this mover.</Text>
            )}
          </View>
        </View>
      </ScrollView>

      {/* Sticky action bar — only while the bid is still awaiting a decision */}
      {bid.status === 'PENDING' ? (
        <View
          className="flex-row gap-3 border-t border-slate-200 bg-white px-4 pt-3"
          style={{ paddingBottom: insets.bottom + 12 }}
        >
          <TouchableOpacity
            className="flex-1 items-center justify-center rounded-xl border border-slate-300 py-3"
            onPress={handleDecline}
            activeOpacity={0.7}
          >
            <Text className="font-semibold text-slate-700">Decline</Text>
          </TouchableOpacity>
          <TouchableOpacity
            className="flex-1 items-center justify-center rounded-xl bg-blue-600 py-3"
            onPress={handleAccept}
            activeOpacity={0.8}
          >
            <Text className="font-semibold text-white">Accept Bid</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}
