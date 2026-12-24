import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text, PillGroup } from '../../ui';
import { useTheme } from '../../../hooks';
import { SPACING } from '../../../constants';

// Small Moving only ever submits `roomsToMove` as 0 or 1 — any other value
// is a 400 from the backend for this service. Exported so
// `Step4ReviewSubmit` can map the stored number back to the same label
// without duplicating this list.
export const SMALL_MOVING_ROOMS_TO_MOVE_OPTIONS: { label: string; value: number }[] = [
  { label: 'Few Specific Items', value: 0 },
  { label: 'Single Room / Dorm', value: 1 },
];

interface Step1MoveTypeProps {
  value: number | null;
  onSelectRoomsToMove: (value: number) => void;
}

/**
 * Step 1 of `SmallMovingWizardScreen`: lets the customer pick what kind of
 * small move this is — directly the RFQ-level `roomsToMove` field (not a
 * per-address property type). Only offers the two values the backend
 * accepts for the Small Moving service (0 = few specific items, 1 = single
 * room/dorm), so the UI can't produce an invalid value by construction.
 */
export function Step1MoveType({ value, onSelectRoomsToMove }: Step1MoveTypeProps) {
  const { colors } = useTheme();

  return (
    <View>
      <Text variant="body" style={[styles.helperText, { color: colors.text }]}>
        What are you moving? This helps us tailor the rest of your request.
      </Text>
      <PillGroup
        options={SMALL_MOVING_ROOMS_TO_MOVE_OPTIONS}
        value={value}
        onChange={onSelectRoomsToMove}
        optionsDirection="column"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  helperText: {
    marginBottom: SPACING.md,
    opacity: 0.8,
  },
});
