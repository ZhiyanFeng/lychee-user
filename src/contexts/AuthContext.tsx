import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import {
  getCurrentUser,
  fetchUserAttributes,
  signInWithRedirect,
  signOut as amplifySignOut,
} from 'aws-amplify/auth';
import { Hub } from 'aws-amplify/utils';
import '../config/amplify';
import { unregisterPushToken } from '../services/notificationService';

/**
 * Minimal, Cognito-derived user shape consumed throughout the app. Replaces
 * Firebase's `FirebaseAuthTypes.User` — `email`/`name` come from the user
 * pool's standard attributes (via `fetchUserAttributes()`), not from
 * `getCurrentUser()` itself, which only returns `userId`/`username`.
 */
export interface AppUser {
  userId: string;
  username: string;
  email?: string;
  displayName?: string;
}

interface AuthContextType {
  user: AppUser | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

async function loadCurrentUser(): Promise<AppUser | null> {
  try {
    const { userId, username } = await getCurrentUser();
    const attributes = await fetchUserAttributes().catch(() => ({} as Record<string, string | undefined>));
    return {
      userId,
      username,
      email: attributes.email,
      displayName: attributes.name,
    };
  } catch {
    // No authenticated session — mirrors Firebase's onAuthStateChanged(null).
    return null;
  }
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Resolve whatever session is already persisted (cold start) before
    // subscribing to live auth events.
    loadCurrentUser().then((resolved) => {
      setUser(resolved);
      setLoading(false);
    });

    // Replaces Firebase's onAuthStateChanged — Amplify broadcasts auth
    // lifecycle events (including the Cognito Hosted UI/Google OAuth
    // redirect completing) on the 'auth' Hub channel instead.
    const unsubscribe = Hub.listen('auth', ({ payload }) => {
      switch (payload.event) {
        case 'signedIn':
        case 'signInWithRedirect':
          loadCurrentUser().then(setUser);
          break;
        case 'signedOut':
          setUser(null);
          break;
        case 'signInWithRedirect_failure':
          console.log('[Auth] signInWithRedirect failed:', payload.data);
          break;
        case 'tokenRefresh_failure':
          console.log('[Auth] token refresh failed:', payload.data);
          break;
      }
    });

    return unsubscribe;
  }, []);

  const signInWithGoogle = async () => {
    try {
      // Opens the Cognito Hosted UI for Google via a federated OAuth
      // redirect. @aws-amplify/rtn-web-browser (installed alongside
      // aws-amplify) supplies the native `urlOpener` and automatically
      // captures the deep-link callback into this app's registered
      // redirectSignIn URL — completion is reported via the Hub 'auth'
      // listener above ('signInWithRedirect' / 'signInWithRedirect_failure'),
      // not a resolved promise here.
      await signInWithRedirect({ provider: 'Google' });
    } catch (error: any) {
      console.log('[GoogleSignIn] ERROR:', error?.message, error);
      throw new Error(error.message || 'Failed to sign in with Google');
    }
  };

  const signOut = async () => {
    // Must happen BEFORE amplifySignOut() — the DELETE request this makes
    // needs a still-valid Cognito access token (attached by apiService's
    // request interceptor) to identify which device/user's token to
    // remove. Swallows its own errors internally, so it never blocks
    // sign-out.
    await unregisterPushToken();

    try {
      await amplifySignOut();
    } catch (error: any) {
      // Unlike Firebase's signOut() (always purely local), Amplify's
      // signOut() also calls Cognito to revoke the token and can reject
      // (e.g. no network, or the refresh token already expired/was
      // invalidated server-side). Log it for diagnostics, but don't block
      // the user from being signed out locally — there's nothing useful
      // left to retry, and leaving `user` populated would strand them on
      // an authenticated screen with a dead session.
      console.log('[Auth] amplifySignOut error (clearing local session anyway):', error?.name, error?.message, error);
    } finally {
      setUser(null);
    }
  };

  const value: AuthContextType = {
    user,
    loading,
    signInWithGoogle,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
