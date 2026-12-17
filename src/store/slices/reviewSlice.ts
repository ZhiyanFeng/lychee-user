import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { reviewService, SubmitReviewPayload } from '../../services';
import { extractErrorMessage } from '../../api/http';
import type { MoverReview, RatingSummary, ReviewTag } from '../../types';

// Tolerate snake_case or camelCase field casing from the backend — same
// normalization approach used throughout the other slices (bidSlice,
// movingRequestSlice).
type Raw = Record<string, any>;

/** Unwraps the `{ success, message, data }` envelope for a single object. */
function extractObject(response: unknown): Raw | null {
  if (response && typeof response === 'object') {
    const obj = response as Raw;
    if (obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)) return obj.data;
    if ('id' in obj || 'averageRating' in obj) return obj; // already-unwrapped
  }
  return null;
}

/** Unwraps a plain array response (e.g. `GET /review-tags`). */
function extractArray(response: unknown): Raw[] {
  if (Array.isArray(response)) return response;
  if (response && typeof response === 'object') {
    const obj = response as Raw;
    if (Array.isArray(obj.data)) return obj.data;
  }
  return [];
}

/**
 * Unwraps a Spring Data `Page<T>` nested inside the `{ success, data }`
 * envelope — `GET /movers/{moverId}/reviews`'s shape (`data.content`,
 * `data.totalElements`, `data.last`, ...).
 */
function extractPage(response: unknown): { items: Raw[]; totalElements: number; last: boolean } {
  const data =
    response && typeof response === 'object' && 'data' in (response as Raw)
      ? (response as Raw).data
      : response;
  const content = Array.isArray(data?.content) ? data.content : [];
  return {
    items: content,
    totalElements: Number(data?.totalElements ?? content.length),
    last: Boolean(data?.last ?? true),
  };
}

function normalizeTag(raw: Raw): ReviewTag {
  return {
    id: Number(raw.id ?? 0),
    code: raw.code ?? '',
    label: raw.label ?? '',
    sentiment: (raw.sentiment ?? 'POSITIVE') as ReviewTag['sentiment'],
  };
}

function normalizeReview(raw: Raw): MoverReview {
  const rawTags = Array.isArray(raw.tags) ? raw.tags : [];
  return {
    id: String(raw.id ?? ''),
    rating: Number(raw.rating ?? 0),
    comment: raw.comment ?? null,
    tags: rawTags.map((tag: Raw) => ({
      code: tag.code ?? '',
      label: tag.label ?? '',
      sentiment: (tag.sentiment ?? 'POSITIVE') as ReviewTag['sentiment'],
    })),
    customerFirstName: raw.customerFirstName ?? raw.customer_first_name ?? '',
    verified: Boolean(raw.verified ?? true),
    createdAt: raw.createdAt ?? raw.created_at ?? '',
  };
}

function normalizeRatingSummary(raw: Raw): RatingSummary {
  const rawTopTags = Array.isArray(raw.topTags ?? raw.top_tags) ? raw.topTags ?? raw.top_tags : [];
  return {
    averageRating:
      raw.averageRating ?? raw.average_rating ? Number(raw.averageRating ?? raw.average_rating) : null,
    reviewCount: Number(raw.reviewCount ?? raw.review_count ?? 0),
    ratingHistogram: (raw.ratingHistogram ?? raw.rating_histogram ?? {}) as Record<string, number>,
    topTags: rawTopTags.map((tag: Raw) => ({
      code: tag.code ?? '',
      label: tag.label ?? '',
      count: Number(tag.count ?? 0),
    })),
  };
}

interface ReviewState {
  tags: ReviewTag[];
  tagsLoading: boolean;
  tagsError: string | null;

  // Keyed by moverId so reviews for multiple movers don't stomp on each
  // other (same approach as bidSlice's `byRfqId`).
  reviewsByMover: Record<string, MoverReview[]>;
  reviewsHasMoreByMover: Record<string, boolean>;
  reviewsLoading: boolean;
  reviewsError: string | null;

  summaryByMover: Record<string, RatingSummary>;
  summaryLoading: boolean;
  summaryError: string | null;

  submitting: boolean;
  submitError: string | null;
  // The moveId of the most recently/successfully submitted review — lets
  // the "Rate your move" screen know to navigate away on success without
  // needing a separate local-only flag.
  lastSubmittedMoveId: string | null;
}

const initialState: ReviewState = {
  tags: [],
  tagsLoading: false,
  tagsError: null,
  reviewsByMover: {},
  reviewsHasMoreByMover: {},
  reviewsLoading: false,
  reviewsError: null,
  summaryByMover: {},
  summaryLoading: false,
  summaryError: null,
  submitting: false,
  submitError: null,
  lastSubmittedMoveId: null,
};

/** Fetches the fixed attribute-tag catalog — `GET /review-tags`. */
export const fetchReviewTags = createAsyncThunk('review/fetchTags', async () => {
  const response = await reviewService.getReviewTags();
  return extractArray(response).map(normalizeTag);
});

/**
 * Fetches page `page` (0-based) of a mover's public reviews. Pass
 * `append: true` (e.g. "load more" at the bottom of the list) to add onto
 * the cached list instead of replacing it.
 */
export const fetchMoverReviews = createAsyncThunk(
  'review/fetchForMover',
  async ({ moverId, page = 0, append = false }: { moverId: string; page?: number; append?: boolean }) => {
    const response = await reviewService.getMoverReviews(moverId, page);
    const { items, last } = extractPage(response);
    return { moverId, reviews: items.map(normalizeReview), hasMore: !last, append };
  }
);

/** Fetches a mover's average rating / histogram / top tags for a profile header. */
export const fetchRatingSummary = createAsyncThunk(
  'review/fetchRatingSummary',
  async (moverId: string) => {
    const response = await reviewService.getRatingSummary(moverId);
    const raw = extractObject(response);
    if (!raw) throw new Error('Rating summary not found');
    return { moverId, summary: normalizeRatingSummary(raw) };
  }
);

/**
 * Submits the one-and-only review for a `COMPLETED` move. Rejects with a
 * human-readable message (already-reviewed, move not completed, etc) via
 * `extractErrorMessage` — same pattern as `movingRequestSlice`'s submit
 * thunk — so the "Rate your move" screen can show it directly in an error
 * banner.
 */
export const submitReview = createAsyncThunk(
  'review/submit',
  async ({ moveId, payload }: { moveId: string; payload: SubmitReviewPayload }, { rejectWithValue }) => {
    try {
      const response = await reviewService.submitReview(moveId, payload);
      const raw = extractObject(response);
      return { moveId, review: raw ? normalizeReview(raw) : null };
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, "Couldn't submit your review, try again"));
    }
  }
);

const reviewSlice = createSlice({
  name: 'review',
  initialState,
  reducers: {
    clearSubmitError: (state) => {
      state.submitError = null;
    },
    clearLastSubmittedMoveId: (state) => {
      state.lastSubmittedMoveId = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchReviewTags.pending, (state) => {
        state.tagsLoading = true;
        state.tagsError = null;
      })
      .addCase(fetchReviewTags.fulfilled, (state, action: PayloadAction<ReviewTag[]>) => {
        state.tags = action.payload;
        state.tagsLoading = false;
      })
      .addCase(fetchReviewTags.rejected, (state, action) => {
        state.tagsLoading = false;
        state.tagsError = action.error.message ?? 'Failed to load review tags';
      })
      .addCase(fetchMoverReviews.pending, (state) => {
        state.reviewsLoading = true;
        state.reviewsError = null;
      })
      .addCase(fetchMoverReviews.fulfilled, (state, action) => {
        const { moverId, reviews, hasMore, append } = action.payload;
        const existing = append ? state.reviewsByMover[moverId] ?? [] : [];
        state.reviewsByMover[moverId] = [...existing, ...reviews];
        state.reviewsHasMoreByMover[moverId] = hasMore;
        state.reviewsLoading = false;
      })
      .addCase(fetchMoverReviews.rejected, (state, action) => {
        state.reviewsLoading = false;
        state.reviewsError = action.error.message ?? 'Failed to load reviews';
      })
      .addCase(fetchRatingSummary.pending, (state) => {
        state.summaryLoading = true;
        state.summaryError = null;
      })
      .addCase(fetchRatingSummary.fulfilled, (state, action) => {
        state.summaryByMover[action.payload.moverId] = action.payload.summary;
        state.summaryLoading = false;
      })
      .addCase(fetchRatingSummary.rejected, (state, action) => {
        state.summaryLoading = false;
        state.summaryError = action.error.message ?? 'Failed to load rating summary';
      })
      .addCase(submitReview.pending, (state) => {
        state.submitting = true;
        state.submitError = null;
      })
      .addCase(submitReview.fulfilled, (state, action) => {
        state.submitting = false;
        state.lastSubmittedMoveId = action.payload.moveId;
      })
      .addCase(submitReview.rejected, (state, action) => {
        state.submitting = false;
        state.submitError = (action.payload as string) ?? 'Failed to submit review';
      });
  },
});

export const { clearSubmitError, clearLastSubmittedMoveId } = reviewSlice.actions;
export default reviewSlice.reducer;

// ---------------------------------------------------------------------------
// Selectors
// ---------------------------------------------------------------------------
type ReviewSliceState = { review: ReviewState };

export const selectReviewTags = (state: ReviewSliceState) => state.review.tags;
export const selectReviewTagsLoading = (state: ReviewSliceState) => state.review.tagsLoading;

const EMPTY_REVIEWS: MoverReview[] = [];
export const selectMoverReviews =
  (moverId: string | undefined) =>
  (state: ReviewSliceState): MoverReview[] =>
    (moverId && state.review.reviewsByMover[moverId]) || EMPTY_REVIEWS;
export const selectMoverReviewsHasMore =
  (moverId: string | undefined) =>
  (state: ReviewSliceState): boolean =>
    Boolean(moverId && state.review.reviewsHasMoreByMover[moverId]);
export const selectReviewsLoading = (state: ReviewSliceState) => state.review.reviewsLoading;
export const selectReviewsError = (state: ReviewSliceState) => state.review.reviewsError;

export const selectRatingSummaryForMover =
  (moverId: string | undefined) =>
  (state: ReviewSliceState): RatingSummary | undefined =>
    moverId ? state.review.summaryByMover[moverId] : undefined;
export const selectSummaryLoading = (state: ReviewSliceState) => state.review.summaryLoading;

export const selectReviewSubmitting = (state: ReviewSliceState) => state.review.submitting;
export const selectReviewSubmitError = (state: ReviewSliceState) => state.review.submitError;
export const selectLastSubmittedMoveId = (state: ReviewSliceState) => state.review.lastSubmittedMoveId;
