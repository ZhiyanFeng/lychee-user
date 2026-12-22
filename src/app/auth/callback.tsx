import { ActivityIndicator, View } from 'react-native';

/**
 * Landing route for the OAuth redirect URI (`lycheemoveuser://auth/callback`,
 * see EXPO_PUBLIC_COGNITO_REDIRECT_SIGN_IN). Expo Router matches incoming
 * deep links to a route by path, and without a route registered at this
 * exact path it briefly renders the "unmatched route" screen while Amplify's
 * `Hub.listen('auth', ...)` (see AuthContext) finishes exchanging the code
 * for tokens. This screen just bridges that gap with a spinner — the root
 * layout's auth-state redirect (home vs. login) takes over once the
 * `signInWithRedirect` Hub event fires.
 */
export default function AuthCallbackScreen() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator size="large" />
    </View>
  );
}
