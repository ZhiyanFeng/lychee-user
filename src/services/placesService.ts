import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { GOOGLE_PLACES_API_KEY } from '../constants';

/**
 * Thin client for Google's "Places API (New)" REST endpoints
 * (places.googleapis.com/v1), used instead of the native
 * `react-native-google-places-sdk` package.
 *
 * Why REST instead of the native SDK: the installed native SDK wrapper
 * (and the `places-android` version it's pinned to) only supports the
 * legacy Places Autocomplete/Details APIs — it has no bridge for
 * `Places.initializeWithNewPlacesApiEnabled()`, which is required to call
 * the New API endpoints. Calling the New API's HTTP endpoints directly
 * sidesteps that limitation entirely (and works identically on iOS/Android
 * with zero native code).
 *
 * Key restriction: even though these are plain HTTP requests (not routed
 * through Google's native Android/iOS SDKs), we still attach the
 * `X-Android-Package`/`X-Android-Cert` (Android) or
 * `X-Ios-Bundle-Identifier` (iOS) headers below, which Google's REST
 * endpoints honor for "Application restrictions: Android apps/iOS apps" —
 * see https://developers.google.com/maps/api-security-best-practices.
 * This lets the key stay restricted exactly like the old native-SDK setup
 * (Console: Application restrictions > "Android apps" -> package
 * `com.lycheemove.user` + this SHA-1; add an "iOS apps" entry once
 * `app.json`'s `ios.bundleIdentifier` is set). The SHA-1 below is this
 * repo's checked-in `android/app/debug.keystore`, which both the `debug`
 * and `release` Gradle build types sign with (see `android/app/build.gradle`),
 * so one entry covers both — if you ever switch `release` to a different
 * signing cert, add that SHA-1 as a second "Android apps" entry.
 */

const PLACES_BASE_URL = 'https://places.googleapis.com/v1';

// SHA-1 of android/app/debug.keystore (androiddebugkey alias), used for both
// debug AND release builds per android/app/build.gradle's signing config.
// Recompute via:
//   keytool -list -v -keystore android/app/debug.keystore \
//     -alias androiddebugkey -storepass android -keypass android
const ANDROID_PACKAGE_NAME = 'com.lycheemove.user';
const ANDROID_CERT_SHA1 = '5E8F16062EA3CD2C4A0D547876BAA6F38CABF625';

function getAppIdentityHeaders(): Record<string, string> {
  if (Platform.OS === 'android') {
    return {
      'X-Android-Package': ANDROID_PACKAGE_NAME,
      'X-Android-Cert': ANDROID_CERT_SHA1,
    };
  }
  if (Platform.OS === 'ios') {
    const bundleId = Constants.expoConfig?.ios?.bundleIdentifier;
    if (bundleId) {
      return { 'X-Ios-Bundle-Identifier': bundleId };
    }
  }
  return {};
}

export interface PlaceAutocompletePrediction {
  placeId: string;
  /** Full suggestion text, e.g. "123 Main St, Springfield, IL, USA". */
  description: string;
  /** Bolded primary line, e.g. "123 Main St". */
  primaryText: string;
  /** Secondary line, e.g. "Springfield, IL, USA". */
  secondaryText: string;
}

interface AddressComponent {
  longText?: string;
  shortText?: string;
  types: string[];
}

export interface PlaceDetails {
  placeId: string;
  formattedAddress: string;
  latitude: number;
  longitude: number;
  addressComponents: AddressComponent[];
  /**
   * Google's place-category tags (e.g. `['subpremise', 'premise']`,
   * `['storage', 'moving_company']`). Used by `inferPropertyDefaults`
   * (`src/utils/propertyDefaults.ts`) to guess an initial property type
   * for the address — not persisted anywhere, purely a client-side hint.
   */
  types: string[];
}

// Generates an opaque per-session token (not cryptographically secure, just
// needs to be unique-enough) to pass as `sessionToken` on autocomplete +
// details requests. Google uses this to bill an autocomplete session +
// its resulting details call as a single unit instead of separate
// per-keystroke charges — see
// https://developers.google.com/maps/documentation/places/web-service/session-tokens
function createSessionToken(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

let currentSessionToken = createSessionToken();

/** Starts a fresh autocomplete session token (call after a place is selected). */
export function startNewPlacesSession(): void {
  currentSessionToken = createSessionToken();
}

async function placesFetch(path: string, options: { method: string; body?: object; fieldMask: string }) {
  const response = await fetch(`${PLACES_BASE_URL}${path}`, {
    method: options.method,
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': GOOGLE_PLACES_API_KEY,
      'X-Goog-FieldMask': options.fieldMask,
      ...getAppIdentityHeaders(),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);
    const message = errorBody?.error?.message || `Places API request failed (${response.status})`;
    throw new Error(message);
  }

  return response.json();
}

/** Autocomplete (New): https://places.googleapis.com/v1/places:autocomplete */
export async function fetchPlacePredictions(input: string): Promise<PlaceAutocompletePrediction[]> {
  const data = await placesFetch('/places:autocomplete', {
    method: 'POST',
    fieldMask: 'suggestions.placePrediction.placeId,suggestions.placePrediction.text,suggestions.placePrediction.structuredFormat',
    // Restricts suggestions to Canada + US addresses — this app only
    // operates in these two countries, so there's no reason to ever
    // suggest a match from anywhere else.
    body: { input, sessionToken: currentSessionToken, includedRegionCodes: ['ca', 'us'] },
  });

  const suggestions = data?.suggestions ?? [];
  return suggestions
    .filter((s: any) => s.placePrediction)
    .map((s: any) => {
      const p = s.placePrediction;
      return {
        placeId: p.placeId,
        description: p.text?.text ?? '',
        primaryText: p.structuredFormat?.mainText?.text ?? p.text?.text ?? '',
        secondaryText: p.structuredFormat?.secondaryText?.text ?? '',
      };
    });
}

/** Place Details (New): https://places.googleapis.com/v1/places/{placeId} */
export async function fetchPlaceDetails(placeId: string): Promise<PlaceDetails> {
  const data = await placesFetch(`/places/${placeId}?sessionToken=${currentSessionToken}`, {
    method: 'GET',
    fieldMask: 'id,formattedAddress,location,addressComponents,types',
  });

  return {
    placeId: data.id,
    formattedAddress: data.formattedAddress ?? '',
    latitude: data.location?.latitude,
    longitude: data.location?.longitude,
    addressComponents: data.addressComponents ?? [],
    types: data.types ?? [],
  };
}
