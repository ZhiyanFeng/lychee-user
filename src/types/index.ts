
export interface ApiError {
  message: string;
  code?: string;
  status?: number;
}

/**
 * Standard wrapper the backend uses for the media-presign and RFQ-create
 * endpoints (and, per the backend team, going forward for new endpoints
 * generally): `data` is only meaningful when `success` is true, in which
 * case `message` is just a human-readable confirmation ("Success").
 */
export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface PaginatedResponse<T> {
  data: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/**
 * Backend's `AdditionalServiceType` enum (string values, case-sensitive) —
 * shared by RFQ create/update requests and responses on
 * `POST/PUT /api/v1/rfqs` and `GET /api/v1/rfqs/**`.
 */
export type AdditionalServiceType =
  | 'FURNITURE_DISASSEMBLY'
  | 'PACKING_HELP'
  | 'MOVING_BLANKETS'
  | 'BOXES_SUPPLIES';

/** Backend's `review_tags.sentiment` CHECK constraint — mirrors
 * `ReviewTagSentiment.java`. */
export type ReviewTagSentiment = 'POSITIVE' | 'NEGATIVE';

/**
 * A fixed, migration-seeded attribute tag a customer can attach to a
 * review (e.g. "On Time", "Damaged Item") — `GET /review-tags`. Not free
 * text, so the set only grows via a backend migration.
 */
export interface ReviewTag {
  id: number;
  code: string;
  label: string;
  sentiment: ReviewTagSentiment;
}

/**
 * One completed review of a mover, as returned by `GET
 * /movers/{moverId}/reviews` (paginated) — mirrors `MoverReviewResponse`.
 * `verified` is always true today (a review can only exist against a real
 * `COMPLETED` move), surfaced anyway so the UI can show a "Verified" badge
 * without assuming that invariant.
 */
export interface MoverReview {
  id: string;
  rating: number;
  comment: string | null;
  tags: Array<Pick<ReviewTag, 'code' | 'label' | 'sentiment'>>;
  customerFirstName: string;
  verified: boolean;
  createdAt: string;
}

/** One frequently-selected tag across a mover's reviews, with its usage count. */
export interface RatingSummaryTagCount {
  code: string;
  label: string;
  count: number;
}

/**
 * Aggregate rating view for a mover's public profile — `GET
 * /movers/{moverId}/rating-summary`, mirrors `RatingSummaryResponse`.
 * `averageRating: null` means the mover has no reviews yet (distinct from
 * a real 0, which can't happen since `rating` is 1-5).
 *
 * `ratingHistogram` keys are `"1"`-`"5"` (star values) — Jackson serializes
 * the backend's `Map<Integer, Long>` with string keys, since JSON object
 * keys are always strings. Always has all 5 keys present, defaulting to 0.
 */
export interface RatingSummary {
  averageRating: number | null;
  reviewCount: number;
  ratingHistogram: Record<string, number>;
  topTags: RatingSummaryTagCount[];
}

/**
 * A mover's public profile — `GET /movers/{id}`, mirrors `MoverResponse`.
 * `description` is the mover's own free-text self-description ("15 years
 * of experience..."), shown on the Bid Detail screen under their name.
 * `averageRating`/`reviewCount` are also present here, but the bidding
 * flow uses the dedicated `rating-summary` endpoint (histogram + top tags)
 * instead, so they're typed here only for completeness.
 */
export interface MoverProfile {
  id: string;
  name: string;
  companyName: string;
  description: string | null;
  avatarUrl: string | null;
  serviceAreas: string[];
  services: string[];
  averageRating: number | null;
  reviewCount: number;
}
