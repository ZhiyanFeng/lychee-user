import React, { useEffect, useMemo } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActiveRequestBiddingFeed, Bid } from '../../components/bidding';
import { useAppDispatch, useAppSelector } from '../../store';
import {
  fetchBidsForRfq,
  selectBidsForRfq,
  selectBidsLoading,
  selectBidsError,
  markBidAcceptedLocally,
  removeBidLocally,
} from '../../store/slices/bidSlice';
import { selectOpenRequests } from '../../store/slices/openRequestSlice';

/**
 * Open Requests' "Active Request & Bidding Feed" screen — reached from the
 * Home tab's "Open Requests" section (tapping any `OPEN`/`BIDDING` RFQ
 * row). Reads `rfqId` from the URL, loads that RFQ's bids from
 * `GET /rfq/{rfqId}`, and derives the "Request Blueprint" summary from the
 * matching entry already cached in `openRequestSlice` (populated by
 * `OpenRequestSync` in app/_layout.tsx) — no extra network call needed for
 * the addresses/date shown at the top of the feed. This replaces the old
 * standalone `/moving-request/bids` route (deleted — it only ever showed
 * the single "active" request, not an arbitrary rfqId).
 */
export default function OpenRequestFeedScreen() {
  const { rfqId } = useLocalSearchParams<{ rfqId?: string }>();
  const dispatch = useAppDispatch();
  const router = useRouter();

  const bids = useAppSelector(selectBidsForRfq(rfqId));
  const loading = useAppSelector(selectBidsLoading);
  const error = useAppSelector(selectBidsError);
  const openRequests = useAppSelector(selectOpenRequests);

  useEffect(() => {
    if (rfqId) {
      dispatch(fetchBidsForRfq(rfqId));
    }
  }, [dispatch, rfqId]);

  const request = useMemo(() => {
    const match = openRequests.find((r) => r.id === rfqId);
    if (!match) return undefined;
    return {
      fromAddress: match.originAddress.formattedAddress,
      toAddress: match.destinationAddress.formattedAddress,
      moveDate: match.moveDate,
      specialtyItemLabel: match.specialtyItems[0]
        ? `${match.specialtyItems[0].quantity}x ${match.specialtyItems[0].itemName}`
        : undefined,
    };
  }, [openRequests, rfqId]);

  const handleAcceptBid = (bid: Bid) => {
    if (!rfqId) return;
    // Optimistic local update — swap for a real "accept" network call once
    // that endpoint exists on the backend.
    dispatch(markBidAcceptedLocally({ rfqId, bidId: bid.id }));
  };

  const handleDeclineBid = (bid: Bid) => {
    if (!rfqId) return;
    // Optimistic local update — swap for a real "decline" network call once
    // that endpoint exists on the backend.
    dispatch(removeBidLocally({ rfqId, bidId: bid.id }));
  };

  const handleViewBidDetail = (bid: Bid) => {
    // Pass this screen's own `rfqId` (from the URL) rather than `bid.rfqId`
    // — it's guaranteed to be the id this feed is actually showing, so Bid
    // Detail's back button can navigate straight back here without
    // depending on Tab navigator back-stack semantics (which resolve to the
    // default/Home tab, not this screen) or on the bid payload reliably
    // echoing its own rfqId.
    router.push({
      pathname: '/(app)/bid-detail',
      params: { bidId: bid.id, rfqId },
    });
  };

  const handleViewMoverReviews = (bid: Bid) => {
    router.push({
      pathname: '/(app)/mover-reviews',
      params: {
        moverId: bid.moverId,
        returnTo: '/(app)/open-request-feed',
        returnParams: JSON.stringify({ rfqId }),
      },
    });
  };

  return (
    <ActiveRequestBiddingFeed
      request={request}
      bids={bids}
      loading={loading}
      error={error}
      onAcceptBid={handleAcceptBid}
      onDeclineBid={handleDeclineBid}
      onViewBidDetail={handleViewBidDetail}
      onViewMoverReviews={handleViewMoverReviews}
    />
  );
}
