import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { apiService } from '../../services';
import { API_ENDPOINTS } from '../../constants';

/** How a mover priced their quote — flat job price vs. hourly rate. */
export type BidPricingType = 'FIXED' | 'HOURLY';

/** A bid's lifecycle status as returned by the backend. Treat unknown
 * values gracefully (e.g. default badge styling) — this is a plain string
 * on the backend, not a fixed enum, so new statuses can appear later. */
export type BidStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN' | string;

/** One truck type/quantity a mover is offering as part of a bid. */
export interface BidTruck {
  truckTypeCode: string;
  truckTypeDisplayName: string;
  quantity: number;
}

/** A line-item category — backend-defined, open string (new categories can
 * be added without a client update), hence the `| string` fallback. */
export type BidLineItemCategory =
  | 'STAIRS'
  | 'HEAVY_ITEM'
  | 'PACKING_SUPPLIES'
  | string;

/** How a line item's `unitPriceCents` is multiplied by `quantity`. */
export type BidLineItemUnitType =
  | 'FLAT'
  | 'HOURLY'
  | 'PER_FLIGHT'
  | 'PER_ITEM'
  | 'PER_KM'
  | string;

/**
 * A single extra charge on a bid (stairs surcharge, heavy-item handling,
 * packing supplies, etc). `isConditional: true` means the charge only
 * applies if that condition actually arises on move day (e.g. stairs are
 * discovered on-site) — surface these as "may apply" rather than folding
 * them into a guaranteed total.
 */
export interface BidLineItem {
  id: string;
  category: BidLineItemCategory;
  label: string;
  unitType: BidLineItemUnitType;
  /** Decimal — e.g. `1.5` (supports partial units like 1.5 hours). */
  quantity: number;
  unitPriceCents: number;
  isConditional: boolean;
}

/**
 * Mirrors a single element of GET /bids/rfq/{rfqId}'s `data` array (same
 * shape as GET /bids/mover/{moverId} and GET /bids/{id}) — a mover's quote
 * against a specific RFQ.
 *
 * Example payload (see `BidResponse.java` in the `moving-api` backend —
 * every money field is sent as **cents**, not dollars):
 * {
 *   "id": "a1b2c3d4-...",
 *   "moverId": "e5f6a7b8-...",
 *   "moverName": "Toronto Movers Inc.",
 *   "rfqId": "c9d0e1f2-...",
 *   "status": "PENDING",
 *   "pricingType": "HOURLY",
 *   "basePriceCents": 15000,
 *   "minHours": 3,
 *   "crewSize": 2,
 *   "details": "Includes 1 truck, 2 movers, basic insurance",
 *   "trucks": [{ "truckTypeCode": "CARGO_VAN", "truckTypeDisplayName": "Cargo / Sprinter Van", "quantity": 1 }],
 *   "lineItems": [{
 *     "id": "uuid", "category": "STAIRS", "label": "Stairs surcharge (2 flights)",
 *     "unitType": "PER_FLIGHT", "quantity": 2, "unitPriceCents": 2500, "isConditional": false
 *   }],
 *   "createdAt": "2026-12-11T13:00:00"
 * }
 */
export interface Bid {
  id: string;
  moverId: string;
  moverName: string;
  rfqId: string;
  status: BidStatus;
  pricingType: BidPricingType;
  /** Dollar amount — converted from the backend's `basePriceCents`. */
  price: number;
  minHours: number;
  crewSize: number;
  details: string;
  trucks: BidTruck[];
  lineItems: BidLineItem[];
  createdAt: string | null;
}

interface BidState {
  // Keyed by rfqId so bids for multiple requests (e.g. navigating between
  // past/active bidding feeds) don't stomp on each other in the same store.
  byRfqId: Record<string, Bid[]>;
  // A single bid's full detail, keyed by its own id — populated by the
  // read-only bid detail view (`GET /bids/{id}`). Kept separate from
  // `byRfqId` since a detail fetch can resolve before/without that bid's
  // parent list ever being loaded (e.g. a deep link straight to one bid).
  byId: Record<string, Bid>;
  loading: boolean;
  error: string | null;
  detailLoading: boolean;
  detailError: string | null;
}

const initialState: BidState = {
  byRfqId: {},
  byId: {},
  loading: false,
  error: null,
  detailLoading: false,
  detailError: null,
};

// Tolerate snake_case or camelCase field casing from the backend — same
// normalization approach used throughout the other slices.
type RawBid = Record<string, any>;

function extractBidsArray(response: unknown): RawBid[] {
  if (Array.isArray(response)) return response;
  if (response && typeof response === 'object') {
    const obj = response as Record<string, any>;
    if (Array.isArray(obj.data)) return obj.data;
    if (Array.isArray(obj.items)) return obj.items;
    if (Array.isArray(obj.content)) return obj.content; // Spring Data Page<T>
  }
  return [];
}

/** Unwraps the `{ success, message, data }` envelope for a single-object
 * (non-array) response, e.g. `GET /bids/{id}`. */
function extractBidObject(response: unknown): RawBid | null {
  if (response && typeof response === 'object') {
    const obj = response as Record<string, any>;
    if (obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)) return obj.data;
    if (obj.id) return obj; // already-unwrapped object
  }
  return null;
}

function normalizeTruck(raw: RawBid): BidTruck {
  return {
    truckTypeCode: raw.truckTypeCode ?? raw.truck_type_code ?? '',
    truckTypeDisplayName: raw.truckTypeDisplayName ?? raw.truck_type_display_name ?? '',
    quantity: Number(raw.quantity ?? 0),
  };
}

function normalizeLineItem(raw: RawBid): BidLineItem {
  return {
    id: String(raw.id ?? ''),
    category: raw.category ?? '',
    label: raw.label ?? '',
    unitType: raw.unitType ?? raw.unit_type ?? 'FLAT',
    quantity: Number(raw.quantity ?? 0),
    unitPriceCents: Number(raw.unitPriceCents ?? raw.unit_price_cents ?? 0),
    isConditional: Boolean(raw.isConditional ?? raw.is_conditional ?? false),
  };
}

function normalizeBid(raw: RawBid): Bid {
  // The backend sends price as integer **cents** under `basePriceCents`
  // (see `BidResponse.java`) — not a `price` dollar field. Convert to
  // dollars here so every UI consumer (`formatBidPrice`, etc.) can keep
  // treating `price` as a plain dollar amount. Still tolerates a raw
  // `price`/`basePrice` dollar field as a fallback in case an older/other
  // endpoint ever sends one directly.
  const cents = raw.basePriceCents ?? raw.base_price_cents;
  const price =
    cents !== undefined && cents !== null
      ? Number(cents) / 100
      : Number(raw.price ?? raw.basePrice ?? raw.base_price ?? 0);

  const rawTrucks = Array.isArray(raw.trucks) ? raw.trucks : [];
  const rawLineItems = Array.isArray(raw.lineItems ?? raw.line_items)
    ? raw.lineItems ?? raw.line_items
    : [];

  return {
    id: String(raw.id ?? ''),
    moverId: String(raw.moverId ?? raw.mover_id ?? ''),
    moverName: raw.moverName ?? raw.mover_name ?? '',
    rfqId: String(raw.rfqId ?? raw.rfq_id ?? ''),
    status: raw.status ?? 'PENDING',
    pricingType: (raw.pricingType ?? raw.pricing_type ?? 'FIXED') as BidPricingType,
    price,
    minHours: Number(raw.minHours ?? raw.min_hours ?? 0),
    crewSize: Number(raw.crewSize ?? raw.crew_size ?? 0),
    details: raw.details ?? '',
    trucks: rawTrucks.map(normalizeTruck),
    lineItems: rawLineItems.map(normalizeLineItem),
    createdAt: raw.createdAt ?? raw.created_at ?? null,
  };
}

/**
 * Fetches every mover's bid against a given RFQ from `GET /bids/rfq/{rfqId}`
 * — powers the "Active Request & Bidding Feed" / compare-bids screen
 * (`components/bidding/ActiveRequestBiddingFeed`).
 */
export const fetchBidsForRfq = createAsyncThunk(
  'bid/fetchForRfq',
  async (rfqId: string) => {
    const response = await apiService.get<unknown>(API_ENDPOINTS.BIDS_FOR_RFQ(rfqId));
    const bids = extractBidsArray(response).map(normalizeBid);
    return { rfqId, bids };
  }
);

/**
 * Fetches a single bid's full detail from `GET /bids/{id}` — powers the
 * read-only bid detail screen (full, non-truncated breakdown).
 */
export const fetchBidById = createAsyncThunk(
  'bid/fetchById',
  async (bidId: string) => {
    const response = await apiService.get<unknown>(API_ENDPOINTS.BID_BY_ID(bidId));
    const raw = extractBidObject(response);
    if (!raw) throw new Error('Bid not found');
    return normalizeBid(raw);
  }
);

const bidSlice = createSlice({
  name: 'bid',
  initialState,
  reducers: {
    // Optimistic local removal when the customer declines a bid — avoids
    // waiting on a round-trip before the card disappears from the feed.
    // Pair with a real "decline" network call in the caller once that
    // endpoint exists.
    removeBidLocally: (state, action: PayloadAction<{ rfqId: string; bidId: string }>) => {
      const { rfqId, bidId } = action.payload;
      const existing = state.byRfqId[rfqId];
      if (existing) {
        state.byRfqId[rfqId] = existing.filter((bid) => bid.id !== bidId);
      }
    },
    // Marks a bid ACCEPTED locally (optimistic) — same caveat as above,
    // pair with a real "accept" network call once that endpoint exists.
    markBidAcceptedLocally: (state, action: PayloadAction<{ rfqId: string; bidId: string }>) => {
      const { rfqId, bidId } = action.payload;
      const existing = state.byRfqId[rfqId];
      const bid = existing?.find((b) => b.id === bidId);
      if (bid) {
        bid.status = 'ACCEPTED';
      }
    },
    clearBids: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchBidsForRfq.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(
        fetchBidsForRfq.fulfilled,
        (state, action: PayloadAction<{ rfqId: string; bids: Bid[] }>) => {
          state.byRfqId[action.payload.rfqId] = action.payload.bids;
          state.loading = false;
        }
      )
      .addCase(fetchBidsForRfq.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message ?? 'Failed to load bids';
      })
      .addCase(fetchBidById.pending, (state) => {
        state.detailLoading = true;
        state.detailError = null;
      })
      .addCase(fetchBidById.fulfilled, (state, action: PayloadAction<Bid>) => {
        state.byId[action.payload.id] = action.payload;
        state.detailLoading = false;
      })
      .addCase(fetchBidById.rejected, (state, action) => {
        state.detailLoading = false;
        state.detailError = action.error.message ?? 'Failed to load bid';
      });
  },
});

export const { removeBidLocally, markBidAcceptedLocally, clearBids } = bidSlice.actions;
export default bidSlice.reducer;

// ---------------------------------------------------------------------------
// Selectors
// ---------------------------------------------------------------------------
type BidSliceState = { bid: BidState };

export const selectBidsLoading = (state: BidSliceState) => state.bid.loading;
export const selectBidsError = (state: BidSliceState) => state.bid.error;
// Shared constant so "no bids cached for this rfqId yet" always resolves to
// the exact same array reference across calls — returning a fresh `[]`
// literal each time would make useSelector think the result changed on
// every render and warn/re-render unnecessarily.
const EMPTY_BIDS: Bid[] = [];
export const selectBidsForRfq =
  (rfqId: string | undefined) =>
  (state: BidSliceState): Bid[] =>
    (rfqId && state.bid.byRfqId[rfqId]) || EMPTY_BIDS;

// The confirmed/"winning" mover for an RFQ, once one of its bids has been
// accepted (`markBidAcceptedLocally` today; a real backend "accept"
// response once that endpoint exists) — this is the only place
// mover/pricing details for a `CONFIRMED` booking actually come from, since
// neither `openRequestSlice` nor the backend expose a separate "Move"
// entity yet. Used by the Home feed's Moving Day/Upcoming Move cards and
// the Bookings tab's Upcoming segment.
export const selectAcceptedBidForRfq =
  (rfqId: string | undefined) =>
  (state: BidSliceState): Bid | undefined =>
    (rfqId ? state.bid.byRfqId[rfqId] : undefined)?.find((bid) => bid.status === 'ACCEPTED');

// Bid detail view (`GET /bids/{id}`) — separate loading/error flags from
// the rfq-list fetch above since the two can be in flight independently
// (e.g. opening a bid's full detail while its parent list is refreshing).
export const selectBidDetailLoading = (state: BidSliceState) => state.bid.detailLoading;
export const selectBidDetailError = (state: BidSliceState) => state.bid.detailError;
export const selectBidById =
  (bidId: string | undefined) =>
  (state: BidSliceState): Bid | undefined =>
    bidId ? state.bid.byId[bidId] : undefined;

