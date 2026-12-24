import { Platform } from 'react-native';
import Constants from 'expo-constants';

/**
 * Shared "app identity" headers Google's REST APIs (Places API (New),
 * Routes API, etc.) honor to enforce an API key's "Application
 * restrictions: Android apps/iOS apps" setting — since these are plain
 * HTTP requests (not routed through a native Android/iOS SDK), Google
 * can't infer the calling app's package/cert or bundle id on its own.
 * See https://developers.google.com/maps/api-security-best-practices.
 *
 * Any REST call made with a key restricted this way (Console: Credentials
 * > this key > Application restrictions > "Android apps" -> package
 * `com.lycheemove.user` + this SHA-1) MUST attach these headers or every
 * request fails with "Permission denied on the service", even once the
 * target API itself is enabled.
 */

// SHA-1 of android/app/debug.keystore (androiddebugkey alias), used for both
// debug AND release builds per android/app/build.gradle's signing config.
// Recompute via:
//   keytool -list -v -keystore android/app/debug.keystore \
//     -alias androiddebugkey -storepass android -keypass android
const ANDROID_PACKAGE_NAME = 'com.lycheemove.user';
const ANDROID_CERT_SHA1 = '5E8F16062EA3CD2C4A0D547876BAA6F38CABF625';

export function getGoogleApiAppIdentityHeaders(): Record<string, string> {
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
