import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { apiService } from '../../services';
import { API_ENDPOINTS } from '../../constants';

/**
 * Bootstraps the "create RFQ" wizard in one round trip — mirrors the
 * backend's `GET /rfqs/lookups` response:
 *   {
 *     "movingServices": [{ "id", "code", "name", "description", "active" }],
 *     "propertyTypes": [{ "id", "slug", "displayName", "baseCubicFeet",
 *                          "askElevator", "displayOrder", "isActive" }],
 *     "parkingTypes": [{ "value": "DRIVEWAY", "label": "Driveway" }, ...],
 *     "geography": [ Country -> subdivisions -> metroAreas -> subAreas ]
 *   }
 *
 * `propertyTypes` is a shared lookup (House/Townhouse/Apartment/Basement/
 * Storage Unit) used for BOTH the origin and destination address steps in
 * every wizard — it replaces the old per-service `move_scopes` concept
 * entirely (no more `GET /move-scopes?movingServiceId=`). Each address
 * picks its own `propertyType` independently; the selected option's `slug`
 * is what gets submitted in the RFQ request, and `askElevator` drives
 * whether that address's elevator question is shown/required.
 *
 * `movingServices` mirrors `servicesSlice.MovingService` exactly (same
 * backend row) — kept as a separate fetch there too since Explore's
 * service-tile grid doesn't need `parkingTypes`/`geography` and shouldn't
 * block on this heavier aggregator endpoint.
 *
 * `geography` is a nested Country→Subdivision→MetroArea→SubArea tree. No
 * screen consumes it yet (addresses are still entered via Google Places
 * autocomplete) — stored here so a future manual address/geography picker
 * doesn't need its own fetch plumbing. `SubArea`s within a `MetroArea` here
 * are just the initially-bundled set; `fetchSubAreas` below is the
 * dependent `GET /sub-areas?metroAreaId=` lookup for drilling into a
 * specific metro area on demand.
 */
export interface LookupMovingService {
  id: string;
  code: string;
  name: string;
  description: string;
  active: boolean;
}
export interface ParkingTypeOption {
  value: string;
  label: string;
}
export interface PropertyType {
  id: number;
  slug: string;
  displayName: string;
  baseCubicFeet: number;
  askElevator: boolean;
  displayOrder: number;
  isActive: boolean;
}
export interface SubArea {
  id: number;
  name: string;
}
export interface MetroArea {
  id: number;
  name: string;
  subAreas: SubArea[];
}
export interface Subdivision {
  id: number;
  name: string;
  metroAreas: MetroArea[];
}
export interface Country {
  id: number;
  name: string;
  subdivisions: Subdivision[];
}

interface RfqLookupsState {
  movingServices: LookupMovingService[];
  propertyTypes: PropertyType[];
  parkingTypes: ParkingTypeOption[];
  geography: Country[];
  loading: boolean;
  error: string | null;
  // Dependent `GET /sub-areas?metroAreaId=` results, keyed by metroAreaId —
  // a dictionary (rather than nesting back into `geography`) since a
  // future picker may re-query the same metro area, or query one not
  // present in the initially-bundled `geography` tree.
  subAreasByMetroAreaId: Record<number, SubArea[]>;
  subAreasLoading: boolean;
  subAreasError: string | null;
}

const initialState: RfqLookupsState = {
  movingServices: [],
  propertyTypes: [],
  parkingTypes: [],
  geography: [],
  loading: false,
  error: null,
  subAreasByMetroAreaId: {},
  subAreasLoading: false,
  subAreasError: null,
};

// The backend response shape/casing isn't guaranteed to stay exactly as
// documented (some endpoints wrap in `{ data: {...} }`, and field casing
// can drift between snake_case/camelCase) — same normalization approach
// already used for move scopes / moving services / users.
type Raw = Record<string, any>;

function normalizeMovingService(raw: Raw): LookupMovingService {
  return {
    id: String(raw.id),
    code: raw.code ?? '',
    name: raw.name ?? '',
    description: raw.description ?? '',
    active: raw.active ?? raw.isActive ?? true,
  };
}
function normalizePropertyType(raw: Raw): PropertyType {
  return {
    id: Number(raw.id),
    slug: raw.slug ?? '',
    displayName: raw.displayName ?? raw.display_name ?? raw.name ?? '',
    baseCubicFeet: Number(raw.baseCubicFeet ?? raw.base_cubic_feet ?? 0),
    askElevator: raw.askElevator ?? raw.ask_elevator ?? false,
    displayOrder: Number(raw.displayOrder ?? raw.display_order ?? 0),
    isActive: raw.isActive ?? raw.is_active ?? true,
  };
}
function normalizeParkingType(raw: Raw | string): ParkingTypeOption {
  // Tolerate the lookup entries arriving as plain enum strings (e.g.
  // "DRIVEWAY") rather than `{ value, label }` objects.
  if (typeof raw === 'string') {
    return { value: raw, label: raw.charAt(0) + raw.slice(1).toLowerCase() };
  }
  const value = raw.value ?? raw.code ?? raw.name ?? '';
  return { value, label: raw.label ?? raw.displayName ?? raw.name ?? value };
}
function normalizeSubArea(raw: Raw): SubArea {
  return { id: Number(raw.id), name: raw.name ?? raw.displayName ?? '' };
}
function normalizeMetroArea(raw: Raw): MetroArea {
  const subAreas = raw.subAreas ?? raw.sub_areas ?? [];
  return {
    id: Number(raw.id),
    name: raw.name ?? raw.displayName ?? '',
    subAreas: Array.isArray(subAreas) ? subAreas.map(normalizeSubArea) : [],
  };
}
function normalizeSubdivision(raw: Raw): Subdivision {
  const metroAreas = raw.metroAreas ?? raw.metro_areas ?? [];
  return {
    id: Number(raw.id),
    name: raw.name ?? raw.displayName ?? '',
    metroAreas: Array.isArray(metroAreas) ? metroAreas.map(normalizeMetroArea) : [],
  };
}
function normalizeCountry(raw: Raw): Country {
  const subdivisions = raw.subdivisions ?? [];
  return {
    id: Number(raw.id),
    name: raw.name ?? raw.displayName ?? '',
    subdivisions: Array.isArray(subdivisions) ? subdivisions.map(normalizeSubdivision) : [],
  };
}

export const fetchRfqLookups = createAsyncThunk(
  'rfqLookups/fetch',
  async () => {
    const response = await apiService.get<Raw>(API_ENDPOINTS.RFQ_LOOKUPS);
    const body: Raw = (response?.data as Raw) ?? response ?? {};
    const movingServices = Array.isArray(body.movingServices)
      ? body.movingServices.map(normalizeMovingService)
      : [];
    const propertyTypes = Array.isArray(body.propertyTypes)
      ? body.propertyTypes
          .map(normalizePropertyType)
          .filter((pt: PropertyType) => pt.isActive)
          .sort((a: PropertyType, b: PropertyType) => a.displayOrder - b.displayOrder)
      : [];
    const parkingTypes = Array.isArray(body.parkingTypes)
      ? body.parkingTypes.map(normalizeParkingType)
      : [];
    const geography = Array.isArray(body.geography) ? body.geography.map(normalizeCountry) : [];
    return { movingServices, propertyTypes, parkingTypes, geography };
  },
  {
    // Safe to dispatch from every wizard entry point without worrying
    // about redundant refetches — skip if we already have data (or a
    // request is already in flight).
    condition: (_, { getState }) => {
      const { rfqLookups } = getState() as { rfqLookups: RfqLookupsState };
      return (
        !rfqLookups.loading &&
        rfqLookups.geography.length === 0 &&
        rfqLookups.movingServices.length === 0 &&
        rfqLookups.propertyTypes.length === 0
      );
    },
  }
);

export const fetchSubAreas = createAsyncThunk(
  'rfqLookups/fetchSubAreas',
  async (metroAreaId: number) => {
    const response = await apiService.get<Raw>(API_ENDPOINTS.SUB_AREAS, {
      params: { metroAreaId },
    });
    const body = (response?.data as Raw) ?? response ?? [];
    const list = Array.isArray(body) ? body : Array.isArray(body.data) ? body.data : [];
    return { metroAreaId, subAreas: list.map(normalizeSubArea) };
  }
);

const rfqLookupsSlice = createSlice({
  name: 'rfqLookups',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchRfqLookups.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchRfqLookups.fulfilled, (state, action) => {
        state.loading = false;
        state.movingServices = action.payload.movingServices;
        state.propertyTypes = action.payload.propertyTypes;
        state.parkingTypes = action.payload.parkingTypes;
        state.geography = action.payload.geography;
      })
      .addCase(fetchRfqLookups.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message ?? 'Failed to load wizard lookups';
      })
      .addCase(fetchSubAreas.pending, (state) => {
        state.subAreasLoading = true;
        state.subAreasError = null;
      })
      .addCase(
        fetchSubAreas.fulfilled,
        (state, action: PayloadAction<{ metroAreaId: number; subAreas: SubArea[] }>) => {
          state.subAreasLoading = false;
          state.subAreasByMetroAreaId[action.payload.metroAreaId] = action.payload.subAreas;
        }
      )
      .addCase(fetchSubAreas.rejected, (state, action) => {
        state.subAreasLoading = false;
        state.subAreasError = action.error.message ?? 'Failed to load sub-areas';
      });
  },
});

export default rfqLookupsSlice.reducer;

// ---------------------------------------------------------------------------
// Selectors
// ---------------------------------------------------------------------------
type RfqLookupsSliceState = { rfqLookups: RfqLookupsState };
export const selectLookupMovingServices = (state: RfqLookupsSliceState) =>
  state.rfqLookups.movingServices;
export const selectPropertyTypes = (state: RfqLookupsSliceState) => state.rfqLookups.propertyTypes;
export const selectParkingTypes = (state: RfqLookupsSliceState) => state.rfqLookups.parkingTypes;
export const selectGeography = (state: RfqLookupsSliceState) => state.rfqLookups.geography;
export const selectRfqLookupsLoading = (state: RfqLookupsSliceState) => state.rfqLookups.loading;
export const selectRfqLookupsError = (state: RfqLookupsSliceState) => state.rfqLookups.error;
export const selectSubAreasByMetroAreaId =
  (metroAreaId: number) => (state: RfqLookupsSliceState) =>
    state.rfqLookups.subAreasByMetroAreaId[metroAreaId] ?? [];
export const selectSubAreasLoading = (state: RfqLookupsSliceState) =>
  state.rfqLookups.subAreasLoading;
