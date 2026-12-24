import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { AddressAutocompleteInput, PillGroup } from '../ui';
import type { GooglePlaceSelection, PropertyTypeOption, PillOption } from '../ui';
import type { AddressDetails, ParkingType } from '../../store/slices/movingRequestSlice';
import { AccessDetailsFields } from './AccessDetailsFields';
import { estimateRoute } from '../../utils/route';
import { useTheme } from '../../hooks';
import { SPACING, FONT_SIZES } from '../../constants';

type Slot = 'from' | 'to';

interface LocationsProps {
  fromAddress: AddressDetails | null;
  toAddress: AddressDetails | null;
  pickupPropertyType: PropertyTypeOption | null;
  destinationPropertyType: PropertyTypeOption | null;
  propertyTypes: PropertyTypeOption[];
  onSelectPlace: (slot: Slot, place: GooglePlaceSelection) => void;
  onSelectPickupPropertyType: (option: PropertyTypeOption) => void;
  onChangePickupElevator: (hasElevator: boolean) => void;
  onChangePickupStairs: (count: number) => void;
  onChangePickupParking: (parkingType: ParkingType) => void;
  onSelectDestinationPropertyType: (option: PropertyTypeOption) => void;
  onChangeDestinationElevator: (hasElevator: boolean) => void;
  onChangeDestinationStairs: (count: number) => void;
  onChangeDestinationParking: (parkingType: ParkingType) => void;
  /**
   * Overrides for the property-type pills' label — the Residential wizard
   * (`BookingFlow`) calls this "Property Type", while the Small Moving
   * wizard keeps its own wording. Defaults preserve the original Small
   * Moving wording so that wizard is unaffected.
   */
  pickupLabel?: string;
  destinationLabel?: string;
  /**
   * Renders the Property Type pills as read-only summary text instead of
   * tappable pills. Kept for flexibility; defaults to `false` since both
   * wizards now independently edit property type at this step.
   */
  moveScopeReadOnly?: boolean;
}

const PARKING_LABELS: Record<ParkingType, string> = {
  driveway: 'Driveway',
  street: 'Street',
};

/** Builds the collapsed-chip summary text, e.g. "Apartment • 1 Flight • Driveway". */
function summarizeDetails(propertyType: PropertyTypeOption, address: AddressDetails): string {
  const parts: string[] = [propertyType.displayName];

  if (propertyType.askElevator) {
    if (address.hasElevator === true) {
      parts.push('Elevator');
    } else if (address.hasElevator === false) {
      const flights = address.stairsFlights ?? 1;
      parts.push(flights >= 3 ? '3+ Flights' : `${flights} Flight${flights > 1 ? 's' : ''}`);
    }
  } else if (address.stairsFlights != null) {
    parts.push(
      address.stairsFlights === 0
        ? 'No stairs'
        : address.stairsFlights >= 2
          ? '2+ Flights'
          : '1 Flight'
    );
  }

  if (address.parkingType) {
    parts.push(PARKING_LABELS[address.parkingType]);
  }

  return parts.join(' • ');
}

/**
 * Inline, always-visible segmented pill row for picking a property type —
 * replaces the old bottom-sheet `<PropertyTypeSelector />` trigger so the
 * user can see and override the choice without an extra tap, per the
 * single-active-accordion redesign. Uses `variant="pills"` (wrapping
 * chips) rather than `variant="segmented"` since the real property-type
 * catalog (House/Townhouse/Apartment/Basement/Storage Unit) has more
 * options and longer labels than a single-row segmented control
 * comfortably fits.
 */
function PropertyTypePills({
  label,
  options,
  value,
  onSelect,
  readOnly,
}: {
  label: string;
  options: PropertyTypeOption[];
  value: PropertyTypeOption | null;
  onSelect: (option: PropertyTypeOption) => void;
  readOnly: boolean;
}) {
  const pillOptions: PillOption<number>[] = options.map((option) => ({
    label: option.displayName,
    value: option.id,
  }));

  if (readOnly) {
    return (
      <View style={styles.readOnlyRow}>
        <Text style={styles.readOnlyLabel}>{label}</Text>
        <Text style={styles.readOnlyValue}>{value?.displayName ?? '—'}</Text>
      </View>
    );
  }

  return (
    <PillGroup
      label={label}
      options={pillOptions}
      value={value?.id ?? null}
      onChange={(id) => {
        const option = options.find((o) => o.id === id);
        if (option) onSelect(option);
      }}
    />
  );
}

/**
 * Shared "Pickup & Route" step — a single unified card connecting the
 * Pickup and Destination rows with a dashed timeline (green dot / red pin),
 * plus a compact Route Summary banner once both addresses resolve. Used as
 * Step 1 by `<BookingFlow />` (Residential Moving) and as Step 2 by
 * `<SmallMovingWizardScreen />` (Small Moving) — purely presentational, all
 * state lives in the parent wizard so it survives moving back and forth
 * between steps.
 *
 * Progressive disclosure + single-active accordion: each row's property
 * type / access-details panel stays completely hidden until that address
 * resolves, then auto-expands. Only one row's panel is expanded at a
 * time — selecting/focusing the other address collapses the first row's
 * panel into a one-line summary chip (tap to re-expand). Property Type
 * itself is always shown as soon as a panel is expanded (never hidden
 * behind another step) so the user can freely override it; Elevator/Stairs/
 * Parking stay governed by `<AccessDetailsFields />`'s existing Dynamic
 * Conditional Swap rules (unchanged).
 */
export function Locations({
  fromAddress,
  toAddress,
  pickupPropertyType,
  destinationPropertyType,
  propertyTypes,
  onSelectPlace,
  onSelectPickupPropertyType,
  onChangePickupElevator,
  onChangePickupStairs,
  onChangePickupParking,
  onSelectDestinationPropertyType,
  onChangeDestinationElevator,
  onChangeDestinationStairs,
  onChangeDestinationParking,
  pickupLabel = 'Pickup Property Type',
  destinationLabel = 'Destination Property Type',
  moveScopeReadOnly = false,
}: LocationsProps) {
  const { colors } = useTheme();
  // Which row's property-type/access-details panel is currently expanded —
  // `null` until the user has selected at least one address. Auto-set on
  // address selection and on focusing either address field; never both at
  // once.
  const [activeSlot, setActiveSlot] = useState<Slot | null>(null);

  const routeEstimate = useMemo(() => {
    if (!fromAddress || !toAddress) return null;
    return estimateRoute(fromAddress, toAddress);
  }, [fromAddress, toAddress]);

  const handleSelectPlace = (slot: Slot, place: GooglePlaceSelection) => {
    onSelectPlace(slot, place);
    setActiveSlot(slot);
  };

  const renderPanel = (slot: Slot) => {
    const isPickup = slot === 'from';
    const address = isPickup ? fromAddress : toAddress;
    const propertyType = isPickup ? pickupPropertyType : destinationPropertyType;
    if (!address) return null;

    const isActive = activeSlot === slot;

    // Nothing to summarize yet (property type not chosen) — always render
    // expanded so the user isn't stuck unable to pick one.
    if (propertyType && !isActive) {
      return (
        <Pressable
          onPress={() => setActiveSlot(slot)}
          style={[styles.summaryChip, { borderColor: colors.border, backgroundColor: colors.border + '14' }]}
        >
          <Text style={[styles.summaryChipText, { color: colors.text }]} numberOfLines={1}>
            {summarizeDetails(propertyType, address)}
          </Text>
          <Feather name="edit-2" size={14} color={colors.primary} />
        </Pressable>
      );
    }

    return (
      <View style={[styles.panel, { backgroundColor: colors.border + '14' }]}>
        <PropertyTypePills
          label={isPickup ? pickupLabel : destinationLabel}
          options={propertyTypes}
          value={propertyType}
          onSelect={isPickup ? onSelectPickupPropertyType : onSelectDestinationPropertyType}
          readOnly={moveScopeReadOnly}
        />
        {propertyType && (
          <AccessDetailsFields
            label={isPickup ? 'Pickup Access Details' : 'Destination Access Details'}
            address={address}
            propertyType={propertyType}
            onChangeElevator={isPickup ? onChangePickupElevator : onChangeDestinationElevator}
            onChangeStairs={isPickup ? onChangePickupStairs : onChangeDestinationStairs}
            onChangeParking={isPickup ? onChangePickupParking : onChangeDestinationParking}
          />
        )}
      </View>
    );
  };

  return (
    <View>
      <View style={[styles.stopsCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
        {/* Pickup row */}
        <View style={styles.stopRow}>
          <View style={styles.timelineColumn}>
            <View style={styles.pickupDot} />
            <View style={[styles.timelineConnector, { borderLeftColor: colors.border }]} />
          </View>
          <View style={styles.stopContent}>
            <AddressAutocompleteInput
              label="Pickup Address"
              placeholder="Search pickup address..."
              value={fromAddress?.formattedAddress}
              zIndex={2}
              onSelectPlace={(place) => handleSelectPlace('from', place)}
              onFocus={() => setActiveSlot('from')}
            />
            {renderPanel('from')}
          </View>
        </View>

        {/* Destination row */}
        <View style={styles.stopRow}>
          <View style={styles.timelineColumn}>
            <Feather name="map-pin" size={18} color="#EF4444" />
          </View>
          <View style={styles.stopContent}>
            <AddressAutocompleteInput
              label="Destination Address"
              placeholder="Search destination address..."
              value={toAddress?.formattedAddress}
              zIndex={1}
              onSelectPlace={(place) => handleSelectPlace('to', place)}
              onFocus={() => setActiveSlot('to')}
            />
            {renderPanel('to')}
          </View>
        </View>
      </View>

      {routeEstimate && (
        <View style={styles.routeBanner}>
          <View style={styles.routeBannerRow}>
            <Feather name="map" size={16} color="#1D4ED8" />
            <Text style={styles.routeBannerText}>{routeEstimate.distanceKm.toFixed(1)} km</Text>
          </View>
          <View style={styles.routeBannerRow}>
            <Feather name="clock" size={16} color="#1D4ED8" />
            <Text style={styles.routeBannerText}>
              {Math.round(routeEstimate.durationMinutes)} mins
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stopsCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginBottom: SPACING.md,
  },
  stopRow: {
    flexDirection: 'row',
  },
  timelineColumn: {
    width: 20,
    alignItems: 'center',
    marginRight: 10,
  },
  pickupDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#10B981',
    marginTop: 18,
  },
  timelineConnector: {
    flex: 1,
    minHeight: 24,
    width: 0,
    borderLeftWidth: 2,
    borderStyle: 'dashed',
    marginTop: 4,
    marginBottom: 4,
  },
  stopContent: {
    flex: 1,
    paddingBottom: 12,
  },
  panel: {
    borderRadius: 12,
    padding: 12,
    marginTop: 4,
    marginBottom: 4,
  },
  summaryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    marginTop: 4,
  },
  summaryChipText: {
    flex: 1,
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    marginRight: SPACING.sm,
  },
  readOnlyRow: {
    marginBottom: SPACING.sm,
  },
  readOnlyLabel: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    marginBottom: SPACING.xs,
    opacity: 0.6,
  },
  readOnlyValue: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
  },
  routeBanner: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  routeBannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  routeBannerText: {
    color: '#1D4ED8',
    fontWeight: '600',
  },
});
