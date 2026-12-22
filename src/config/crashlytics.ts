import { getApp } from '@react-native-firebase/app';
import crashlytics from '@react-native-firebase/crashlytics';

// Firebase is still used for Crashlytics (and, separately, Cloud Messaging —
// see notificationService.ts) even though authentication has moved to AWS
// Cognito/Amplify. Firebase itself is already initialized via
// google-services.json, so this only needs to grab the Crashlytics instance.
export const firebaseCrashlytics = crashlytics(getApp());

export default {
  crashlytics: firebaseCrashlytics,
};
