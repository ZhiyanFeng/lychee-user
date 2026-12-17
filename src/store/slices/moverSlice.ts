import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { moverService } from '../../services';
import type { MoverProfile } from '../../types';

// Tolerate snake_case or camelCase field casing from the backend — same
// normalization approach used throughout the other slices (bidSlice,
// reviewSlice).
type Raw = Record<string, any>;

/** Unwraps the `{ success, message, data }` envelope for a single object. */
function extractObject(response: unknown): Raw | null {
  if (response && typeof response === 'object') {
    const obj = response as Raw;
    if (obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)) return obj.data;
    if ('id' in obj) return obj; // already-unwrapped
  }
  return null;
}

function normalizeMoverProfile(raw: Raw): MoverProfile {
  return {
    id: String(raw.id ?? ''),
    name: raw.name ?? '',
    companyName: raw.companyName ?? raw.company_name ?? '',
    description: raw.description ?? null,
    avatarUrl: raw.avatarUrl ?? raw.avatar_url ?? null,
    serviceAreas: Array.isArray(raw.serviceAreas ?? raw.service_areas)
      ? raw.serviceAreas ?? raw.service_areas
      : [],
    services: Array.isArray(raw.services) ? raw.services : [],
    averageRating:
      raw.averageRating ?? raw.average_rating ? Number(raw.averageRating ?? raw.average_rating) : null,
    reviewCount: Number(raw.reviewCount ?? raw.review_count ?? 0),
  };
}

interface MoverState {
  // Keyed by moverId — same caching approach as reviewSlice's
  // `summaryByMover`, so a profile fetched once (e.g. from the Bidding
  // Feed) doesn't need re-fetching on Bid Detail.
  profileByMoverId: Record<string, MoverProfile>;
  loading: boolean;
  error: string | null;
}

const initialState: MoverState = {
  profileByMoverId: {},
  loading: false,
  error: null,
};

/** Fetches a mover's public profile (company name, self-description, etc) — `GET /movers/{id}`. */
export const fetchMoverProfile = createAsyncThunk('mover/fetchById', async (moverId: string) => {
  const response = await moverService.getMoverById(moverId);
  const raw = extractObject(response);
  if (!raw) throw new Error('Mover profile not found');
  return normalizeMoverProfile(raw);
});

const moverSlice = createSlice({
  name: 'mover',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchMoverProfile.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchMoverProfile.fulfilled, (state, action) => {
        state.profileByMoverId[action.payload.id] = action.payload;
        state.loading = false;
      })
      .addCase(fetchMoverProfile.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message ?? 'Failed to load mover profile';
      });
  },
});

export default moverSlice.reducer;

// ---------------------------------------------------------------------------
// Selectors
// ---------------------------------------------------------------------------
type MoverSliceState = { mover: MoverState };

export const selectMoverProfile =
  (moverId: string | undefined) =>
  (state: MoverSliceState): MoverProfile | undefined =>
    moverId ? state.mover.profileByMoverId[moverId] : undefined;
export const selectMoverLoading = (state: MoverSliceState) => state.mover.loading;
export const selectMoverError = (state: MoverSliceState) => state.mover.error;
