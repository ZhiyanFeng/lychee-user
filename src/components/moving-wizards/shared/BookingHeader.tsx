import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../../hooks';
import { SPACING, FONT_SIZES } from '../../../constants';

interface BookingHeaderProps {
  /** Concise screen title, e.g. "Pickup & Route". */
  title: string;
  step: number;
  totalSteps: number;
  /** Steps back one form step, or exits to Home on Step 1. Never destructive
   *  — whatever's entered so far is auto-persisted on unmount, so this is
   *  always safe to tap without a confirmation prompt. */
  onBack: () => void;
  /** Cancels the whole booking flow outright. Callers are expected to
   *  gate this behind a "Discard booking?" confirmation themselves once
   *  the draft is dirty — see `BookingFlow.handleClose` — this component
   *  only renders the button. */
  onClose: () => void;
}

/**
 * Unified wizard header — "Option B" 3-slot layout: a left back arrow, a
 * centered step title, and an isolated close (✕) button on the right with
 * its own comfortable touch target, so "step back" and "cancel the whole
 * flow" are two visually and behaviorally distinct controls (previously
 * conflated into a single back arrow + step badge). A full-width accent
 * progress bar renders directly underneath, with a right-aligned
 * "Step X of Y" caption below that.
 *
 * Rendered inline in each step's scroll content (not the native Stack
 * header) so the back chevron can step backward through the form without
 * a second, native back control also appearing on screen.
 */
export function BookingHeader({ title, step, totalSteps, onBack, onClose }: BookingHeaderProps) {
  const { colors } = useTheme();
  const progress = Math.min(1, Math.max(0, step / totalSteps));

  return (
    <View style={styles.headerContainer}>
      <View style={styles.topRow}>
        <Pressable onPress={onBack} hitSlop={12} style={styles.iconButton}>
          <Feather name="arrow-left" size={24} color={colors.text} />
        </Pressable>

        <Text
          style={[styles.headerTitle, { color: colors.text }]}
          numberOfLines={1}
          ellipsizeMode="tail"
        >
          {title}
        </Text>

        <Pressable onPress={onClose} hitSlop={8} style={styles.iconButton}>
          <Feather name="x" size={22} color={colors.text} />
        </Pressable>
      </View>

      <View style={[styles.progressBarTrack, { backgroundColor: colors.border }]}>
        <View
          style={[
            styles.progressBarFill,
            { backgroundColor: colors.primary, width: `${progress * 100}%` },
          ]}
        />
      </View>

      <Text style={[styles.stepCaption, { color: colors.text }]}>
        Step {step} of {totalSteps}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    paddingBottom: SPACING.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  // Both side slots are fixed/equal-ish width so the centered title's
  // midpoint lines up with the row's midpoint rather than drifting toward
  // whichever side has a wider control.
  iconButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
  },
  progressBarTrack: {
    height: 3,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
  },
  stepCaption: {
    marginTop: SPACING.xs,
    textAlign: 'right',
    fontSize: FONT_SIZES.xs,
    opacity: 0.6,
  },
});
