import { useState } from 'react';
import type { GooglePlaceSelection, PropertyTypeOption } from '../../ui';
import type { AddressDetails } from '../../../store/slices/movingRequestSlice';
import { animateNextLayout } from './wizardAnimation';

export type Slot = 'from' | 'to';

export interface UseAddressPairSeed {
  fromAddress: AddressDetails | null;
  toAddress: AddressDetails | null;
  fromPropertyType: PropertyTypeOption | null;
  toPropertyType: PropertyTypeOption | null;
}

/**
 * Shared pickup/destination address + per-address property-type + Dynamic
 * Conditional Swap (Elevator/Stairs/Parking) state and handlers, used
 * identically by both `BookingFlow` (Residential) and
 * `SmallMovingWizardScreen` (Small Moving) — both wizards reuse the same
 * `Locations`/`Step2Schedule` step components and the same
 * `movingRequestSlice` draft shape, so this logic was previously
 * copy-pasted verbatim between the two. Each caller still owns seeding the
 * initial values from its own Redux selectors (so a remount re-seeds
 * correctly) and is responsible for calling `setFromAddress`/`setToAddress`/
 * `setSelectedPropertyTypeBySlot` directly only when it needs to (e.g.
 * nowhere currently — exposed mainly for symmetry/future use).
 */
export function useAddressPair(seed: UseAddressPairSeed) {
  const [fromAddress, setFromAddress] = useState<AddressDetails | null>(seed.fromAddress);
  const [toAddress, setToAddress] = useState<AddressDetails | null>(seed.toAddress);
  // Property type is picked via a bottom-sheet trigger, captured per
  // address since the pickup and destination properties can be different
  // kinds of buildings.
  const [selectedPropertyTypeBySlot, setSelectedPropertyTypeBySlot] = useState<
    Record<Slot, PropertyTypeOption | null>
  >({
    from: seed.fromPropertyType,
    to: seed.toPropertyType,
  });

  const handleSelectPlace = (slot: Slot, place: GooglePlaceSelection) => {
    const setter = slot === 'from' ? setFromAddress : setToAddress;
    const previous = slot === 'from' ? fromAddress : toAddress;
    setter({
      ...place,
      // Preserve any logistics fields the user already filled in if they
      // change the address search (e.g. picked the wrong suggestion first).
      stairsFlights: previous?.stairsFlights,
      parkingType: previous?.parkingType,
      hasElevator: previous?.hasElevator ?? null,
      parkingNotes: previous?.parkingNotes,
    });
  };

  const handleLogisticsChange = (slot: Slot, changes: Partial<AddressDetails>) => {
    const setter = slot === 'from' ? setFromAddress : setToAddress;
    setter((prev) => (prev ? { ...prev, ...changes } : prev));
  };

  // Tapping an address field's clear (✕) button — nulls out the resolved
  // address (and whatever property type/access details had been chosen for
  // it) so the field goes back to its empty, unselected state.
  const handleClearPlace = (slot: Slot) => {
    const setter = slot === 'from' ? setFromAddress : setToAddress;
    setter(null);
    setSelectedPropertyTypeBySlot((prev) => ({ ...prev, [slot]: null }));
  };

  // Shared by both slots: the same Smart Defaults apply whether it's the
  // pickup or destination property type being chosen.
  const buildAutoDefaultChanges = (option: PropertyTypeOption): Partial<AddressDetails> => {
    const changes: Partial<AddressDetails> = {};
    // Basement units almost always mean at least one flight of stairs, so
    // default it in rather than making the user re-declare something
    // implied by the property type itself.
    if (option.slug === 'basement') {
      changes.stairsFlights = 1;
    }
    if (option.askElevator) {
      // Reset rather than auto-default to `true`/`false` — the backend now
      // treats this address's `hasElevator` as required once the property
      // type asks for it, so force an explicit answer instead of silently
      // assuming one.
      changes.hasElevator = null;
    } else {
      // Not asked for this property type — any value sent is ignored and
      // overwritten to `false` server-side, so it's safe to default here.
      changes.hasElevator = false;
    }
    return changes;
  };

  const handleSelectPickupPropertyType = (option: PropertyTypeOption) => {
    animateNextLayout(); // Access Details section is about to appear/change shape.
    setSelectedPropertyTypeBySlot((prev) => ({ ...prev, from: option }));
    handleLogisticsChange('from', buildAutoDefaultChanges(option));
  };

  const handleSelectDestinationPropertyType = (option: PropertyTypeOption) => {
    animateNextLayout();
    setSelectedPropertyTypeBySlot((prev) => ({ ...prev, to: option }));
    handleLogisticsChange('to', buildAutoDefaultChanges(option));
  };

  // Elevator "Yes" hides/clears the Stairs selector entirely (stairsFlights
  // is forced to 0); "No (Walk-up)" reveals it, defaulting to 1 flight
  // unless the user had already picked a walk-up flight count before
  // toggling back and forth. Identical rule for both pickup and destination.
  const handleChangeElevator = (slot: Slot, hasElevator: boolean) => {
    animateNextLayout(); // Stairs selector is about to appear/disappear.
    const setter = slot === 'from' ? setFromAddress : setToAddress;
    setter((prev) => {
      if (!prev) return prev;
      if (hasElevator) {
        return { ...prev, hasElevator: true, stairsFlights: 0 };
      }
      return {
        ...prev,
        hasElevator: false,
        stairsFlights: prev.stairsFlights && prev.stairsFlights > 0 ? prev.stairsFlights : 1,
      };
    });
  };

  // Both addresses whose selected property type asked for an elevator
  // answer (`askElevator: true`) must have an explicit `hasElevator`
  // before advancing — the backend treats it as required once asked, and
  // `buildAutoDefaultChanges` deliberately resets it to `null` on property
  // type change rather than silently defaulting it.
  const elevatorAnswerMissing = (slot: Slot) => {
    const propertyType = selectedPropertyTypeBySlot[slot];
    const address = slot === 'from' ? fromAddress : toAddress;
    return Boolean(propertyType?.askElevator) && (address?.hasElevator ?? null) === null;
  };

  return {
    fromAddress,
    toAddress,
    setFromAddress,
    setToAddress,
    selectedPropertyTypeBySlot,
    setSelectedPropertyTypeBySlot,
    handleSelectPlace,
    handleLogisticsChange,
    handleClearPlace,
    handleSelectPickupPropertyType,
    handleSelectDestinationPropertyType,
    handleChangeElevator,
    elevatorAnswerMissing,
  };
}
