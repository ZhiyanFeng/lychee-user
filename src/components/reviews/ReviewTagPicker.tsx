import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { Text } from '../ui';
import { useTheme } from '../../hooks';
import { SPACING, FONT_SIZES } from '../../constants';
import type { ReviewTag } from '../../types';

interface ReviewTagPickerProps {
  tags: ReviewTag[];
  /** Selected tag `code`s — multi-select, so an array rather than `PillGroup`'s single `value`. */
  selectedCodes: string[];
  onChange: (codes: string[]) => void;
}

/**
 * Multi-select chip picker for a review's attribute tags (e.g. "On Time",
 * "Damaged Item"). Not built on top of `PillGroup` since that component is
 * strictly single-select (`value: T | null`) — tags are many-select here,
 * and POSITIVE/NEGATIVE tags get distinct coloring so a customer can't
 * accidentally read a negative tag as a compliment.
 */
export function ReviewTagPicker({ tags, selectedCodes, onChange }: ReviewTagPickerProps) {
  const { colors } = useTheme();

  const toggle = (code: string) => {
    onChange(
      selectedCodes.includes(code)
        ? selectedCodes.filter((c) => c !== code)
        : [...selectedCodes, code]
    );
  };

  return (
    <View style={styles.row}>
      {tags.map((tag) => {
        const selected = selectedCodes.includes(tag.code);
        const accent = tag.sentiment === 'NEGATIVE' ? colors.error : colors.success;
        return (
          <Pressable
            key={tag.code}
            onPress={() => toggle(tag.code)}
            hitSlop={4}
            style={[
              styles.chip,
              { borderColor: selected ? accent : colors.border },
              selected && { backgroundColor: accent + '1A' },
            ]}
          >
            <Text style={[styles.chipText, { color: selected ? accent : colors.text }]}>
              {tag.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 20,
    paddingVertical: SPACING.xs + 2,
    paddingHorizontal: SPACING.md,
  },
  chipText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
  },
});
