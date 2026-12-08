import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import {
  FirebaseAuthTypes,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithCredential,
  signOut as firebaseSignOut,
  sendPasswordResetEmail,
  getIdToken,
} from '@react-native-firebase/auth';
import { firebaseAuth, GoogleAuthProvider } from '../config/firebase';
import { signIn as credentialManagerSignIn, GoogleCredential } from 'react-native-credentials-manager';
import { GOOGLE_WEB_CLIENT_ID } from '../constants';
import { unregisterPushToken } from '../services/notificationService';

interface AuthContextType {
  user: FirebaseAuthTypes.User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<FirebaseAuthTypes.User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Listen for authentication state changes
    const unsubscribe = onAuthStateChanged(firebaseAuth, (user) => {
      setUser(user);
      setLoading(false);
    });

    // Cleanup subscription on unmount
    return unsubscribe;
  }, []);

  const signIn = async (email: string, password: string) => {
    try {
      await signInWithEmailAndPassword(firebaseAuth, email, password);
    } catch (error: any) {
      throw new Error(error.message || 'Failed to sign in');
    }
  };

  const signUp = async (email: string, password: string) => {
    try {
      await createUserWithEmailAndPassword(firebaseAuth, email, password);
    } catch (error: any) {
      throw new Error(error.message || 'Failed to create account');
    }
  };

  const signInWithGoogle = async () => {
    try {
      console.log('[GoogleSignIn] starting credential manager sign-in...');
      const credential = (await credentialManagerSignIn(['google-signin'], {
        googleSignIn: {
          serverClientId: GOOGLE_WEB_CLIENT_ID,
          autoSelectEnabled: true,
          filterByAuthorizedAccounts: false, // show all Google accounts, not just previously-used ones
        },
      })) as GoogleCredential;
      console.log('[GoogleSignIn] credential manager returned:', JSON.stringify(credential));

      if (!credential?.idToken) {
        throw new Error('No ID token returned from Google Sign-In');
      }

      const googleCredential = GoogleAuthProvider.credential(credential.idToken);
      console.log('[GoogleSignIn] exchanging idToken with Firebase...');
      const userCredential = await signInWithCredential(firebaseAuth, googleCredential);
      console.log('[GoogleSignIn] Firebase sign-in succeeded, uid:', userCredential.user.uid);

      const token = await getIdToken(userCredential.user);
      console.log("--- COPY THIS FOR POSTMAN ---");
      console.log(token);
      console.log("-----------------------------");
    } catch (error: any) {
      // Log the full error (code + native detail), not just .message — Android
      // exceptions (NoCredentialException, ApiException, etc.) and Firebase
      // Auth errors both carry a diagnostic `.code` that's far more useful
      // than the message string alone when narrowing down where this failed
      // (Credential Manager picker vs. Firebase token exchange).
      console.log('[GoogleSignIn] ERROR code:', error?.code, 'message:', error?.message);
      console.log(
        '[GoogleSignIn] full error:',
        JSON.stringify(error, Object.getOwnPropertyNames(error))
      );
      throw new Error(error.message || 'Failed to sign in with Google');
    }
  };

  const signOut = async () => {
    try {
      // Must happen BEFORE firebaseSignOut(firebaseAuth) — the DELETE request this
      // makes needs a still-valid Firebase ID token (attached by
      // apiService's request interceptor) to identify which device/user's
      // token to remove. Swallows its own errors internally, so it never
      // blocks sign-out.
      await unregisterPushToken();
      await firebaseSignOut(firebaseAuth);
    } catch (error: any) {
      throw new Error(error.message || 'Failed to sign out');
    }
  };

  const resetPassword = async (email: string) => {
    try {
      await sendPasswordResetEmail(firebaseAuth, email);
    } catch (error: any) {
      throw new Error(error.message || 'Failed to send password reset email');
    }
  };

  const value: AuthContextType = {
    user,
    loading,
    signIn,
    signUp,
    signInWithGoogle,
    signOut,
    resetPassword,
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
