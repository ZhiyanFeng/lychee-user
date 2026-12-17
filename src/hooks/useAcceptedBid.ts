import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../store';
import { fetchBidsForRfq, selectAcceptedBidForRfq, selectBidsForRfq } from '../store/slices/bidSlice';

/**
 * Fetches (if not already cached) and returns the accepted mover's bid for
 * a `CONFIRMED` RFQ — the only place mover company name / accepted
 * price-rate actually comes from today, since neither `openRequestSlice`
 * nor the backend expose a separate "Move" entity yet. Shared by the Home
 * feed's Moving Day/Upcoming Move cards and the Bookings tab's Upcoming
 * segment so they don't each re-implement the same fetch-on-demand logic.
 *
 * Returns `undefined` while loading or if no bid has been accepted yet —
 * callers should render a "Mover details pending" fallback in that case
 * rather than blocking the rest of the card.
 */
export function useAcceptedBid(rfqId: string | undefined) {
  const dispatch = useAppDispatch();
  const bids = useAppSelector(selectBidsForRfq(rfqId));
  const acceptedBid = useAppSelector(selectAcceptedBidForRfq(rfqId));

  useEffect(() => {
    if (rfqId && bids.length === 0) {
      dispatch(fetchBidsForRfq(rfqId));
    }
  }, [dispatch, rfqId, bids.length]);

  return acceptedBid;
}
