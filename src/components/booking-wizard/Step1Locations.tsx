import React, { useMemo } from 'react';
import { View, Text } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { AddressAutocompleteInput, PropertyTypeSelector } from '../ui';
import type { GooglePlaceSelection, PropertyTypeOption } from '../ui';
import type { AddressDetails, ParkingType } from '../../store/slices/movingRequestSlice';
import { AccessDetailsFields } from './AccessDetailsFields';
import { estimateRoute } from '../../utils/route';


interface Step1LocationsProps {
  fromAddress: AddressDetails | null;
  toAddress: AddressDetails | null;
  pickupPropertyType: PropertyTypeOption | null;
  destinationPropertyType: PropertyTypeOption | null;
  propertyTypes: PropertyTypeOption[];
  onSelectPlace: (slot: 'from' | 'to', place: GooglePlaceSelection) => void;
  onSelectPickupPropertyType: (option: PropertyTypeOption) => void;
  onChangePickupElevator: (hasElevator: boolean) => void;
  onChangePickupStairs: (count: number) => void;
  onChangePickupParking: (parkingType: ParkingType) => void;
  onSelectDestinationPropertyType: (option: PropertyTypeOption) => void;
  onChangeDestinationElevator: (hasElevator: boolean) => void;
  onChangeDestinationStairs: (count: number) => void;
  onChangeDestinationParking: (parkingType: ParkingType) => void;
  /**
   * Overrides for the property-type picker's label/placeholder — the
   * Residential wizard (`BookingFlow`) calls this "Property Type", while
   * the Small Moving wizard keeps its own wording. Defaults preserve the
   * original Small Moving wording so that wizard is unaffected.
   */
  pickupLabel?: string;
  pickupPlaceholder?: string;
  destinationLabel?: string;
  destinationPlaceholder?: string;
  /**
   * Renders the Pickup/Destination Property Type pickers as read-only
   * summary text instead of interactive dropdowns. Kept for flexibility;
   * defaults to `false` since both wizards now independently edit property
   * type at this step.
   */
  moveScopeReadOnly?: boolean;
}

/**
 * Step 1 of the booking wizard — "Pickup & Route": a Pickup card (address +
 * move scope + access details) and a mirrored Destination card (address,
 * then once resolved, the same move scope + access fields), plus a compact
 * Route Summary banner once both addresses are in. Purely presentational —
 * all state lives in the parent wizard (`<BookingFlow />` /
 * `<SmallMovingWizardScreen />`) so it survives moving back and forth
 * between steps (and so layout-changing updates can be wrapped in
 * `LayoutAnimation.configureNext` right at the source).
 *
 * Both cards' "Access Details" stay completely hidden until their property
 * type is chosen, then dynamically swap fields based on its `askElevator`
 * flag (Dynamic Conditional Swap), via the shared `<AccessDetailsFields />`:
 *   - `askElevator: true` (e.g. Apartment, Storage Unit): Elevator (Yes/No)
 *     first; Stairs only appears (and only then) once "No (Walk-up)" is
 *     chosen. Parking offers Driveway or Street.
 *   - `askElevator: false` (e.g. House, Townhouse): no Elevator field at
 *     all — just a plain Stairs count (None/1/2+) and Driveway/Street
 *     parking.
 */
export function Step1Locations({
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
  pickupPlaceholder = 'Select property type',
  destinationLabel = 'Destination Property Type',
  destinationPlaceholder = 'Select destination property type',
  moveScopeReadOnly = false,
}: Step1LocationsProps) {
  // Only meaningful once both addresses have resolved to real coordinates
  // (never while either is still raw typed text).
  const routeEstimate = useMemo(() => {
    if (!fromAddress || !toAddress) return null;
    return estimateRoute(fromAddress, toAddress);
  }, [fromAddress, toAddress]);

  return (
    <View>
      <View className="bg-white border border-gray-200 rounded-2xl p-4 mb-4">
        <AddressAutocompleteInput
          label="Pickup Address"
          placeholder="Search pickup address..."
          value={fromAddress?.formattedAddress}
          zIndex={2}
          onSelectPlace={(place) => onSelectPlace('from', place)}
        />
        {/* Only actionable once a pickup address has actually been resolved
            (fromAddress is only set via onSelectPlace, never raw typed
            text) — move scope/access details aren't meaningful before then. */}
        {fromAddress && (
          <>
            <PropertyTypeSelector
              label={pickupLabel}
              options={propertyTypes}
              value={pickupPropertyType}
              onSelectPropertyType={onSelectPickupPropertyType}
              placeholder={pickupPlaceholder}
              readOnly={moveScopeReadOnly}
            />
            {/* Progressive disclosure: Access Details stay hidden entirely
                until a property type is chosen. */}
            {pickupPropertyType && (
              <AccessDetailsFields
                label="Pickup Access Details"
                address={fromAddress}
                propertyType={pickupPropertyType}
                onChangeElevator={onChangePickupElevator}
                onChangeStairs={onChangePickupStairs}
                onChangeParking={onChangePickupParking}
              />
            )}
          </>
        )}
      </View>

      <View className="bg-white border border-gray-200 rounded-2xl p-4 mb-4">
        <AddressAutocompleteInput
          label="Destination Address"
          placeholder="Search destination address..."
          value={toAddress?.formattedAddress}
          zIndex={1}
          onSelectPlace={(place) => onSelectPlace('to', place)}
        />
        {/* Mirrors the Pickup card above: hidden entirely until a
            destination address has resolved, then the same progressive
            move-scope → access-details disclosure. */}
        {toAddress && (
          <>
            <PropertyTypeSelector
              label={destinationLabel}
              options={propertyTypes}
              value={destinationPropertyType}
              onSelectPropertyType={onSelectDestinationPropertyType}
              placeholder={destinationPlaceholder}
              readOnly={moveScopeReadOnly}
            />
            {destinationPropertyType && (
              <AccessDetailsFields
                label="Destination Access Details"
                address={toAddress}
                propertyType={destinationPropertyType}
                onChangeElevator={onChangeDestinationElevator}
                onChangeStairs={onChangeDestinationStairs}
                onChangeParking={onChangeDestinationParking}
              />
            )}
          </>
        )}
      </View>

      {routeEstimate && (
        <View className="bg-blue-50 border border-blue-100 rounded-xl p-3 flex-row justify-between items-center mb-4">
          <View className="flex-row items-center">
            <Feather name="map" size={16} color="#1D4ED8" />
            <Text className="ml-2 text-blue-800 font-medium">
              {routeEstimate.distanceKm.toFixed(1)} km
            </Text>
          </View>
          <View className="flex-row items-center">
            <Feather name="clock" size={16} color="#1D4ED8" />
            <Text className="ml-2 text-blue-800 font-medium">
              {Math.round(routeEstimate.durationMinutes)} mins
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}
