/**
 * Shared formatting helper for a mover's bid/quote. Deliberately typed
 * structurally (not against `store/slices/bidSlice`'s `Bid`) since
 * `components/bidding/ActiveRequestBiddingFeed.tsx` keeps its own
 * near-identical local `Bid` interface for its props — this avoids an
 * import-cycle/duplicate-type headache while still letting both that
 * component and the Home/Bookings mover-summary cards share one
 * implementation instead of drifting apart.
 */
export interface FormattableBid {
  pricingType: 'FIXED' | 'HOURLY' | string;
  price: number;
  minHours: number;
}

/** `"$450"` for a flat/FIXED bid, `"$85/hr \u2022 3hr min"` for an HOURLY one. */
export function formatBidPrice(bid: FormattableBid): string {
  if (bid.pricingType === 'HOURLY') {
    return bid.minHours > 0
      ? `$${bid.price}/hr \u2022 ${bid.minHours}hr min`
      : `$${bid.price}/hr`;
  }
  return `$${bid.price}`;
}

/** A single extra-charge line item, typed structurally for the same
 * reason as `FormattableBid` above. */
export interface FormattableLineItem {
  quantity: number;
  unitPriceCents: number;
  isConditional: boolean;
}

export interface TotalableBid extends FormattableBid {
  lineItems?: FormattableLineItem[];
}

/** `1250` cents -> `"$12.50"`. */
export function formatCents(cents: number): string {
  return `$${(cents / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/** The base (pre-line-item) portion of a bid's total, in cents — the flat
 * price for `FIXED` bids, or `price * minHours` for `HOURLY` ones (the
 * guaranteed minimum before any hours worked beyond `minHours`). Working in
 * cents here (converted back from `price`, which is always a whole-cent
 * dollar amount from `normalizeBid`) avoids floating-point drift. */
export function computeBidBaseCents(bid: TotalableBid): number {
  const baseCents = Math.round(bid.price * 100);
  return bid.pricingType === 'HOURLY' ? baseCents * Math.max(bid.minHours, 1) : baseCents;
}

/** Sum of every line item's `unitPriceCents * quantity`, in cents. Includes
 * conditional ("may apply") line items too — callers that want to show a
 * "may apply" disclaimer should flag `isConditional` items separately in
 * the UI rather than excluding them from this total. */
export function computeBidLineItemsCents(bid: TotalableBid): number {
  return (bid.lineItems ?? []).reduce(
    (sum, item) => sum + Math.round(item.unitPriceCents * item.quantity),
    0
  );
}

/** Full computed total in cents: base price (or `price * minHours` for
 * HOURLY bids) + every line item's `unitPriceCents * quantity`. */
export function computeBidTotalCents(bid: TotalableBid): number {
  return computeBidBaseCents(bid) + computeBidLineItemsCents(bid);
}

/** Formatted dollar string for `computeBidTotalCents`, e.g. `"$577.50"`. */
export function formatBidTotal(bid: TotalableBid): string {
  return formatCents(computeBidTotalCents(bid));
}
