import React, { useEffect } from 'react';
import { View, StyleSheet, FlatList } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Container, Text } from '../../components/ui';
import { ReviewCard, RatingSummaryBar } from '../../components/reviews';
import { useAppDispatch, useAppSelector } from '../../store';
import {
  fetchMoverReviews,
  fetchRatingSummary,
  selectMoverReviews,
  selectMoverReviewsHasMore,
  selectRatingSummaryForMover,
  selectReviewsLoading,
  selectSummaryLoading,
} from '../../store/slices/reviewSlice';
import { SPACING } from '../../constants';

/** Reviews tab/screen on a mover's public profile — rating summary header
 * (average, histogram, top tags) plus a paginated list of individual
 * reviews. Reached with a `moverId` param (e.g. from the move-details
 * screen's Mover section). */
export default function MoverReviewsScreen() {
  const dispatch = useAppDispatch();
  const { moverId } = useLocalSearchParams<{ moverId: string }>();

  const reviews = useAppSelector(selectMoverReviews(moverId));
  const hasMore = useAppSelector(selectMoverReviewsHasMore(moverId));
  const reviewsLoading = useAppSelector(selectReviewsLoading);
  const summary = useAppSelector(selectRatingSummaryForMover(moverId));
  const summaryLoading = useAppSelector(selectSummaryLoading);

  useEffect(() => {
    if (moverId) {
      dispatch(fetchRatingSummary(moverId));
      if (reviews.length === 0) {
        dispatch(fetchMoverReviews({ moverId, page: 0 }));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, moverId]);

  const loadMore = () => {
    if (moverId && hasMore && !reviewsLoading) {
      dispatch(fetchMoverReviews({ moverId, page: Math.ceil(reviews.length / 20), append: true }));
    }
  };

  if (!moverId) {
    return (
      <Container>
        <View style={styles.centered}>
          <Text variant="body">This mover could no longer be found.</Text>
        </View>
      </Container>
    );
  }

  return (
    <Container>
      <FlatList
        data={reviews}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <ReviewCard review={item} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <RatingSummaryBar summary={summary} loading={summaryLoading} />
          </View>
        }
        ListEmptyComponent={
          !reviewsLoading ? (
            <Text variant="body" style={styles.empty}>
              No reviews yet
            </Text>
          ) : null
        }
        onEndReached={loadMore}
        onEndReachedThreshold={0.4}
        contentContainerStyle={styles.content}
      />
    </Container>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingBottom: SPACING.xl,
  },
  header: {
    marginBottom: SPACING.md,
  },
  empty: {
    textAlign: 'center',
    opacity: 0.6,
    marginTop: SPACING.lg,
  },
});
