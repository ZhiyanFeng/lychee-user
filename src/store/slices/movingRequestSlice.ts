import { createAsyncThunk, createSelector, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { apiService } from '../../services';
import { API_ENDPOINTS } from '../../constants';
import { extractErrorMessage } from '../../api/http';
import type { RootState } from '../index';
import type { AdditionalServiceType } from '../../types';
import type { RfqPhotoItem } from '../../hooks/useRfqPhotoUpload';
/**
 * Client-side "from"/"to" address capture. Richer than the backend actually
 * persists — the `rfqs` table only has flat `origin_address`/
 * `destination_address` TEXT columns, but we keep the structured Google
 * Places fields (coordinates, parsed city/state/postal, logistics details)
 * around locally for the autocomplete UX and in case a future backend
 * revision wants them. Only `formattedAddress` (via `addressToText` below)
 * is actually sent on submit.
 */
/**
 * Where the moving truck can park at an address. Matches the backend's
 * `parkingType` enum exactly (DRIVEWAY|STREET) — kept lowercase locally
 * (matches the pill `value`s in `AccessDetailsFields`), mapped to the
 * backend's uppercase enum only when building the submit payload (see
 * `PARKING_TYPE_WIRE` below).
 */
export type ParkingType = 'driveway' | 'street';
const PARKING_TYPE_WIRE: Record<ParkingType, string> = {
  driveway: 'DRIVEWAY',
  street: 'STREET',
};
export interface AddressDetails {
  googlePlaceId: string;
  formattedAddress: string;
  latitude: number;
  longitude: number;
  postalCode?: string;
  city?: string;
  stateProvince?: string;
  country?: string;
  unitApartmentNumber?: string;
  /**
   * `null` = not yet answered. Only meaningful for Apartment/Storage
   * category properties (House/Townhouse hide the Elevator field entirely
   * in favor of a plain Stairs count) — see `StepLocations`'s Dynamic
   * Conditional Swap.
   */
  hasElevator: boolean | null;
  /** Free-text parking note (e.g. "2hr limit, permit required") — sent to the backend as this address's `parkingNotes`. */
  parkingNotes?: string;
  /**
   * Flights of stairs to navigate at this address. Meaning depends on the
   * active category's pill set: for House/Townhouse, 0 = "None", 1 = "1
   * Flight", 2 = "2+ Flights"; for Apartment/Storage (walk-up only, since
   * an elevator building has none), 1 = "1 Flight", 2 = "2 Flights", 3 =
   * "3+ Flights". Feeds into the hourly-bidding logistics movers see (more
   * stairs generally means more time/labor). Sent to the backend as this
   * address's `stairsFlights`.
   */
  stairsFlights?: number;
  parkingType?: ParkingType;
}
/**
 * A single heavy/special item called out for the move (e.g. "Piano" x1).
 * `itemName`/`notes` are kept locally for the UI (editable list rows,
 * labels), but only `name`/`quantity` are sent to the backend's
 * `specialtyItems` array — see `specialtyItemToPayload` below.
 */
export interface SpecialtyItem {
  itemName: string;
  quantity: number;
  notes?: string;
}
type AddressSlot = 'from' | 'to';
// Which wizard currently "owns" this slice's in-progress draft. Since both
// wizards share one Redux tree, only one can have a resumable draft at a
// time — entering the *other* wizard always force-resets regardless of
// `wizardStep` (see `explore.tsx`'s `handleServicePress`), rather than
// risking one wizard's fields leaking into the other's submit payload.
export type ActiveWizard = 'residential' | 'smallMoving' | null;
interface MovingRequestState {
  activeWizard: ActiveWizard;
  fromAddress: AddressDetails | null;
  toAddress: AddressDetails | null;
  // Sent to the backend as a number (createRfq's `serviceId`).
  serviceId: number | null;
  // Selected property-type id (rfqLookupsSlice's `propertyTypes`) for the
  // PICKUP address, e.g. "Apartment" — resolved to its `slug` and sent to
  // the backend as `originAddress.propertyType`.
  originPropertyTypeId: number | null;
  // Same as `originPropertyTypeId` above, but for the DESTINATION address —
  // resolved to its `slug` and sent as `destinationAddress.propertyType`.
  // Kept as a separate field (rather than reusing `originPropertyTypeId`)
  // since the pickup and destination property types are independent
  // selections — without this, navigating away mid-wizard (e.g. to
  // complete a profile) and back would silently lose Step 2's property
  // type / Access Details.
  destinationPropertyTypeId: number | null;
  // RFQ-level (not per-address) "How much are you moving?" choice — sent
  // to the backend as the top-level `roomsToMove` field. 0 = Studio/Few
  // Specific Items/Storage, 1 = 1 Bed/Single Room, 2 = 2 Bed, etc. Small
  // Moving's wizard only ever offers 0 or 1 (anything else is a 400 for
  // that service); Residential offers the full range.
  roomsToMove: number | null;
  // createRfq's `moveDate` — kept as a plain 'YYYY-MM-DD' string client-side.
  moveDate: string;
  // Coarse delivery window (e.g. "Morning"/"Afternoon"/"Evening") rather than
  // an exact time, since the hourly-bidding model means movers set the exact
  // start time when they bid. Not part of the backend's createRfq contract
  // — kept locally for display in the review step only, never sent.
  timeWindow: string;
  // General free-text note to movers (e.g. "Have a piano, please bring extra
  // movers") — sent to the backend as the top-level `notes` field.
  description: string;
  // Structured heavy/special items list — sent to the backend as
  // `specialtyItems`. Distinct from `description`/`notes` above.
  specialtyItems: SpecialtyItem[];
  // Step 2's "Flexible with move date (±2 days)" switch — sent to the
  // backend as the top-level `isFlexibleDate` field.
  isFlexibleDate: boolean;
  // Step 2's multi-select "Additional Services" chips — sent to the
  // backend as the top-level `additionalServices` array.
  additionalServices: AdditionalServiceType[];
  // Small Moving wizard's uploaded photos (full items, not just S3 keys),
  // so `useRfqPhotoUpload` can rehydrate a photo stuck mid-upload/errored
  // exactly as the user left it after remounting. Residential never
  // populates this (stays `[]`). Only the uploaded items' `s3ObjectKey`s
  // are sent, as the top-level `s3ObjectKeys` array.
  photos: RfqPhotoItem[];
  // Which step of the active wizard the user was last on. Persisted so
  // that navigating away mid-wizard (e.g. to complete a profile, or to
  // register) and back resumes exactly where the user left off, instead of
  // restarting the whole wizard from Step 1. Step numbering is only
  // meaningful relative to `activeWizard` (Residential has 3 steps, Small
  // Moving has 5).
  wizardStep: number;
  submitting: boolean;
  submitError: string | null;
  // id of the rfq just created, once submission succeeds.
  submittedRfqId: string | null;
  // Server-calculated truck/crew size estimate echoed back on the RFQ
  // response, alongside the `roomsToMove` the backend actually recorded —
  // stored here (rather than only in the thunk's return value) so a
  // post-submit screen can display them without re-fetching the RFQ.
  submittedEstimatedCubicFeet: number | null;
  submittedRoomsToMove: number | null;
}
const initialState: MovingRequestState = {
  activeWizard: null,
  fromAddress: null,
  toAddress: null,
  serviceId: null,
  originPropertyTypeId: null,
  destinationPropertyTypeId: null,
  roomsToMove: null,
  moveDate: '',
  timeWindow: '',
  description: '',
  specialtyItems: [],
  isFlexibleDate: false,
  additionalServices: [],
  photos: [],
  wizardStep: 1,
  submitting: false,
  submitError: null,
  submittedRfqId: null,
  submittedEstimatedCubicFeet: null,
  submittedRoomsToMove: null,
};
/**
 * Shapes a client-side `AddressDetails` (plus its resolved property-type
 * slug) into the nested address object the backend's createRfq endpoint
 * expects — matches the current `POST /rfqs` contract exactly: `placeId`
 * rather than `googlePlaceId`, `parkingType` uppercased, `stairsFlights`
 * nullable. `propertyType` is the selected option's `slug` (e.g.
 * "apartment"), NOT its id — and `propertyDisplayName` is intentionally
 * never sent, since the backend fills it in itself and ignores/overwrites
 * any value supplied here.
 */
function addressToPayload(address: AddressDetails | null, propertyType: string | null) {
  return {
    formattedAddress: address?.formattedAddress ?? '',
    placeId: address?.googlePlaceId ?? '',
    latitude: address?.latitude ?? 0,
    longitude: address?.longitude ?? 0,
    unitApartmentNumber: address?.unitApartmentNumber ?? null,
    city: address?.city ?? '',
    stateProvince: address?.stateProvince ?? '',
    postalCode: address?.postalCode ?? '',
    country: address?.country ?? '',
    hasElevator: address?.hasElevator ?? null,
    stairsFlights: address?.stairsFlights ?? null,
    parkingType: address?.parkingType ? PARKING_TYPE_WIRE[address.parkingType] : null,
    parkingNotes: address?.parkingNotes ?? null,
    propertyType,
  };
}
/** Drops the UI-only `notes` field — the backend's `specialtyItems` only accepts `{ itemName, quantity }`. */
function specialtyItemToPayload(item: SpecialtyItem) {
  return { itemName: item.itemName, quantity: item.quantity };
}
/**
 * Submits the wizard's accumulated state as a new RFQ. Reads everything it
 * needs from `getState()` (addresses, service, date, notes, specialty
 * items, photos) rather than taking an argument, since every field it
 * needs already lives in Redux by the time the user reaches the
 * summary/submit step. Shared by both the Residential and Small Moving
 * wizards — see `ActiveWizard`.
 *
 * Payload shape matches the backend's current createRfq contract exactly:
 * {
 *   serviceId: number,
 *   originAddress: { formattedAddress, placeId, latitude, longitude,
 *                     unitApartmentNumber, city, stateProvince, postalCode,
 *                     country, hasElevator, stairsFlights, parkingType,
 *                     parkingNotes, propertyType },
 *   destinationAddress: { ...same shape... },
 *   moveDate: 'YYYY-MM-DD',
 *   isFlexibleDate: boolean,
 *   notes: string,
 *   specialtyItems: [{ itemName, quantity }],
 *   additionalServices: AdditionalServiceType[],
 *   s3ObjectKeys: string[],
 *   roomsToMove: number,
 * }
 */
export const submitMovingRequest = createAsyncThunk(
  'movingRequest/submit',
  async (_, { getState }) => {
    const state = getState() as RootState;
    const {
      fromAddress,
      toAddress,
      serviceId,
      originPropertyTypeId,
      destinationPropertyTypeId,
      roomsToMove,
      moveDate,
      description,
      specialtyItems,
      isFlexibleDate,
      additionalServices,
      photos,
    } = state.movingRequest;
    // Resolve each address's selected property-type id to its `slug` — the
    // backend wants the slug (e.g. "apartment"), not the id, in the
    // request payload. `propertyTypes` is already loaded into memory by
    // the time the user reaches submit (it's fetched once via
    // `fetchRfqLookups` at wizard entry), so a plain `.find()` is fine
    // here rather than needing its own async fetch.
    const { propertyTypes } = state.rfqLookups;
    const originPropertyType =
      propertyTypes.find((pt) => pt.id === originPropertyTypeId)?.slug ?? null;
    const destinationPropertyType =
      propertyTypes.find((pt) => pt.id === destinationPropertyTypeId)?.slug ?? null;
    const payload = {
      serviceId: serviceId ?? undefined,
      originAddress: addressToPayload(fromAddress, originPropertyType),
      destinationAddress: addressToPayload(toAddress, destinationPropertyType),
      moveDate,
      isFlexibleDate,
      notes: description.trim(),
      specialtyItems: specialtyItems.map(specialtyItemToPayload),
      additionalServices,
      s3ObjectKeys: photos
        .filter((p) => p.status === 'uploaded' && p.s3ObjectKey)
        .map((p) => p.s3ObjectKey as string),
      roomsToMove: roomsToMove ?? undefined,
    };
    try {
      const response = await apiService.post<Record<string, any>>(API_ENDPOINTS.RFQS, payload);
      const body: Record<string, any> = response?.data ?? response ?? {};
      const rfqId = String(body?.id ?? '');
      const estimatedCubicFeet =
        body?.estimatedCubicFeet ?? body?.estimated_cubic_feet ?? null;
      const submittedRoomsToMove = body?.roomsToMove ?? body?.rooms_to_move ?? null;
      return {
        rfqId,
        estimatedCubicFeet:
          typeof estimatedCubicFeet === 'number' ? estimatedCubicFeet : null,
        roomsToMove: typeof submittedRoomsToMove === 'number' ? submittedRoomsToMove : null,
      };
    } catch (error) {
      throw new Error(extractErrorMessage(error, 'Failed to submit your moving request'));
    }
  }
);
const movingRequestSlice = createSlice({
  name: 'movingRequest',
  initialState,
  reducers: {
    // Full replace — used when the user selects a new place from the Google
    // Places autocomplete dropdown (resolves the NOT NULL Google fields).
    setAddress: (
      state,
      action: PayloadAction<{ slot: AddressSlot; address: AddressDetails }>
    ) => {
      const { slot, address } = action.payload;
      if (slot === 'from') {
        state.fromAddress = address;
      } else {
        state.toAddress = address;
      }
    },
    // Partial patch — used for the custom logistics fields (moveScope, unit,
    // elevator, parking) that the user fills in after selecting a place.
    updateAddressDetails: (
      state,
      action: PayloadAction<{ slot: AddressSlot; changes: Partial<AddressDetails> }>
    ) => {
      const { slot, changes } = action.payload;
      const target = slot === 'from' ? state.fromAddress : state.toAddress;
      if (!target) return;
      Object.assign(target, changes);
    },
    setServiceId: (state, action: PayloadAction<number | null>) => {
      state.serviceId = action.payload;
    },
    setOriginPropertyTypeId: (state, action: PayloadAction<number | null>) => {
      state.originPropertyTypeId = action.payload;
    },
    setDestinationPropertyTypeId: (state, action: PayloadAction<number | null>) => {
      state.destinationPropertyTypeId = action.payload;
    },
    setRoomsToMove: (state, action: PayloadAction<number | null>) => {
      state.roomsToMove = action.payload;
    },
    setWizardStep: (state, action: PayloadAction<number>) => {
      state.wizardStep = action.payload;
    },
    // Tags which wizard currently owns this draft — see `ActiveWizard`.
    // Dispatched alongside `resetMovingRequest()` whenever a wizard screen
    // mounts fresh (see `explore.tsx`), so a later, different wizard entry
    // knows to force a reset even if `wizardStep` alone wouldn't suggest it.
    setActiveWizard: (state, action: PayloadAction<ActiveWizard>) => {
      state.activeWizard = action.payload;
    },
    setMoveDate: (state, action: PayloadAction<string>) => {
      state.moveDate = action.payload;
    },
    setTimeWindow: (state, action: PayloadAction<string>) => {
      state.timeWindow = action.payload;
    },
    setDescription: (state, action: PayloadAction<string>) => {
      state.description = action.payload;
    },
    setSpecialtyItems: (state, action: PayloadAction<SpecialtyItem[]>) => {
      state.specialtyItems = action.payload;
    },
    addSpecialtyItem: (state, action: PayloadAction<SpecialtyItem>) => {
      state.specialtyItems.push(action.payload);
    },
    removeSpecialtyItem: (state, action: PayloadAction<number>) => {
      state.specialtyItems.splice(action.payload, 1);
    },
    setIsFlexibleDate: (state, action: PayloadAction<boolean>) => {
      state.isFlexibleDate = action.payload;
    },
    setAdditionalServices: (state, action: PayloadAction<AdditionalServiceType[]>) => {
      state.additionalServices = action.payload;
    },
    // Toggles a single chip on/off — used directly by Step2Schedule's
    // "Additional Services" chip `onPress` rather than requiring the caller
    // to compute the next array itself.
    toggleAdditionalService: (state, action: PayloadAction<AdditionalServiceType>) => {
      const service = action.payload;
      if (state.additionalServices.includes(service)) {
        state.additionalServices = state.additionalServices.filter((item) => item !== service);
      } else {
        state.additionalServices.push(service);
      }
    },
    setPhotos: (state, action: PayloadAction<RfqPhotoItem[]>) => {
      state.photos = action.payload;
    },
    resetMovingRequest: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(submitMovingRequest.pending, (state) => {
        state.submitting = true;
        state.submitError = null;
      })
      .addCase(submitMovingRequest.fulfilled, (state, action) => {
        state.submitting = false;
        state.submittedRfqId = action.payload.rfqId || null;
        state.submittedEstimatedCubicFeet = action.payload.estimatedCubicFeet;
        state.submittedRoomsToMove = action.payload.roomsToMove;
      })
      .addCase(submitMovingRequest.rejected, (state, action) => {
        state.submitting = false;
        state.submitError = action.error.message ?? 'Failed to submit your moving request';
      });
  },
});
export const {
  setAddress,
  updateAddressDetails,
  setServiceId,
  setOriginPropertyTypeId,
  setDestinationPropertyTypeId,
  setRoomsToMove,
  setWizardStep,
  setActiveWizard,
  setMoveDate,
  setTimeWindow,
  setDescription,
  setSpecialtyItems,
  addSpecialtyItem,
  removeSpecialtyItem,
  setIsFlexibleDate,
  setAdditionalServices,
  toggleAdditionalService,
  setPhotos,
  resetMovingRequest,
} = movingRequestSlice.actions;
export default movingRequestSlice.reducer;
// ---------------------------------------------------------------------------
// Selectors
// ---------------------------------------------------------------------------
type MovingRequestSliceState = { movingRequest: MovingRequestState };
export const selectFromAddress = (state: MovingRequestSliceState) =>
  state.movingRequest.fromAddress;
export const selectToAddress = (state: MovingRequestSliceState) =>
  state.movingRequest.toAddress;
export const selectMovingAddresses = createSelector(
  selectFromAddress,
  selectToAddress,
  (fromAddress, toAddress) => ({ fromAddress, toAddress })
);
export const selectServiceId = (state: MovingRequestSliceState) => state.movingRequest.serviceId;
export const selectOriginPropertyTypeId = (state: MovingRequestSliceState) =>
  state.movingRequest.originPropertyTypeId;
export const selectDestinationPropertyTypeId = (state: MovingRequestSliceState) =>
  state.movingRequest.destinationPropertyTypeId;
export const selectRoomsToMove = (state: MovingRequestSliceState) =>
  state.movingRequest.roomsToMove;
export const selectWizardStep = (state: MovingRequestSliceState) => state.movingRequest.wizardStep;
export const selectActiveWizard = (state: MovingRequestSliceState) =>
  state.movingRequest.activeWizard;
export const selectMoveDate = (state: MovingRequestSliceState) => state.movingRequest.moveDate;
export const selectTimeWindow = (state: MovingRequestSliceState) => state.movingRequest.timeWindow;

export const selectDescription = (state: MovingRequestSliceState) => state.movingRequest.description;
export const selectSpecialtyItems = (state: MovingRequestSliceState) =>
  state.movingRequest.specialtyItems;
export const selectIsFlexibleDate = (state: MovingRequestSliceState) =>
  state.movingRequest.isFlexibleDate;
export const selectAdditionalServices = (state: MovingRequestSliceState) =>
  state.movingRequest.additionalServices;
export const selectPhotos = (state: MovingRequestSliceState) => state.movingRequest.photos;
export const selectSubmitting = (state: MovingRequestSliceState) => state.movingRequest.submitting;
export const selectSubmitError = (state: MovingRequestSliceState) => state.movingRequest.submitError;
export const selectSubmittedRfqId = (state: MovingRequestSliceState) =>
  state.movingRequest.submittedRfqId;
export const selectSubmittedEstimatedCubicFeet = (state: MovingRequestSliceState) =>
  state.movingRequest.submittedEstimatedCubicFeet;
export const selectSubmittedRoomsToMove = (state: MovingRequestSliceState) =>
  state.movingRequest.submittedRoomsToMove;

// True if the user has typed/selected anything meaningful into the
// in-progress draft (either wizard) beyond its initial empty defaults.
// Used to gate a "discard changes?" confirmation before a service switch
// wipes this draft via `resetMovingRequest` — e.g. picking an address or
// a move date counts, but a still-untouched draft doesn't need a prompt.
export const selectHasDraftData = (state: MovingRequestSliceState) => {
  const draft = state.movingRequest;
  return Boolean(
    draft.fromAddress ||
      draft.toAddress ||
      draft.originPropertyTypeId !== null ||
      draft.destinationPropertyTypeId !== null ||
      draft.roomsToMove !== null ||
      draft.moveDate ||
      draft.timeWindow ||
      draft.description.trim() ||
      draft.specialtyItems.length > 0 ||
      draft.additionalServices.length > 0 ||
      draft.photos.length > 0
  );
};
