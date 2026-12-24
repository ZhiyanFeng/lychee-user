import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  LayoutAnimation,
  Platform,
  UIManager,
  Keyboard,
} from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { Feather } from '@expo/vector-icons';
import { AddressAutocompleteInput, PropertyTypeSelector } from '../../ui';
import type { GooglePlaceSelection, PropertyTypeOption } from '../../ui';
import type { AddressDetails, ParkingType } from '../../../store/slices/movingRequestSlice';
import { AccessDetailsFields } from './AccessDetailsFields';
import { estimateRoute } from '../../../utils/route';
import { fetchDrivingRoute, type DrivingRoute } from '../../../services/routesService';
import { inferPropertyDefaults } from '../../../utils/propertyDefaults';
import { SPACING, FONT_SIZES } from '../../../constants';

type Slot = 'from' | 'to';

// LayoutAnimation on Android is opt-in behind this experimental flag (iOS
// has it enabled by default) — needed for the accordion's auto
// expand/collapse (see `setActiveStop` below) to animate smoothly there too.
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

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
 * pin), and a route-preview map card once both addresses resolve. Matches
 * the "Pickup & Route" mockup's exact palette (`#0066FF` accent,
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
  // `null` until at least one address has been selected. 100% automatic:
  // selecting/focusing an address field expands that stop and collapses
  // the other into its summary chip; there's no manual collapse control.
  // Every change goes through `setActiveStop` so the expand/collapse
  // animates smoothly instead of snapping.
  const [activeStop, setActiveStopRaw] = useState<Slot | null>(null);
  const setActiveStop = (stop: Slot | null) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setActiveStopRaw(stop);
  };

  // Tapping the map preview or any empty background area (outside the
  // stops card's own interactive elements — inputs, clear buttons, pill
  // buttons, summary chips, autocomplete dropdown rows all handle/consume
  // their own taps via the responder system, so this never fires for
  // those) dismisses the keyboard and collapses whichever stop is
  // expanded, giving a clean overview before tapping the CTA.
  const handleDismissOutside = () => {
    Keyboard.dismiss();
    setActiveStop(null);
  };

  const mapRef = useRef<MapView>(null);

  // Straight-line (haversine) estimate — shown immediately as a fallback
  // while the real driving route loads, and used if the Routes API call
  // below fails (e.g. API not enabled, offline).
  const routeEstimate = useMemo(() => {
    if (!fromAddress || !toAddress) return null;
    return estimateRoute(fromAddress, toAddress);
  }, [fromAddress, toAddress]);

  // Real driving route (actual road path + distance/duration) fetched from
  // Google's Routes API. `null` until it resolves, at which point the map
  // polyline and badge switch from the straight-line estimate to this.
  const [drivingRoute, setDrivingRoute] = useState<DrivingRoute | null>(null);

  useEffect(() => {
    setDrivingRoute(null);
    if (!fromAddress || !toAddress) return;

    let cancelled = false;
    fetchDrivingRoute(fromAddress, toAddress)
      .then((route) => {
        if (!cancelled) setDrivingRoute(route);
      })
      .catch((error) => {
        // Falls back to the straight-line `routeEstimate` above — log for
        // visibility (e.g. Routes API not enabled yet) without blocking the UI.
        console.warn('fetchDrivingRoute failed, falling back to straight-line estimate:', error);
      });

    return () => {
      cancelled = true;
    };
  }, [fromAddress?.latitude, fromAddress?.longitude, toAddress?.latitude, toAddress?.longitude]);

  // Fits both markers in view whenever either address (or just its
  // coordinates) changes — `MapView` has no "auto-fit bounds" prop of its
  // own, so this re-runs `fitToCoordinates` imperatively via `onMapReady`
  // (first mount) and this effect (subsequent address changes).
  const fitMapToRoute = () => {
    if (!fromAddress || !toAddress || !mapRef.current) return;
    mapRef.current.fitToCoordinates(
      [
        { latitude: fromAddress.latitude, longitude: fromAddress.longitude },
        { latitude: toAddress.latitude, longitude: toAddress.longitude },
      ],
      { edgePadding: { top: 24, right: 24, bottom: 24, left: 24 }, animated: false }
    );
  };

  useEffect(() => {
    fitMapToRoute();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromAddress?.latitude, fromAddress?.longitude, toAddress?.latitude, toAddress?.longitude]);

  /**
   * Looks up a matching real `propertyTypes` option for the heuristic's
   * guessed slug and, if found, applies all of its non-null field guesses
   * via the given setters (see `inferPropertyDefaults`'s doc comment).
   */
  const applyInferredDefaults = (
    place: GooglePlaceSelection,
    onSelectType: (option: PropertyTypeOption) => void,
    onChangeElevator: (hasElevator: boolean) => void,
    onChangeStairs: (count: number) => void,
    onChangeParking: (parkingType: ParkingType) => void
  ) => {
    const defaults = inferPropertyDefaults(place);
    const matchedOption = propertyTypes.find((option) => option.slug === defaults.propertyTypeSlug);
    if (!matchedOption) return;

    onSelectType(matchedOption);
    if (defaults.hasElevator != null) onChangeElevator(defaults.hasElevator);
    if (defaults.stairsFlights != null) onChangeStairs(defaults.stairsFlights);
    if (defaults.parkingType) onChangeParking(defaults.parkingType);
  };

  const handleSelectPlace = (slot: Slot, place: GooglePlaceSelection) => {
    onSelectPlace(slot, place);
    setActiveStop(slot);

    // Auto-detect + select a starting property type from the resolved
    // place, so the user isn't forced to manually set every pill for the
    // common cases. Only acts when a matching option exists in the real
    // backend-driven `propertyTypes` list; silently no-ops otherwise (e.g.
    // if that lookup hasn't finished loading yet).
    const onSelectType = slot === 'from' ? onSelectPickupPropertyType : onSelectDestinationPropertyType;
    const onChangeElevator = slot === 'from' ? onChangePickupElevator : onChangeDestinationElevator;
    const onChangeStairs = slot === 'from' ? onChangePickupStairs : onChangeDestinationStairs;
    const onChangeParking = slot === 'from' ? onChangePickupParking : onChangeDestinationParking;
    applyInferredDefaults(place, onSelectType, onChangeElevator, onChangeStairs, onChangeParking);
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
    const isActive = activeStop === key;

    // Only collapse into a chip once there's something to summarize — a
    // property type not yet chosen always renders expanded so the user
    // isn't stuck unable to pick one. Tapping the chip is the only way to
    // re-expand a collapsed stop — there's no separate manual collapse
    // control; the other stop auto-collapses this one instead.
    if (propertyType && !isActive) {
      return (
        <Pressable onPress={() => setActiveStop(key)} style={styles.summaryChip}>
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
            compact
            {...ACCESS_DETAILS_COLORS}
          />
        )}
      </View>
    );
  };

  return (
    <Pressable style={styles.root} onPress={handleDismissOutside} accessible={false}>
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
              onFocus={() => setActiveStop('from')}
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
              <Text style={styles.stopHeaderLabel}>Destination Address</Text>
            </View>
            <AddressAutocompleteInput
              label=""
              placeholder="Search destination address..."
              value={toAddress?.formattedAddress}
              zIndex={1}
              onSelectPlace={(place) => handleSelectPlace('to', place)}
              onFocus={() => setActiveStop('to')}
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

      {routeEstimate && fromAddress && toAddress && (
        <View style={styles.mapPreviewCard}>
          <MapView
            ref={mapRef}
            style={StyleSheet.absoluteFillObject}
            provider={PROVIDER_GOOGLE}
            initialRegion={{
              latitude: (fromAddress.latitude + toAddress.latitude) / 2,
              longitude: (fromAddress.longitude + toAddress.longitude) / 2,
              latitudeDelta: Math.abs(fromAddress.latitude - toAddress.latitude) * 1.8 + 0.02,
              longitudeDelta: Math.abs(fromAddress.longitude - toAddress.longitude) * 1.8 + 0.02,
            }}
            onMapReady={fitMapToRoute}
            onPress={handleDismissOutside}
            scrollEnabled={false}
            zoomEnabled={false}
            pitchEnabled={false}
            rotateEnabled={false}
            toolbarEnabled={false}
          >
            <Marker coordinate={{ latitude: fromAddress.latitude, longitude: fromAddress.longitude }}>
              <View style={[styles.mapPin, styles.mapPinA]}>
                <Text style={styles.mapPinText}>A</Text>
              </View>
            </Marker>
            <Marker coordinate={{ latitude: toAddress.latitude, longitude: toAddress.longitude }}>
              <View style={[styles.mapPin, styles.mapPinB]}>
                <Text style={styles.mapPinText}>B</Text>
              </View>
            </Marker>
            <Polyline
              coordinates={
                drivingRoute?.path ?? [
                  { latitude: fromAddress.latitude, longitude: fromAddress.longitude },
                  { latitude: toAddress.latitude, longitude: toAddress.longitude },
                ]
              }
              strokeColor={ACCENT}
              strokeWidth={3}
            />
          </MapView>
          <View style={styles.mapBadge}>
            <Feather name="navigation" size={12} color={ACCENT} />
            <Text style={styles.mapBadgeText}>
              {(drivingRoute ?? routeEstimate).distanceKm.toFixed(1)} km • ~
              {Math.round((drivingRoute ?? routeEstimate).durationMinutes)} mins drive
            </Text>
          </View>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // `flex: 1` lets the map preview card below the stops card grow to fill
  // any leftover vertical space (see `mapPreviewCard`'s `flex: 1`) instead
  // of leaving a dead gray gap above the wizard's sticky footer — only
  // takes effect when the parent scroll container also opts into
  // `flexGrow: 1` (see `BookingFlow`/`SmallMovingWizardScreen`'s
  // `scrollContent`/`Layout` usage).
  root: {
    flex: 1,
  },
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
    marginBottom: 0,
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
    gap: 12,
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
    flex: 1,
    minHeight: 160,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#EFF6FF',
    marginBottom: SPACING.md,
    justifyContent: 'center',
  },
  mapPin: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  mapPinA: {
    backgroundColor: '#10B981',
  },
  mapPinB: {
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
