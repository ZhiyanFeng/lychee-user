import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Container, Text, Button, Input } from '../../components/ui';
import { StarRating, ReviewTagPicker } from '../../components/reviews';
import { useAppDispatch, useAppSelector } from '../../store';
import {
  fetchReviewTags,
  selectReviewTags,
  submitReview,
  selectReviewSubmitting,
  selectReviewSubmitError,
  clearSubmitError,
} from '../../store/slices/reviewSlice';
import { SPACING } from '../../constants';

/**
 * "Rate your move" screen — reached once a move's status is `COMPLETED`
 * (e.g. a push notification or a CTA on the move-details screen). Expects
 * a `moveId` param matching the backend's `moves.id` (the verified-review
 * target), NOT an `rfqId` — see `moveId` usage note on the "Rate your
 * move" CTA in `move-details.tsx` for why these aren't interchangeable
 * yet.
 */
export default function RateMoveScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { moveId } = useLocalSearchParams<{ moveId: string }>();

  const tags = useAppSelector(selectReviewTags);
  const submitting = useAppSelector(selectReviewSubmitting);
  const submitError = useAppSelector(selectReviewSubmitError);

  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);

  useEffect(() => {
    if (tags.length === 0) {
      dispatch(fetchReviewTags());
    }
  }, [dispatch, tags.length]);

  useEffect(() => {
    return () => {
      dispatch(clearSubmitError());
    };
  }, [dispatch]);

  const handleSubmit = async () => {
    if (!moveId || rating === 0) return;

    const result = await dispatch(
      submitReview({
        moveId,
        payload: { rating, comment: comment.trim() || undefined, tagCodes: selectedCodes },
      })
    );

    if (submitReview.fulfilled.match(result)) {
      Alert.alert('Thanks for your feedback!', undefined, [
        { text: 'OK', onPress: () => router.back() },
      ]);
    }
  };

  if (!moveId) {
    return (
      <Container>
        <View style={styles.centered}>
          <Text variant="body">This move could no longer be found.</Text>
        </View>
      </Container>
    );
  }

  return (
    <Container>
      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="title">Rate your move</Text>
        <Text variant="body" style={{ opacity: 0.7 }}>
          How did it go with your mover?
        </Text>

        <View style={styles.starsSection}>
          <StarRating rating={rating} onChange={setRating} size={40} />
        </View>

        {tags.length > 0 && (
          <View style={styles.section}>
            <Text variant="caption" style={styles.sectionLabel}>
              WHAT STOOD OUT?
            </Text>
            <ReviewTagPicker tags={tags} selectedCodes={selectedCodes} onChange={setSelectedCodes} />
          </View>
        )}

        <View style={styles.section}>
          <Text variant="caption" style={styles.sectionLabel}>
            COMMENTS (OPTIONAL)
          </Text>
          <Input
            value={comment}
            onChangeText={setComment}
            placeholder="Share any details about your move…"
            multiline
            numberOfLines={4}
            style={styles.commentInput}
          />
        </View>

        {submitError && (
          <Text variant="caption" style={styles.errorText}>
            {submitError}
          </Text>
        )}

        <Button
          title="Submit Review"
          onPress={handleSubmit}
          disabled={rating === 0}
          loading={submitting}
          style={styles.submitButton}
        />
      </ScrollView>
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
    gap: SPACING.sm,
    paddingBottom: SPACING.xl,
  },
  starsSection: {
    alignItems: 'center',
    marginVertical: SPACING.md,
  },
  section: {
    marginTop: SPACING.md,
  },
  sectionLabel: {
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: SPACING.xs,
    opacity: 0.6,
  },
  commentBox: {
    minHeight: 80,
  },
  commentInput: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  errorText: {
    color: '#B91C1C',
    marginTop: SPACING.sm,
  },
  submitButton: {
    marginTop: SPACING.lg,
  },
});
