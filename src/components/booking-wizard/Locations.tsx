import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { AddressAutocompleteInput, PropertyTypeSelector } from '../ui';
import type { GooglePlaceSelection, PropertyTypeOption } from '../ui';
import type { AddressDetails, ParkingType } from '../../store/slices/movingRequestSlice';
import { AccessDetailsFields } from './AccessDetailsFields';
import { estimateRoute } from '../../utils/route';
import { inferPropertyDefaults } from '../../utils/propertyDefaults';
import { SPACING, FONT_SIZES } from '../../constants';

type Slot = 'from' | 'to';

// Pixel-mandated palette for this screen specifically (matches the
// "Pickup & Route" mockup exactly) rather than the app's theme-driven
// default colors — see `PillGroup`/`AccessDetailsFields`/
// `AddressAutocompleteInput`/`PropertyTypeSelector`'s optional color-override
// props, which this file threads these through.
const ACCENT = '#0066FF';
const CARD_BORDER = '#E2E8F0';
const INPUT_BORDER = '#CBD5E1';
const PANEL_BG = '#F8FAFC';
const TEXT_PRIMARY = '#111827';

interface LocationsProps {
  fromAddress: AddressDetails | null;
  toAddress: AddressDetails | null;
  pickupPropertyType: PropertyTypeOption | null;
  destinationPropertyType: PropertyTypeOption | null;
  propertyTypes: PropertyTypeOption[];
  onSelectPlace: (slot: Slot, place: GooglePlaceSelection) => void;
  /** Clears a slot's resolved address (tapped the address input's ✕ button). */
  onClearPlace?: (slot: Slot) => void;
  onSelectPickupPropertyType: (option: PropertyTypeOption) => void;
  onChangePickupElevator: (hasElevator: boolean) => void;
  onChangePickupStairs: (count: number) => void;
  onChangePickupParking: (parkingType: ParkingType) => void;
  onSelectDestinationPropertyType: (option: PropertyTypeOption) => void;
  onChangeDestinationElevator: (hasElevator: boolean) => void;
  onChangeDestinationStairs: (count: number) => void;
  onChangeDestinationParking: (parkingType: ParkingType) => void;
  /**
   * Row labels — the Residential wizard (`BookingFlow`) and the Small
   * Moving wizard (`SmallMovingWizardScreen`) each pass their own wording;
   * defaults match the mockup's "Pickup/Destination Property Type".
   */
  pickupLabel?: string;
  destinationLabel?: string;
  /** Renders the Property Type picker as read-only (non-tappable). */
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
 * The "Property Type" row: a row label on the left, a compact dropdown pill
 * ("Townhouse ▾") on the right that opens `<PropertyTypeSelector />`'s
 * existing bottom-sheet pill grid — always visible so the user can freely
 * override the auto-selected default.
 */
function PropertyTypeRow({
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
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <PropertyTypeSelector
        options={options}
        value={value}
        onSelectPropertyType={onSelect}
        readOnly={readOnly}
        compact
        borderColor={CARD_BORDER}
        backgroundColor="#FFFFFF"
      />
    </View>
  );
}

const ACCESS_DETAILS_COLORS = {
  activeColor: ACCENT,
  trackBorderColor: CARD_BORDER,
  trackBackgroundColor: '#FFFFFF',
};

/**
 * Shared "Pickup & Route" step — a single unified card connecting the
 * Pickup and Destination rows along a dashed timeline (green dot / red
 * pin), and a decorative route-preview card once both addresses resolve.
 * Matches the "Pickup & Route" mockup's exact palette (`#0066FF` accent,
 * `#E2E8F0`/`#F8FAFC` card tones). Used as Step 1 by `<BookingFlow />`
 * (Residential Moving) and as Step 2 by `<SmallMovingWizardScreen />`
 * (Small Moving) — purely presentational for the pickup/destination pair;
 * all of that state lives in the parent wizard so it survives moving back
 * and forth between steps.
 *
 * Progressive disclosure + single-active accordion: each row's property
 * type / access-details panel stays completely hidden until that address
 * resolves, then auto-expands. Only one row's panel is expanded at a
 * time — selecting/focusing a different address collapses the others'
 * panels into a one-line summary chip (tap to re-expand).
 */
export function Locations({
  fromAddress,
  toAddress,
  pickupPropertyType,
  destinationPropertyType,
  propertyTypes,
  onSelectPlace,
  onClearPlace,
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
  // Which row's property-type/access-details panel is currently expanded —
  // `null` until at least one address has been selected. Auto-set on
  // address selection and on focusing either address field; never more
  // than one expanded at once.
  const [activeKey, setActiveKey] = useState<Slot | null>(null);

  const routeEstimate = useMemo(() => {
    if (!fromAddress || !toAddress) return null;
    return estimateRoute(fromAddress, toAddress);
  }, [fromAddress, toAddress]);

  const handleSelectPlace = (slot: Slot, place: GooglePlaceSelection) => {
    onSelectPlace(slot, place);
    setActiveKey(slot);

    // Auto-detect + select a starting property type from the resolved
    // place, so the user isn't forced to manually set every pill for the
    // common cases (see `inferPropertyDefaults`'s doc comment). Only acts
    // when a matching option exists in the real backend-driven
    // `propertyTypes` list; silently no-ops otherwise (e.g. if that lookup
    // hasn't finished loading yet).
    const defaults = inferPropertyDefaults(place);
    const matchedOption = propertyTypes.find((option) => option.slug === defaults.propertyTypeSlug);
    if (!matchedOption) return;

    const onSelectType = slot === 'from' ? onSelectPickupPropertyType : onSelectDestinationPropertyType;
    const onChangeElevator = slot === 'from' ? onChangePickupElevator : onChangeDestinationElevator;
    const onChangeStairs = slot === 'from' ? onChangePickupStairs : onChangeDestinationStairs;
    const onChangeParking = slot === 'from' ? onChangePickupParking : onChangeDestinationParking;

    onSelectType(matchedOption);
    if (defaults.hasElevator != null) onChangeElevator(defaults.hasElevator);
    if (defaults.stairsFlights != null) onChangeStairs(defaults.stairsFlights);
    if (defaults.parkingType) onChangeParking(defaults.parkingType);
  };

  /** Renders a property-type + access-details panel, or its collapsed summary chip. */
  const renderDetailsPanel = (
    key: Slot,
    address: AddressDetails,
    propertyType: PropertyTypeOption | null,
    label: string,
    onSelectType: (option: PropertyTypeOption) => void,
    onChangeElevator: (hasElevator: boolean) => void,
    onChangeStairs: (count: number) => void,
    onChangeParking: (parkingType: ParkingType) => void
  ) => {
    const isActive = activeKey === key;

    // Only collapse into a chip once there's something to summarize — a
    // property type not yet chosen always renders expanded so the user
    // isn't stuck unable to pick one.
    if (propertyType && !isActive) {
      return (
        <Pressable onPress={() => setActiveKey(key)} style={styles.summaryChip}>
          <Text style={styles.summaryChipText} numberOfLines={1}>
            {summarizeDetails(propertyType, address)}
          </Text>
          <Feather name="edit-2" size={14} color={ACCENT} />
        </Pressable>
      );
    }

    return (
      <View style={styles.panel}>
        <PropertyTypeRow
          label={label}
          options={propertyTypes}
          value={propertyType}
          onSelect={onSelectType}
          readOnly={moveScopeReadOnly}
        />
        {propertyType && (
          <AccessDetailsFields
            label=""
            address={address}
            propertyType={propertyType}
            onChangeElevator={onChangeElevator}
            onChangeStairs={onChangeStairs}
            onChangeParking={onChangeParking}
            {...ACCESS_DETAILS_COLORS}
          />
        )}
      </View>
    );
  };

  return (
    <View>
      <View style={styles.stopsCard}>
        {/* Pickup row */}
        <View style={styles.stopRow}>
          <View style={styles.timelineColumn}>
            <View style={styles.pickupDot} />
            <View style={styles.timelineConnector} />
          </View>
          <View style={styles.stopContent}>
            <View style={styles.stopHeaderRow}>
              <Text style={styles.stopHeaderLabel}>Pickup Address</Text>
            </View>
            <AddressAutocompleteInput
              label=""
              placeholder="Search pickup address..."
              value={fromAddress?.formattedAddress}
              zIndex={2}
              onSelectPlace={(place) => handleSelectPlace('from', place)}
              onFocus={() => setActiveKey('from')}
              onClear={onClearPlace ? () => onClearPlace('from') : undefined}
              borderColor={INPUT_BORDER}
              backgroundColor="#FFFFFF"
            />
            {fromAddress &&
              renderDetailsPanel(
                'from',
                fromAddress,
                pickupPropertyType,
                pickupLabel,
                onSelectPickupPropertyType,
                onChangePickupElevator,
                onChangePickupStairs,
                onChangePickupParking
              )}
          </View>
        </View>

        <View style={styles.divider} />

        {/* Destination row */}
        <View style={styles.stopRow}>
          <View style={styles.timelineColumn}>
            <Feather name="map-pin" size={18} color="#EF4444" />
          </View>
          <View style={styles.stopContent}>
            <View style={styles.stopHeaderRow}>
              <Feather name="map-pin" size={14} color="#EF4444" style={styles.stopHeaderIcon} />
              <Text style={styles.stopHeaderLabel}>Destination Address</Text>
            </View>
            <AddressAutocompleteInput
              label=""
              placeholder="Search destination address..."
              value={toAddress?.formattedAddress}
              zIndex={1}
              onSelectPlace={(place) => handleSelectPlace('to', place)}
              onFocus={() => setActiveKey('to')}
              onClear={onClearPlace ? () => onClearPlace('to') : undefined}
              borderColor={INPUT_BORDER}
              backgroundColor="#FFFFFF"
            />
            {toAddress &&
              renderDetailsPanel(
                'to',
                toAddress,
                destinationPropertyType,
                destinationLabel,
                onSelectDestinationPropertyType,
                onChangeDestinationElevator,
                onChangeDestinationStairs,
                onChangeDestinationParking
              )}
          </View>
        </View>
      </View>

      {routeEstimate && (
        <View style={styles.mapPreviewCard}>
          <View style={styles.mapLine} />
          <View style={[styles.mapPin, styles.mapPinA]}>
            <Text style={styles.mapPinText}>A</Text>
          </View>
          <View style={[styles.mapPin, styles.mapPinB]}>
            <Text style={styles.mapPinText}>B</Text>
          </View>
          <View style={styles.mapBadge}>
            <Feather name="navigation" size={12} color={ACCENT} />
            <Text style={styles.mapBadgeText}>
              {routeEstimate.distanceKm.toFixed(1)} km • ~{Math.round(routeEstimate.durationMinutes)} mins
              drive
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stopsCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: CARD_BORDER,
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
    marginTop: 4,
  },
  timelineConnector: {
    flex: 1,
    minHeight: 24,
    width: 0,
    borderLeftWidth: 2,
    borderStyle: 'dashed',
    borderLeftColor: INPUT_BORDER,
    marginTop: 4,
    marginBottom: 4,
  },
  stopContent: {
    flex: 1,
    paddingBottom: 12,
  },
  stopHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  stopHeaderIcon: {
    marginRight: 6,
  },
  stopHeaderLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: TEXT_PRIMARY,
  },
  divider: {
    height: 1,
    backgroundColor: CARD_BORDER,
    marginVertical: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  rowLabel: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: TEXT_PRIMARY,
  },
  panel: {
    backgroundColor: PANEL_BG,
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
    borderColor: CARD_BORDER,
    backgroundColor: PANEL_BG,
    borderRadius: 10,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    marginTop: 4,
  },
  summaryChipText: {
    flex: 1,
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: TEXT_PRIMARY,
    marginRight: SPACING.sm,
  },
  mapPreviewCard: {
    height: 110,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#EFF6FF',
    marginBottom: SPACING.md,
    justifyContent: 'center',
  },
  mapLine: {
    position: 'absolute',
    left: 28,
    right: 28,
    top: '50%',
    height: 3,
    backgroundColor: ACCENT,
    borderRadius: 2,
    transform: [{ rotate: '-8deg' }],
  },
  mapPin: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapPinA: {
    left: 20,
    top: '55%',
    backgroundColor: '#10B981',
  },
  mapPinB: {
    right: 20,
    top: '28%',
    backgroundColor: '#EF4444',
  },
  mapPinText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12,
  },
  mapBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  mapBadgeText: {
    color: TEXT_PRIMARY,
    fontWeight: '600',
    fontSize: FONT_SIZES.xs,
  },
});
