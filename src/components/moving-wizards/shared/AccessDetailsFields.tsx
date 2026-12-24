import React from 'react';
import { PillGroup, Text } from '../../ui';
import type { PillOption, PropertyTypeOption } from '../../ui';
import type { AddressDetails, ParkingType } from '../../../store/slices/movingRequestSlice';
import { StyleSheet } from 'react-native';
import { spacing } from '../../../../themes';

const ELEVATOR_OPTIONS: PillOption<'yes' | 'no'>[] = [
  { label: 'Yes', value: 'yes' },
  { label: 'No (Walk-up)', value: 'no' },
];
// Apartment/Storage: only shown once the user says there's no elevator, so
// there's always at least one flight — no "None" option here.
const WALKUP_STAIRS_OPTIONS: PillOption<number>[] = [
  { label: '1 Flight', value: 1 },
  { label: '2 Flights', value: 2 },
  { label: '3+ Flights', value: 3 },
];
const HOUSE_STAIRS_OPTIONS: PillOption<number>[] = [
  { label: 'None', value: 0 },
  { label: '1 Flight', value: 1 },
  { label: '2+ Flights', value: 2 },
];
const PARKING_OPTIONS: PillOption<ParkingType>[] = [
  { label: 'Driveway', value: 'driveway' },
  { label: 'Street', value: 'street' },
];

interface AccessDetailsFieldsProps {
  /** Section heading, e.g. "Pickup Access Details" / "Destination Access Details". */
  label: string;
  address: AddressDetails;
  propertyType: PropertyTypeOption;
  onChangeElevator: (hasElevator: boolean) => void;
  onChangeStairs: (count: number) => void;
  onChangeParking: (parkingType: ParkingType) => void;
  /**
   * Color overrides forwarded straight to every `<PillGroup />` below, for
   * callers that need to match a specific screen's pixel-mandated palette
   * (e.g. `<Locations />`'s `#0066FF` accent) rather than the app theme's
   * default colors. Omit to keep the theme-driven defaults.
   */
  activeColor?: string;
  trackBorderColor?: string;
  trackBackgroundColor?: string;
  /** Zeroes out each field's own bottom margin for callers that lay these out with a `gap`-based container (e.g. `<Locations />`'s property-details panel) instead of per-field margins. */
  compact?: boolean;
}

/**
 * The single source of truth for the "Dynamic Conditional Swap" access-detail
 * rules, shared by both Step 1 (pickup) and Step 2 (destination) so the two
 * steps can never drift out of sync. Branches purely on the selected
 * property type's `askElevator` flag (from `rfqLookupsSlice`'s
 * `propertyTypes`) rather than a hardcoded category allowlist, since the
 * backend now drives this per-type rather than per-category:
 *   - `askElevator: true` (e.g. Apartment, Storage Unit): Elevator (Yes/No)
 *     first — REQUIRED, since the backend treats this address's
 *     `hasElevator` as a required answer once asked. Stairs only appears
 *     once "No (Walk-up)" is chosen, and hides completely otherwise.
 *     Parking offers Driveway or Street (matches the backend's
 *     `parkingType` enum — DRIVEWAY|STREET — exactly).
 *   - `askElevator: false` (e.g. House, Townhouse): no Elevator field at
 *     all — any value sent is ignored/overwritten to `false` server-side —
 *     just a plain Stairs count (None/1/2+) and Driveway/Street parking.
 *
 * Callers are expected to only render this once a property type has been
 * chosen (progressive disclosure lives at the call site, since the section
 * heading itself is only meaningful once there's something to show).
 */
export function AccessDetailsFields({
  label,
  address,
  propertyType,
  onChangeElevator,
  onChangeStairs,
  onChangeParking,
  activeColor,
  trackBorderColor,
  trackBackgroundColor,
  compact,
}: AccessDetailsFieldsProps) {
  const colorProps = { activeColor, trackBorderColor, trackBackgroundColor };
  const fieldStyle = compact ? { marginBottom: 0 } : undefined;
  const renderFields = () => {
    if (propertyType.askElevator) {
      const elevatorValue =
        address.hasElevator === true ? 'yes' : address.hasElevator === false ? 'no' : null;
      return (
        <>
          <PillGroup
            label="Elevator"
            options={ELEVATOR_OPTIONS}
            value={elevatorValue}
            onChange={(value) => onChangeElevator(value === 'yes')}
            layout="inline"
            variant="segmented"
            style={fieldStyle}
            {...colorProps}
          />
          {/* Stairs only matters once we know there's no elevator — hidden
              completely (rather than just disabled) when there is one. */}
          {elevatorValue === 'no' && (
            <PillGroup
              label="Stairs"
              options={WALKUP_STAIRS_OPTIONS}
              value={address.stairsFlights ?? null}
              onChange={onChangeStairs}
              layout="inline"
              variant="segmented"
              style={fieldStyle}
              {...colorProps}
            />
          )}
          <PillGroup
            label="Parking"
            options={PARKING_OPTIONS}
            value={address.parkingType ?? null}
            onChange={onChangeParking}
            layout="inline"
            variant="segmented"
            style={fieldStyle}
            {...colorProps}
          />
        </>
      );
    }

    // No elevator question for this property type — fall back to the
    // simpler House-style stairs/parking pills.
    return (
      <>
        <PillGroup
          label="Stairs"
          options={HOUSE_STAIRS_OPTIONS}
          value={address.stairsFlights ?? 0}
          onChange={onChangeStairs}
          layout="inline"
          variant="segmented"
          style={fieldStyle}
          {...colorProps}
        />
        <PillGroup
          label="Parking"
          options={PARKING_OPTIONS}
          value={address.parkingType ?? null}
          onChange={onChangeParking}
          layout="inline"
          variant="segmented"
          style={fieldStyle}
          {...colorProps}
        />
      </>
    );
  };

  return (
    <>
      {label ? (
        <Text variant="body" style={[styles.sectionLabel, compact && styles.sectionLabelCompact]}>
          {label}
        </Text>
      ) : null}
      {renderFields()}
    </>
  );
}

const styles = StyleSheet.create({
  sectionLabel: {
    fontWeight: '600',
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
  },
  sectionLabelCompact: {
    marginTop: 0,
    marginBottom: 0,
  },
});

