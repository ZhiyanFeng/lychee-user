import { GOOGLE_PLACES_API_KEY } from '../constants';
import { getGoogleApiAppIdentityHeaders } from './googleApiHeaders';

/**
 * Thin client for Google's Routes API (`routeadapters.googleapis.com/directions/v2:computeRoutes`),
 * used to fetch a real driving route (actual road path + distance/duration)
 * between pickup and destination, replacing the straight-line haversine
 * estimate in `src/utils/route.ts`. Requires the "Routes API" to be enabled
 * on the same Google Cloud project as `GOOGLE_PLACES_API_KEY` (Places API
 * (New) and Routes API are billed/enabled independently even though they
 * share a key), AND — since the key is restricted to "Android apps"/"iOS
 * apps" — the `X-Android-Package`/`X-Android-Cert` (or
 * `X-Ios-Bundle-Identifier`) headers from `getGoogleApiAppIdentityHeaders()`,
 * or every call fails with "Permission denied on the service".
 */

const ROUTES_URL = 'https://routes.googleapis.com/directions/v2:computeRoutes';

interface LatLng {
  latitude: number;
  longitude: number;
}

export interface DrivingRoute {
  /** Decoded polyline points tracing the actual road path. */
  path: LatLng[];
  distanceKm: number;
  durationMinutes: number;
}

/**
 * Decodes a Google-encoded polyline string into an array of `{ latitude,
 * longitude }` points. Standard algorithm — see
 * https://developers.google.com/maps/documentation/utilities/polylinealgorithm
 */
function decodePolyline(encoded: string): LatLng[] {
  const points: LatLng[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let result = 0;
    let shift = 0;
    let byte;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;

    result = 0;
    shift = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;

    points.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
  }

  return points;
}

/** Fetches a real driving route between two points via the Routes API. */
export async function fetchDrivingRoute(origin: LatLng, destination: LatLng): Promise<DrivingRoute> {
  const response = await fetch(ROUTES_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': GOOGLE_PLACES_API_KEY,
      'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline',
      ...getGoogleApiAppIdentityHeaders(),
    },
    body: JSON.stringify({
      origin: { location: { latLng: { latitude: origin.latitude, longitude: origin.longitude } } },
      destination: { location: { latLng: { latitude: destination.latitude, longitude: destination.longitude } } },
      travelMode: 'DRIVE',
      routingPreference: 'TRAFFIC_AWARE',
      computeAlternativeRoutes: false,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);
    const message = errorBody?.error?.message || `Routes API request failed (${response.status})`;
    throw new Error(message);
  }

  const data = await response.json();
  const route = data?.routes?.[0];
  if (!route) {
    throw new Error('Routes API returned no routes');
  }

  const encodedPolyline = route.polyline?.encodedPolyline;
  const durationSeconds = parseInt(String(route.duration ?? '0').replace('s', ''), 10) || 0;

  return {
    path: encodedPolyline ? decodePolyline(encodedPolyline) : [origin, destination],
    distanceKm: (route.distanceMeters ?? 0) / 1000,
    durationMinutes: durationSeconds / 60,
  };
}
