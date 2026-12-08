import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useAuth } from '../contexts';

export default function Index() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading) return;

    // Both authenticated users and guests land on `/(app)` — guests can
    // browse (e.g. the Small Moving wizard) without signing in first, and
    // are only gated at specific in-app actions (like RFQ submission) that
    // explicitly require an account. There's no reactive auth guard
    // elsewhere in the tree, so this redirect only runs once on cold start.
    router.replace('/(app)');
  }, [user, loading]);

  // Show loading screen while checking auth status
  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color="#007AFF" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
});
