import { Amplify } from 'aws-amplify';

// Cognito User Pool + Hosted UI (OAuth) configuration, sourced entirely from
// build-time env vars (Expo inlines anything prefixed `EXPO_PUBLIC_` — see
// .env.example). Deliberately contains no client secret: this is a public,
// native "SPA" app client in Cognito (no client secret generated), which is
// the only app client type safe to ship inside a mobile bundle.
const userPoolId = process.env.EXPO_PUBLIC_COGNITO_USER_POOL_ID ?? '';
const userPoolClientId = process.env.EXPO_PUBLIC_COGNITO_USER_POOL_CLIENT_ID ?? '';
const cognitoDomain = process.env.EXPO_PUBLIC_COGNITO_DOMAIN ?? '';
const redirectSignIn = (process.env.EXPO_PUBLIC_COGNITO_REDIRECT_SIGN_IN ?? '').split(',').filter(Boolean);
const redirectSignOut = (process.env.EXPO_PUBLIC_COGNITO_REDIRECT_SIGN_OUT ?? '').split(',').filter(Boolean);

Amplify.configure({
  Auth: {
    Cognito: {
      userPoolId,
      userPoolClientId,
      loginWith: {
        oauth: {
          domain: cognitoDomain,
          scopes: ['openid', 'email', 'profile'],
          redirectSignIn,
          redirectSignOut,
          responseType: 'code',
        },
      },
    },
  },
});

export default Amplify;
