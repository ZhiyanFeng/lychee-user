// API base URL
// NOTE: 127.0.0.1/localhost refers to the device/emulator itself, NOT your
// dev machine — that's why requests were failing with "Network Error".
//   - Physical device: use your machine's LAN IP (found via `hostname -I`) —
//     the device and dev machine must be on the same Wi-Fi network, and the
//     backend must bind to 0.0.0.0 (all interfaces), not just 127.0.0.1.
//   - Android Emulator: use 10.0.2.2 instead (special alias to host machine)
//   - iOS Simulator: 127.0.0.1 works fine (shares host network)
export const API_BASE_URL = __DEV__
  ? 'http://10.0.0.236:8080/api/v1'
  : 'https://api.production.com';

// App constants
export const APP_NAME = 'LycheeTech Moving App';
export const APP_VERSION = '1.0.0';

// OAuth Web Client ID (from google-services.json, client_type: 3)
// Required by Google Sign-In / Credential Manager to obtain an ID token
// that can be exchanged for a Firebase credential.
export const GOOGLE_WEB_CLIENT_ID =
  '189604015221-8tn5thui260p0qkf9qd2mkv7mejha6qb.apps.googleusercontent.com';

// Google Places API key for address autocomplete (moving-request wizard).
// NOTE: This must be a separate key from GOOGLE_WEB_CLIENT_ID above — that
// one is an OAuth client ID for Firebase/Google Sign-In, this is a Places API
// key from Google Cloud Console with "Places API (New)" enabled.
//
// Used via direct REST calls to `places.googleapis.com/v1` (see
// `src/services/placesService.ts`), NOT the native `react-native-google-places-sdk`
// (that wrapper only supports the legacy Places API, not the New API).
// `placesService.ts` attaches `X-Android-Package`/`X-Android-Cert` (Android)
// or `X-Ios-Bundle-Identifier` (iOS) headers to every request, so this key
// can still be restricted the same way a native-SDK key would be:
//   Console path: APIs & Services > Credentials > (this key) > Application
//   restrictions > "Android apps" -> add package name `com.lycheemove.user`
//   + the SHA-1 fingerprint of android/app/debug.keystore (used for both
//   debug AND release builds in this repo — see android/app/build.gradle):
//   `keytool -list -v -keystore android/app/debug.keystore -alias androiddebugkey -storepass android -keypass android`
//   Also add an "iOS apps" entry with the bundle ID once `app.json`'s
//   `ios.bundleIdentifier` is set.
// Also ensure "Places API (New)" is enabled under API restrictions, and
// billing is enabled on the project.
export const GOOGLE_PLACES_API_KEY = 'AIzaSyBcRYhjzYo0EcY8soJjHKREWYQQ5NiV2-Q';

// Storage keys
export const STORAGE_KEYS = {
  AUTH_TOKEN: '@auth_token',
  USER_DATA: '@user_data',
  THEME: '@theme',
} as const;

// API endpoints
export const API_ENDPOINTS = {
  // NOTE: No LOGIN/REGISTER here — those are handled entirely by Firebase
  // (see AuthContext/useAuth), not this backend. LOGOUT is kept in case the
  // backend needs to invalidate a server-side session/refresh token on
  // sign-out; remove it too if that's not the case.
  LOGOUT: '/auth/logout',
  PROFILE: '/users/me',
  UPDATE_PROFILE: '/user/profile/update',
  CREATE_PROFILE: '/users',
  SERVICES: '/moving-services',
  INVENTORY_ITEMS: '/inventory-items',
  // Maps to the `rfqs` table: user_id is derived server-side from the
  // Firebase ID token (never sent by the client); status_id defaults to the
  // initial rfq_statuses row server-side too — the client never sets it.
  RFQS: '/rfqs',
  // "Stitch-at-the-End" photo upload pattern (SmallMovingWizardScreen):
  // the client asks for a short-lived S3 presigned PUT URL per photo here,
  // uploads the raw bytes directly to S3 (never through this backend), then
  // only sends the resulting `s3ObjectKeys` as part of the final RFQS POST.
  MEDIA_PRESIGN: '/media/presign',
  // Aggregator endpoint called once to bootstrap the "create RFQ" wizard —
  // bundles `movingServices[]`, `propertyTypes[]` (replaces the old,
  // removed `/move-scopes` lookup), `parkingTypes[]`, and the full
  // Country→Subdivision→MetroArea→SubArea `geography[]` tree in one round
  // trip. `SUB_AREAS` stays a separate, dependent lookup (filtered by
  // `metroAreaId`) since its results depend on a choice made later in the
  // wizard.
  RFQ_LOOKUPS: '/rfqs/lookups',
  // Dependent lookup — called with `?metroAreaId=` once the user has
  // narrowed down to a specific metro area in the (future) geography
  // picker, matching `RFQ_LOOKUPS`'s nested tree.
  SUB_AREAS: '/sub-areas',
  // Open (in-progress/unconfirmed) requests for a given backend user — an
  // RFQ that's been submitted but hasn't been completed/canceled yet
  // (`status: "OPEN"`). userId is the backend `users.id` (NOT the Firebase
  // uid) — see userSlice's `User.id`.
  OPEN_REQUESTS: (userId: string | number) => `/rfqs/user/${userId}/open`,
  // All bids (quotes) submitted by movers against a given RFQ —
  // `@GetMapping("/rfq/{rfqId}")` on the backend's bid controller.
  BIDS_FOR_RFQ: (rfqId: string) => `bids/rfq/${rfqId}`,
  // A single bid's full detail — `@GetMapping("/{id}")` on the backend's
  // bid controller. Powers the customer's full (non-truncated) bid detail
  // view, reached from the "compare bids" feed.
  BID_BY_ID: (id: string) => `bids/${id}`,
  // Push notification device-token registration. POST registers/updates the
  // caller's current device token (Authorization header identifies the
  // `USER`); DELETE removes it on logout so the device stops receiving
  // alerts for an account that's no longer signed in on it.
  NOTIFICATION_DEVICES: '/notifications/devices',
  // Fixed, migration-seeded attribute tags a review can attach (e.g. "On
  // Time", "Damaged Item") — `@GetMapping` on the backend's
  // ReviewTagController. Public endpoint, no auth required.
  REVIEW_TAGS: '/review-tags',
  // Submits the one-and-only review for a `COMPLETED` move — backend
  // verifies the caller is that move's customer. 409/400 if already
  // reviewed or the move isn't completed yet.
  MOVE_REVIEW: (moveId: string) => `/moves/${moveId}/review`,
  // Paginated, public reviews for a mover's profile (Spring Data `Page<T>`
  // response) — `@GetMapping("/{moverId}/reviews")`.
  MOVER_REVIEWS: (moverId: string) => `/movers/${moverId}/reviews`,
  // Average rating + per-star histogram + top attribute tags for a mover's
  // profile header — `@GetMapping("/{moverId}/rating-summary")`.
  MOVER_RATING_SUMMARY: (moverId: string) => `/movers/${moverId}/rating-summary`,
  // A mover's public profile (company name, self-description, service
  // areas, etc) — `@GetMapping("/{id}")` on the backend's mover
  // controller. Public endpoint, no auth required.
  MOVER_BY_ID: (id: string) => `/movers/${id}`,
} as const;

// Theme colors
export const COLORS = {
  primary: '#007AFF',
  secondary: '#5856D6',
  success: '#34C759',
  warning: '#FF9500',
  error: '#FF3B30',
  background: {
    light: '#FFFFFF',
    dark: '#000000',
  },
  text: {
    light: '#000000',
    dark: '#FFFFFF',
  },
  border: {
    light: '#E5E5E5',
    dark: '#38383A',
  },
} as const;

// Spacing
export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

// Font sizes
export const FONT_SIZES = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 24,
  xxl: 32,
} as const;
