import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { apiService } from './api.service';
import { API_ENDPOINTS } from '../constants';

/**
 * Push-notification device-token lifecycle for this app's single backend
 * endpoint pair: `POST /notifications/devices` (register/upsert the
 * caller's current token) and `DELETE /notifications/devices?fcmToken=...`
 * (remove it). The backend derives the `USER` identity from the Firebase ID
 * token that `apiService`'s request interceptor already attaches, so these
 * calls never need to pass a user id themselves.
 *
 * Deliberately uses `Notifications.getDevicePushTokenAsync()` (the native
 * FCM token on Android / APNs token on iOS), NOT `getExpoPushTokenAsync()`
 * — the backend talks to FCM/APNs directly rather than going through
 * Expo's push service.
 */

// Foreground display: without this, Android/iOS swallow a push silently
// while the app is in the foreground. Registered once at module load so any
// screen that imports this file (directly or transitively via the layout)
// gets consistent foreground banner+sound behavior.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export type DevicePlatform = 'ANDROID' | 'IOS';

function getDevicePlatform(): DevicePlatform {
  return Platform.OS === 'ios' ? 'IOS' : 'ANDROID';
}

/**
 * Requests notification permission if not already granted. Returns `false`
 * (and logs) rather than throwing when permission is denied, or when
 * running on a simulator/emulator — physical-device-only limitation of
 * push tokens, not an error condition the caller needs to handle.
 */
async function ensurePermission(): Promise<boolean> {
  if (!Device.isDevice) {
    console.log('[notificationService] Skipping push setup: simulator/emulator has no push token support.');
    return false;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    console.log('[notificationService] Notification permission not granted; skipping push token registration.');
    return false;
  }

  return true;
}

/**
 * Fetches the native device push token (FCM on Android, APNs on iOS).
 * Returns `null` on simulators/emulators, when permission is denied, or if
 * the native call itself fails (e.g. no network/Google Play Services) —
 * all logged, none thrown, so callers can treat "no token" as a normal,
 * silently-skippable outcome rather than an error to surface to the user.
 */
export async function getDevicePushToken(): Promise<string | null> {
  try {
    const hasPermission = await ensurePermission();
    if (!hasPermission) return null;

    const { data: token } = await Notifications.getDevicePushTokenAsync();
    return token;
  } catch (error) {
    console.log('[notificationService] Failed to get device push token:', error);
    return null;
  }
}

/**
 * Registers (or re-registers/upserts) this device's current push token with
 * the backend. Safe to call on every login/app-start — the backend upserts
 * by token, so a repeat call is a no-op. Swallows and logs errors so a
 * failed registration never blocks sign-in or app startup.
 */
export async function registerPushToken(): Promise<void> {
  try {
    const token = await getDevicePushToken();
    if (!token) return;

    await apiService.post(API_ENDPOINTS.NOTIFICATION_DEVICES, {
      fcmToken: token,
      platform: getDevicePlatform(),
    });
    console.log('[notificationService] Registered push token.');
  } catch (error) {
    console.log('[notificationService] Failed to register push token:', error);
  }
}

/**
 * Removes this device's current push token from the backend. Must be
 * called BEFORE clearing the Firebase Auth session (so `apiService` still
 * has a valid ID token to attach as the Bearer credential) — otherwise the
 * DELETE request is unauthenticated and the token lingers server-side,
 * continuing to receive alerts for an account no longer signed in here.
 */
export async function unregisterPushToken(): Promise<void> {
  try {
    const token = await getDevicePushToken();
    if (!token) return;

    await apiService.delete(API_ENDPOINTS.NOTIFICATION_DEVICES, {
      params: { fcmToken: token },
    });
    console.log('[notificationService] Unregistered push token.');
  } catch (error) {
    console.log('[notificationService] Failed to unregister push token:', error);
  }
}

/**
 * Subscribes to OS-level device token rotation (can happen at any time in
 * the background per Apple/Google's docs, independent of app launches) and
 * re-registers the new token with the backend so delivery doesn't silently
 * stop. Returns the subscription so the caller (app/_layout.tsx) can remove
 * it on unmount; intended to be active only while a user is signed in.
 */
export function addPushTokenRotationListener(
  onTokenChange?: (token: string) => void
): Notifications.Subscription {
  return Notifications.addPushTokenListener((devicePushToken) => {
    console.log('[notificationService] Device push token rotated; re-registering.');
    const token = devicePushToken.data;
    apiService
      .post(API_ENDPOINTS.NOTIFICATION_DEVICES, {
        fcmToken: token,
        platform: getDevicePlatform(),
      })
      .then(() => onTokenChange?.(token))
      .catch((error) => {
        console.log('[notificationService] Failed to re-register rotated push token:', error);
      });
  });
}
