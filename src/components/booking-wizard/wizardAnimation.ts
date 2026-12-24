import { LayoutAnimation, Platform, UIManager } from 'react-native';

// LayoutAnimation on Android requires this experimental flag (a no-op, and
// safe to call repeatedly, on iOS/Fabric where it's already enabled or
// doesn't apply). Guarded by a feature check since the API is being phased
// out on the New Architecture and may not exist on every RN version.
// Shared by both booking wizards (`BookingFlow` and
// `SmallMovingWizardScreen`) so it's only ever set up once.
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

/** Schedules the next layout-affecting state update to animate in/out smoothly. */
export function animateNextLayout() {
  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
}
