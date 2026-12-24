import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Modal,
  ScrollView,
} from 'react-native';
import { useTheme } from '../../hooks';
import { SPACING, FONT_SIZES } from '../../constants';

/**
 * Minimal shape this component needs from a property type — matches (but
 * doesn't require the full) `PropertyType` from `rfqLookupsSlice`, so
 * callers can pass those objects straight through. Unlike the old
 * `MoveScope` catalog this replaces, the new `propertyTypes` lookup is a
 * small flat list (House/Townhouse/Apartment/Basement/Storage Unit) with
 * no `category`/`sectionName` grouping, so the picker below is a single
 * pill grid rather than category tabs + grouped sections.
 */
export interface PropertyTypeOption {
  id: number;
  slug: string;
  displayName: string;
  baseCubicFeet?: number;
  askElevator: boolean;
  displayOrder?: number;
  isActive?: boolean;
}

interface PropertyTypeSelectorProps {
  /** Label rendered above the trigger, mirroring Input's own label. */
  label?: string;
  /** Full flat list of selectable property types. */
  options: PropertyTypeOption[];
  value: PropertyTypeOption | null;
  /** Invoked with the tapped option once the user picks a pill; the sheet closes right after. */
  onSelectPropertyType: (option: PropertyTypeOption) => void;
  placeholder?: string;
  /**
   * Renders the trigger as a plain, non-pressable summary (muted
   * background, no chevron, no modal) instead of an interactive dropdown —
   * kept for parity with the previous selector in case a future flow
   * needs to lock the property type in as read-only.
   */
  readOnly?: boolean;
  /**
   * Renders the trigger as a small inline chip ("Townhouse ▾") suitable
   * for sitting to the right of a row label, instead of the default
   * full-width dropdown-style trigger with its own label row above —
   * used by `<Locations />`'s "Pickup/Drop-off Property Type" row.
   */
  compact?: boolean;
  /**
   * Color overrides for callers that need to match a specific screen's
   * pixel-mandated palette rather than the app theme's default colors.
   * Omit to keep the theme-driven defaults.
   */
  borderColor?: string;
  backgroundColor?: string;
}

/**
 * Formats a property type as its plain display name, e.g. "Apartment".
 * Shared by this component's own trigger summary text and anywhere else
 * (e.g. the booking wizard's review step) that needs the same label.
 */
export function formatPropertyTypeLabel(option: PropertyTypeOption | null | undefined): string {
  if (!option) return '';
  return option.displayName;
}

/**
 * Single summary trigger ("Apartment" / placeholder) that opens a
 * bottom-sheet-style modal with a flat pill grid for picking a property
 * type:
 *
 *   ┌──────────────────────────────────────────┐
 *   │ Select Property Type                  ✕ │
 *   ├──────────────────────────────────────────┤
 *   │ [House] [Townhouse] [Apartment]           │
 *   │ [Basement] [Storage Unit]                 │
 *   └──────────────────────────────────────────┘
 *
 * Built on the built-in `Modal` (transparent + slide-up) rather than a
 * dedicated bottom-sheet library, since none is installed in this project
 * and this UI doesn't need drag-to-dismiss/snap-point behavior.
 */
export const PropertyTypeSelector: React.FC<PropertyTypeSelectorProps> = ({
  label,
  options,
  value,
  onSelectPropertyType,
  placeholder = 'Select a property type',
  readOnly = false,
  compact = false,
  borderColor,
  backgroundColor,
}) => {
  const { colors } = useTheme();
  const resolvedBorderColor = borderColor ?? colors.border;
  const resolvedBackgroundColor = backgroundColor ?? colors.background;
  const [visible, setVisible] = useState(false);

  const summaryText = value ? formatPropertyTypeLabel(value) : placeholder;

  const handleOpen = () => setVisible(true);
  const handleClose = () => setVisible(false);
  const handleSelect = (option: PropertyTypeOption) => {
    onSelectPropertyType(option);
    setVisible(false);
  };

  return (
    <View style={[styles.container, compact && styles.compactContainer]}>
      {label && <Text style={[styles.label, { color: colors.text }]}>{label}</Text>}
      <Pressable
        onPress={readOnly ? undefined : handleOpen}
        disabled={readOnly}
        style={[
          styles.trigger,
          { borderColor: resolvedBorderColor, backgroundColor: resolvedBackgroundColor },
          compact && styles.compactTrigger,
          readOnly && { backgroundColor: colors.border + '26' },
        ]}
      >
        <Text
          style={[styles.triggerText, compact && styles.compactTriggerText, { color: value ? colors.text : colors.border }]}
          numberOfLines={1}
        >
          {summaryText}
        </Text>
        {!readOnly && <Text style={{ color: colors.text }}>▼</Text>}
      </Pressable>

      <Modal visible={visible && !readOnly} transparent animationType="slide" onRequestClose={handleClose}>
        <View style={styles.modalContainer}>
          <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
          <View style={[styles.sheet, { backgroundColor: colors.background }]}>
            <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: colors.text }]}>Select Property Type</Text>
              <Pressable onPress={handleClose} hitSlop={12}>
                <Text style={{ color: colors.text, fontSize: FONT_SIZES.lg }}>✕</Text>
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.pillWrap}>
              {options.length === 0 ? (
                <Text style={{ color: colors.text, opacity: 0.6 }}>
                  No property types available yet.
                </Text>
              ) : (
                options.map((option) => {
                  const selected = value?.id === option.id;
                  return (
                    <Pressable
                      key={option.id}
                      onPress={() => handleSelect(option)}
                      style={[
                        styles.pill,
                        { borderColor: colors.border },
                        selected && { backgroundColor: colors.primary, borderColor: colors.primary },
                      ]}
                    >
                      <Text style={[styles.pillText, { color: selected ? '#FFFFFF' : colors.text }]}>
                        {option.displayName}
                      </Text>
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: SPACING.md,
  },
  compactContainer: {
    marginBottom: 0,
  },
  label: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    marginBottom: SPACING.xs,
  },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: SPACING.md,
    height: 44,
  },
  compactTrigger: {
    borderRadius: 10,
    paddingHorizontal: SPACING.sm,
    height: 36,
    minWidth: 120,
  },
  triggerText: {
    fontSize: FONT_SIZES.md,
    flexShrink: 1,
  },
  compactTriggerText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    marginRight: SPACING.xs,
  },
  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.xl,
    maxHeight: '75%',
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    marginBottom: SPACING.md,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  sheetTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
  },
  pillWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    paddingBottom: SPACING.md,
  },
  pill: {
    borderWidth: 1,
    borderRadius: 20,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
  },
  pillText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
  },
});
