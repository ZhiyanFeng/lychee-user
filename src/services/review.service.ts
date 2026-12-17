import { apiService } from './api.service';
import { API_ENDPOINTS } from '../constants';

/** Payload for `POST /moves/{moveId}/review` — mirrors `MoverReviewRequest.java`. */
export interface SubmitReviewPayload {
  rating: number;
  comment?: string;
  tagCodes?: string[];
}

/**
 * Thin wrapper around `apiService` for the mover rating/review feature —
 * same pattern as `user.service.ts`. Returns the raw `ApiResponse<T>` (or
 * Spring Data `Page<T>`) envelope; callers (the `review` Redux slice)
 * unwrap/normalize it, same as `bidSlice` does for bids.
 */
export class ReviewService {
  async submitReview(moveId: string, payload: SubmitReviewPayload): Promise<unknown> {
    return apiService.post<unknown>(API_ENDPOINTS.MOVE_REVIEW(moveId), payload);
  }

  async getMoverReviews(moverId: string, page = 0, size = 20): Promise<unknown> {
    return apiService.get<unknown>(API_ENDPOINTS.MOVER_REVIEWS(moverId), {
      params: { page, size },
    });
  }

  async getRatingSummary(moverId: string): Promise<unknown> {
    return apiService.get<unknown>(API_ENDPOINTS.MOVER_RATING_SUMMARY(moverId));
  }

  async getReviewTags(): Promise<unknown> {
    return apiService.get<unknown>(API_ENDPOINTS.REVIEW_TAGS);
  }
}

export const reviewService = new ReviewService();
