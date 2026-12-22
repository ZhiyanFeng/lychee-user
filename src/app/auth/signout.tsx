import { ActivityIndicator, View } from 'react-native';

/**
 * Landing route for the OAuth sign-out redirect URI
 * (`lycheemoveuser://auth/signout`, see EXPO_PUBLIC_COGNITO_REDIRECT_SIGN_OUT).
 * Same rationale as `callback.tsx`: without a route registered at this exact
 * path, Expo Router briefly shows the "unmatched route" screen when Cognito
 * redirects back here after revoking tokens. The root layout's auth-state
 * redirect takes over as soon as AuthContext's `signOut()` clears local state.
 */
export default function AuthSignOutScreen() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator size="large" />
    </View>
  );
}
