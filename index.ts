// Amplify/Cognito (via aws-amplify) needs a crypto-secure RNG and a WHATWG
// URL implementation, neither of which React Native provides natively —
// these two must be imported before any Amplify code runs anywhere in the
// app, hence their place at the very top of the entry point.
import 'react-native-get-random-values';
import 'react-native-url-polyfill/auto';

// Must run before any other module calls an aws-amplify/auth function
// (e.g. api.service.ts's fetchAuthSession) — Amplify.configure() has to
// execute exactly once, as early as possible.
import './src/config/amplify';

// Reactotron must run before the Redux store (src/store/index.ts) and any
// Amplify/service calls are created — otherwise early actions/network
// requests would happen before the enhancer/logger is attached. Dev-only,
// no-ops out entirely in prod.
if (__DEV__) {
  require('./src/config/reactotron');
}

import 'expo-router/entry';
