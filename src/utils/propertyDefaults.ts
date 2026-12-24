import type { ParkingType } from '../store/slices/movingRequestSlice';

/**
 * Minimal, structural shape of a resolved Google Place this heuristic
 * needs — deliberately NOT `GooglePlaceSelection` (which is specific to
 * `AddressAutocompleteInput`'s persisted/submitted fields), so this stays a
 * pure, dependency-free function any caller can feed a Places API (New)
 * response (or a hand-built test fixture) into.
 */
export interface InferPropertyDefaultsPlace {
  /** Google's place-category tags, e.g. `['subpremise', 'premise']`. */
  types?: string[] | null;
  /** Raw Place Details address components, each with their own `types`. */
  addressComponents?: { types?: string[] | null }[] | null;
  /** Place display name, if the caller has one (not always returned). */
  displayName?: string | null;
  /** Full formatted address string — used as a last-resort keyword match. */
  formattedAddress?: string | null;
}

/**
 * The initial logistics guess for a newly-selected address. `propertyTypeSlug`
 * matches `property_types.slug` in the backend (`house` | `townhouse` |
 * `apartment` | `basement` | `storage`) — callers look up the matching
 * `PropertyTypeOption` from `rfqLookupsSlice`'s `propertyTypes` list by this
 * slug. `hasElevator`/`stairsFlights`/`parkingType` are only populated when
 * this heuristic has an opinion; omit (don't overwrite) otherwise.
 */
export interface PropertyDefaults {
  propertyTypeSlug: 'storage' | 'apartment' | 'house';
  hasElevator?: boolean;
  stairsFlights?: number;
  parkingType?: ParkingType;
}

const STORAGE_TYPE_TAGS = ['storage', 'moving_company'];
const APARTMENT_TYPE_TAGS = ['apartment_building', 'apartment_complex', 'condominium_complex'];

function hasAnyType(types: string[] | null | undefined, candidates: string[]): boolean {
  if (!types) return false;
  return candidates.some((candidate) => types.includes(candidate));
}

/**
 * Infers a starting property type + access-detail defaults from a selected
 * Google Place, so the user isn't forced to manually set every pill/toggle
 * for the common cases. Checked in order (first match wins):
 *
 *   1. Storage: place `types` includes `storage`/`moving_company`, or the
 *      name/address text contains "storage" → `storage`, no stairs, and
 *      `street` parking (closest match to a loading-dock-style commercial
 *      facility — the backend's `ParkingType` enum only has
 *      `driveway`/`street`, no literal "Loading Dock" option).
 *   2. Condo/Apartment: place `types` includes an apartment/condo complex
 *      tag, OR any address component is tagged `subpremise` (a unit/suite
 *      number, which house/townhouse addresses never have) → `apartment`,
 *      with an elevator assumed present (`hasElevator: true`).
 *   3. House (default fallback): anything else → `house`, no stairs,
 *      `driveway` parking.
 *
 * Deliberately never infers `townhouse`/`basement` — Google Places has no
 * reliable signal for either, so defaulting to the more common `house`
 * case is the safer guess; the user can always override it manually.
 */
export function inferPropertyDefaults(place: InferPropertyDefaultsPlace): PropertyDefaults {
  const text = `${place.displayName ?? ''} ${place.formattedAddress ?? ''}`.toLowerCase();
  const hasSubpremise = (place.addressComponents ?? []).some((component) =>
    component.types?.includes('subpremise')
  );

  if (hasAnyType(place.types, STORAGE_TYPE_TAGS) || text.includes('storage')) {
    return { propertyTypeSlug: 'storage', stairsFlights: 0, parkingType: 'street' };
  }

  if (hasAnyType(place.types, APARTMENT_TYPE_TAGS) || hasSubpremise) {
    return { propertyTypeSlug: 'apartment', hasElevator: true, parkingType: 'street' };
  }

  return { propertyTypeSlug: 'house', stairsFlights: 0, parkingType: 'driveway' };
}
