import { apiService } from './api.service';
import { API_ENDPOINTS } from '../constants';

/**
 * Thin wrapper around `apiService` for mover-profile reads — same pattern
 * as `review.service.ts`. Returns the raw `ApiResponse<T>` envelope; the
 * `mover` Redux slice unwraps/normalizes it.
 */
export class MoverService {
  async getMoverById(moverId: string): Promise<unknown> {
    return apiService.get<unknown>(API_ENDPOINTS.MOVER_BY_ID(moverId));
  }
}

export const moverService = new MoverService();
