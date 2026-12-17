import React, { useState } from 'react';
import { View, StyleSheet, FlatList } from 'react-native';
import { useRouter } from 'expo-router';
import { Container, Text } from '../../components/ui';
import {
  BookingsTabBar,
  BookingsSegment,
  UpcomingBookingCard,
  UpcomingEmptyState,
  HistoryEmptyState,
} from '../../components/bookings';
import { useAppSelector } from '../../store';
import {
  selectConfirmedBookings,
  selectOpenRequestsLoading,
  OpenRequest,
} from '../../store/slices/openRequestSlice';
import { SPACING } from '../../constants';

/**
 * Bookings tab root: a 2-segment `Upcoming`/`History` toggle.
 *   - `Upcoming` -> every `CONFIRMED` RFQ (today or future), rendered as
 *     `UpcomingBookingCard`s with the accepted-bid mover summary.
 *   - `History` -> always empty right now; there's no backend endpoint
 *     for completed/cancelled/expired moves yet (see `HistoryEmptyState`).
 *
 * The in-progress "out for bids" flow (OPEN/BIDDING RFQs) now lives on the
 * Home tab's "Open Requests" section + `/(app)/open-request-feed`, so this
 * screen no longer doubles as the live-bidding view.
 */
export default function BookingsScreen() {
  const router = useRouter();
  const [segment, setSegment] = useState<BookingsSegment>('upcoming');

  const confirmedBookings = useAppSelector(selectConfirmedBookings);
  const openRequestsLoading = useAppSelector(selectOpenRequestsLoading);

  const handleCreateBooking = () => {
    router.push('/(app)/explore');
  };

  const handleMessageMover = () => {
    router.push('/(app)/chat');
  };

  const handleViewDetails = (rfq: OpenRequest) => {
    router.push({ pathname: '/(app)/move-details', params: { rfqId: rfq.id } });
  };

  if (openRequestsLoading && confirmedBookings.length === 0) {
    return null;
  }

  return (
    <Container>
      <View style={styles.header}>
        <Text variant="title">My Bookings</Text>
      </View>

      <BookingsTabBar
        segment={segment}
        onChange={setSegment}
        upcomingCount={confirmedBookings.length}
      />

      {segment === 'upcoming' ? (
        confirmedBookings.length === 0 ? (
          <UpcomingEmptyState onCreateBooking={handleCreateBooking} />
        ) : (
          <FlatList
            data={confirmedBookings}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => (
              <UpcomingBookingCard
                rfq={item}
                onMessage={handleMessageMover}
                onViewDetails={() => handleViewDetails(item)}
              />
            )}
          />
        )
      ) : (
        <HistoryEmptyState />
      )}
    </Container>
  );
}

const styles = StyleSheet.create({
  header: {
    marginBottom: SPACING.md,
  },
  listContent: {
    gap: SPACING.md,
    paddingVertical: SPACING.md,
    paddingBottom: SPACING.xl,
  },
});
