import React, { useCallback, useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Container } from '../../components/ui';
import { useColors } from '../../hooks/useColors';
import { useAppDispatch, useAppSelector } from '../../store';
import { spacing } from '../../../themes';
import {
  HomeHeader,
  HelpSupportModal,
  QuickActions,
  MovingDayCard,
  UpcomingMoveCard,
  OpenRequestsSection,
  OnboardingCard,
} from '../../components/home';
import {
  selectTodaysConfirmedMove,
  selectUpcomingConfirmedMove,
  selectBiddingRequests,
  selectOpenRequestsLoading,
  OpenRequest,
} from '../../store/slices/openRequestSlice';
import { fetchBidsForRfq } from '../../store/slices/bidSlice';

export default function HomeScreen() {
  const router = useRouter();
  const colors = useColors();
  const dispatch = useAppDispatch();
  const [helpVisible, setHelpVisible] = useState(false);

  const todaysMove = useAppSelector(selectTodaysConfirmedMove);
  const upcomingMove = useAppSelector(selectUpcomingConfirmedMove);
  const biddingRequests = useAppSelector(selectBiddingRequests);
  const openRequestsLoading = useAppSelector(selectOpenRequestsLoading);

  // `bidSlice.byRfqId` is otherwise only populated by the Live Bidding Feed
  // screen's own fetch (open-request-feed.tsx) — without this, a card here
  // kept showing "OPEN"/"Waiting for bids" even after a mover placed a bid,
  // until the user opened that specific request's feed once (which warmed
  // the cache) and came back. Refetching every open/bidding request's bids
  // whenever Home regains focus (cold mount, tab switch, or returning from
  // a push-notification deep link) keeps the "Review N Bid(s)" CTA/count
  // accurate without requiring that manual round-trip.
  useFocusEffect(
    useCallback(() => {
      biddingRequests.forEach((rfq) => {
        dispatch(fetchBidsForRfq(rfq.id));
      });
    }, [dispatch, biddingRequests])
  );

  // Sends the user to pick a service on Explore first, rather than
  // straight into the wizard — Explore's own service-tile handler resets
  // the draft and starts the wizard at Step 1 (see `explore.tsx`).
  const handleNewBooking = () => {
    router.push('/(app)/explore');
  };

  const handleOpenMoveDetails = (rfq: OpenRequest) => {
    router.push({ pathname: '/(app)/move-details', params: { rfqId: rfq.id } });
  };

  const handleOpenRequestFeed = (rfq: OpenRequest) => {
    router.push({ pathname: '/(app)/open-request-feed', params: { rfqId: rfq.id } });
  };

  const handleMessageMover = () => {
    router.push('/(app)/chat');
  };

  // Still resolving whether any active/confirmed RFQs exist — avoid
  // flashing the "idle user" onboarding card first.
  const hasAnyActivity = Boolean(todaysMove) || Boolean(upcomingMove) || biddingRequests.length > 0;
  const stillLoading = openRequestsLoading && !hasAnyActivity;
  const isIdle = !stillLoading && !hasAnyActivity;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar style="dark" backgroundColor="#F1F5F9" />
      <Container style={styles.container}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          <HomeHeader
            onPressHelp={() => setHelpVisible(true)}
            onPressNotifications={() => router.push('/(app)/notifications')}
          />

          <QuickActions onPressNewBooking={handleNewBooking} onPressChat={handleMessageMover} />

          <View style={styles.feedSection}>
            {stillLoading ? (
              <View style={styles.centered}>
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : (
              <>
                {todaysMove ? (
                  <MovingDayCard
                    rfq={todaysMove}
                    onPress={() => handleOpenMoveDetails(todaysMove)}
                    onMessage={handleMessageMover}
                  />
                ) : null}

                {!todaysMove && upcomingMove ? (
                  <UpcomingMoveCard
                    rfq={upcomingMove}
                    onPress={() => handleOpenMoveDetails(upcomingMove)}
                  />
                ) : null}

                <OpenRequestsSection
                  requests={biddingRequests}
                  onPressRequest={handleOpenRequestFeed}
                />

                {isIdle ? <OnboardingCard onPressGetQuotes={handleNewBooking} /> : null}
              </>
            )}
          </View>
        </ScrollView>

        <HelpSupportModal visible={helpVisible} onClose={() => setHelpVisible(false)} />
      </Container>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F1F5F9',
  },
  container: {
    padding: 0,
    backgroundColor: '#F1F5F9',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 12,
    paddingBottom: spacing.xl,
    paddingHorizontal: spacing.md,
    gap: 16,
  },
  feedSection: {
    gap: 16,
  },
  centered: {
    paddingVertical: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
