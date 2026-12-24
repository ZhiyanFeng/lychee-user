import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Container, Layout, Button, Text } from '../../ui';
import { useColors } from '../../../hooks/useColors';
import { useAuth } from '../../../hooks';
import { BookingHeader } from '../shared/BookingHeader';
import { Locations } from '../shared/Locations';
import { Step2Schedule, ROOMS_TO_MOVE_OPTIONS } from '../shared/Step2Schedule';
import { Step3Review } from './Step3Review';
import { useAddressPair } from '../shared/useAddressPair';
import { useWizardStepExit } from '../shared/useWizardStepExit';
import { animateNextLayout } from '../shared/wizardAnimation';
import { spacing } from '../../../../themes';
import { isFutureDate } from '../../../utils/date';
import { useAppDispatch, useAppSelector } from '../../../store';
import { fetchRfqLookups, selectPropertyTypes } from '../../../store/slices/rfqLookupsSlice';
import { fetchUser, selectUser, selectUserExists } from '../../../store/slices/userSlice';
import { fetchOpenRequests } from '../../../store/slices/openRequestSlice';
import {
  ParkingType,
  SpecialtyItem,
  setAddress,
  setOriginPropertyTypeId,
  setDestinationPropertyTypeId,
  setRoomsToMove,
  setWizardStep,
  setActiveWizard,
  setMoveDate,
  setTimeWindow,
  setDescription,
  setSpecialtyItems,
  setIsFlexibleDate,
  toggleAdditionalService,
  resetMovingRequest,
  submitMovingRequest,
  selectFromAddress,
  selectToAddress,
  selectOriginPropertyTypeId,
  selectDestinationPropertyTypeId,
  selectRoomsToMove,
  selectWizardStep,
  selectMoveDate,
  selectTimeWindow,
  selectDescription,
  selectSpecialtyItems,
  selectIsFlexibleDate,
  selectAdditionalServices,
  selectSubmitting,
  selectSubmitError,
} from '../../../store/slices/movingRequestSlice';
import type { AdditionalServiceType } from '../../../types';

// rfqs.move_date is a DATE column — validate the plain 'YYYY-MM-DD' shape
// client-side before ever sending it (the DatePickerModal only ever
// produces well-formed values, but this also guards the state seeded from
// Redux on re-entry).
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TOTAL_STEPS = 3;

const STEP_TITLES: Record<number, string> = {
  1: 'Pickup & Route',
  2: 'Schedule & Details',
  3: 'Review & Submit',
};

/**
 * Parent form-state manager for the 3-step hourly-billing/bidding booking
 * wizard:
 *   1. Locations & Pickup Scope — pickup address, pickup move scope
 *      (bottom-sheet picker), progressive pickup access details, and the
 *      destination address.
 *   2. Delivery Scope & Schedule — destination move scope, progressive
 *      destination access details (identical Dynamic Conditional Swap rules
 *      as step 1, via the shared `<AccessDetailsFields />`), the move date
 *      (calendar sheet), delivery time window, and heavy/special item notes.
 *   3. Review & Request Quotes — read-only summary, an hourly-bidding
 *      pricing explainer, and the final submit action.
 *
 * All step components are purely presentational — every field lives in
 * this component's state so nothing is lost moving back and forth between
 * steps, and is only pushed into Redux right before submit. Move-scope
 * selection and Elevator toggles call `animateNextLayout()` right before the
 * state update that reveals/hides the dependent Stairs/Access-Details
 * fields, so those transitions animate in smoothly instead of popping.
 */
export function BookingFlow() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const savedFromAddress = useAppSelector(selectFromAddress);
  const savedToAddress = useAppSelector(selectToAddress);
  const savedOriginPropertyTypeId = useAppSelector(selectOriginPropertyTypeId);
  const savedDestinationPropertyTypeId = useAppSelector(selectDestinationPropertyTypeId);
  const savedRoomsToMove = useAppSelector(selectRoomsToMove);
  const savedWizardStep = useAppSelector(selectWizardStep);
  const savedMoveDate = useAppSelector(selectMoveDate);
  const savedTimeWindow = useAppSelector(selectTimeWindow);
  const savedDescription = useAppSelector(selectDescription);
  const savedSpecialtyItems = useAppSelector(selectSpecialtyItems);
  const savedIsFlexibleDate = useAppSelector(selectIsFlexibleDate);
  const additionalServices = useAppSelector(selectAdditionalServices);
  const propertyTypes = useAppSelector(selectPropertyTypes);
  const savedPropertyType =
    propertyTypes.find((pt) => pt.id === savedOriginPropertyTypeId) ?? null;
  const savedDestinationPropertyType =
    propertyTypes.find((pt) => pt.id === savedDestinationPropertyTypeId) ?? null;
  const submitting = useAppSelector(selectSubmitting);
  const submitError = useAppSelector(selectSubmitError);
  const userExists = useAppSelector(selectUserExists);
  const backendUser = useAppSelector(selectUser);
  const { user: cognitoUser } = useAuth();

  const [step, setStep] = useState(savedWizardStep || 1);
  const {
    fromAddress,
    toAddress,
    selectedPropertyTypeBySlot,
    handleSelectPlace,
    handleLogisticsChange,
    handleClearPlace,
    handleSelectPickupPropertyType,
    handleSelectDestinationPropertyType,
    handleChangeElevator,
    elevatorAnswerMissing,
  } = useAddressPair({
    fromAddress: savedFromAddress,
    toAddress: savedToAddress,
    // Seed both slots from whatever property type was already saved (e.g.
    // navigating back into the wizard after completing a profile) —
    // previously only "from" was restored, which silently dropped Step 2's
    // destination property type / Access Details on remount.
    fromPropertyType: savedPropertyType,
    toPropertyType: savedDestinationPropertyType,
  });
  const [roomsToMove, setRoomsToMoveLocal] = useState<number | null>(savedRoomsToMove);
  const [moveDate, setMoveDateLocal] = useState(savedMoveDate);
  const [timeWindow, setTimeWindowLocal] = useState(savedTimeWindow);
  const [notes, setNotesLocal] = useState(savedDescription);
  const [specialtyItems, setSpecialtyItemsLocal] = useState<SpecialtyItem[]>(savedSpecialtyItems);
  // The "add a new item" draft row (name + quantity, before it's committed
  // into `specialtyItems` above) — lifted up here, like every other wizard
  // field, since `Step2Schedule` (and `SpecialtyItemsFields` inside it) only
  // renders while `step === 2` and would otherwise wipe an in-progress draft
  // the moment the user taps "Next"/"Back" before pressing "Add Item".
  const [specialtyItemDraftName, setSpecialtyItemDraftName] = useState('');
  const [specialtyItemDraftQuantity, setSpecialtyItemDraftQuantity] = useState(1);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    // Bootstraps movingServices/propertyTypes/parkingTypes/geography for
    // this wizard — `condition` guard makes this a no-op if already
    // fetched/in flight.
    dispatch(fetchRfqLookups());
  }, [dispatch]);



  // Mirrors `selectHasDraftData`, but reads *local* wizard state directly
  // instead of the Redux draft — the Redux copy is only as fresh as the
  // last `persistDraftToStore()` call, so it can't be trusted to reflect
  // whatever's been typed/selected since then. Used to decide whether ✕
  // needs to confirm before discarding.
  const isDraftDirty = () =>
    Boolean(
      fromAddress ||
        toAddress ||
        selectedPropertyTypeBySlot.from ||
        selectedPropertyTypeBySlot.to ||
        roomsToMove !== null ||
        moveDate ||
        timeWindow ||
        notes.trim() ||
        specialtyItems.length > 0
    );

  const handleAddSpecialtyItem = (item: SpecialtyItem) => {
    setSpecialtyItemsLocal((prev) => [...prev, item]);
  };

  const handleRemoveSpecialtyItem = (index: number) => {
    setSpecialtyItemsLocal((prev) => prev.filter((_, i) => i !== index));
  };

  // Pushes every field currently held in local wizard state into
  // `movingRequestSlice` so it survives even if this screen gets unmounted
  // (e.g. the root layout's <Slot /> doesn't keep previously-pushed routes
  // mounted the way a native <Stack /> would). On remount, `BookingFlow`
  // re-seeds its local state from these same Redux selectors
  // (`savedFromAddress`, `savedToAddress`, etc.), so nothing is lost.
  // `stepOverride` lets a caller pin which step the wizard should resume on
  // next time it mounts, regardless of which step is actually active right
  // now (see `handleCreateProfile`).
  const persistDraftToStore = (stepOverride?: number) => {
    if (fromAddress) dispatch(setAddress({ slot: 'from', address: fromAddress }));
    if (toAddress) dispatch(setAddress({ slot: 'to', address: toAddress }));
    dispatch(setOriginPropertyTypeId(selectedPropertyTypeBySlot.from?.id ?? null));
    dispatch(setDestinationPropertyTypeId(selectedPropertyTypeBySlot.to?.id ?? null));
    dispatch(setRoomsToMove(roomsToMove));
    dispatch(setMoveDate(moveDate));
    dispatch(setTimeWindow(timeWindow));
    dispatch(setDescription(notes));
    dispatch(setSpecialtyItems(specialtyItems));
    dispatch(setWizardStep(stepOverride ?? step));
    dispatch(setActiveWizard('residential'));
  };

  // `persistDraftToStore` is only ever explicitly called from specific
  // handlers (Step 1's "exit", "Create Profile"/"Register", and final
  // submit) — but the user can also leave this screen in ways none of
  // those handlers see at all: the native iOS swipe-back gesture, the
  // Android hardware back button, or switching tabs mid-wizard all pop/
  // unmount this screen directly without going through `handleBack`. Keep
  // a ref to the latest closure so an unconditional unmount effect below
  // can always persist whatever's currently in local state, using
  // whichever step the user actually left on (not a hardcoded one).
  const persistDraftToStoreRef = useRef(persistDraftToStore);
  persistDraftToStoreRef.current = persistDraftToStore;

  // Set right before a successful submit's own `resetMovingRequest()` so
  // the unmount effect below doesn't resurrect the just-cleared draft from
  // this component's (now-stale) local state on its way out.
  const skipPersistOnUnmountRef = useRef(false);

  useEffect(() => {
    return () => {
      if (!skipPersistOnUnmountRef.current) {
        persistDraftToStoreRef.current();
      }
    };
  }, []);

  const { handleBack, handleClose } = useWizardStepExit({
    step,
    setStep,
    setFormError,
    isDraftDirty,
    persistDraftAtStep1: () => persistDraftToStore(1),
    discardDraft: () => {
      skipPersistOnUnmountRef.current = true;
      dispatch(resetMovingRequest());
    },
  });

  // Navigates to the profile-creation screen rather than submitting. Saves
  // the in-progress draft to Redux first (see `persistDraftToStore`) so the
  // wizard's data is never lost while the user is away completing their
  // profile. Explicitly pins the resume point to Step 3 (Review & Submit)
  // — this is only ever reachable from the Step 3 "Create Profile"
  // prompt/banner, and pinning it directly (rather than trusting whatever
  // `step` happens to be) means navigating back always lands the user on
  // the review screen, ready to tap "Submit Move Request", instead of
  // restarting the wizard from Step 1.
  const handleCreateProfile = () => {
    persistDraftToStore(3);
    // See `SmallMovingWizardScreen.handleCreateProfile` for why this is an
    // explicit `returnTo` rather than relying on `router.back()`.
    router.push({
      pathname: '/profile/edit',
      params: { returnTo: '/moving-request' },
    } as any);
  };

  // Navigates to Sign In for a guest (no Cognito account at all) who tries
  // to submit — checked ahead of `handleCreateProfile`'s profile-completion
  // gate, since there's no backend `users` row to even check without a
  // signed-in Cognito user. Same draft-snapshot + `returnTo` mechanism as
  // `SmallMovingWizardScreen.handleRegister`: sign-in/sign-up are both the
  // same Google Hosted UI flow now, so `login.tsx` sends them straight
  // back to Step 3 (Review & Submit).
  const handleRegister = () => {
    persistDraftToStore(3);
    router.push({
      pathname: '/(auth)/login',
      params: { returnTo: '/moving-request' },
    } as any);
  };

  const handleNext = () => {
    if (step === 1) {
      if (!fromAddress || !toAddress) {
        setFormError('Please select both the pickup and destination addresses from the suggestions');
        return;
      }
      if (!selectedPropertyTypeBySlot.from || !selectedPropertyTypeBySlot.to) {
        setFormError('Please select a property type for both the pickup and destination addresses');
        return;
      }
      if (elevatorAnswerMissing('from') || elevatorAnswerMissing('to')) {
        setFormError('Please answer the Elevator question for both addresses');
        return;
      }
      setFormError('');
      animateNextLayout();
      setStep(2);
      return;
    }
    if (step === 2) {
      if (!DATE_PATTERN.test(moveDate)) {
        setFormError('Please select your move date');
        return;
      }
      // Backend's `moveDate` column is `@Future` (LocalDate) — today's date
      // is rejected, not just past dates, so this must match exactly or
      // the submit request will crash the backend with a validation error.
      if (!isFutureDate(moveDate)) {
        setFormError("Please select a move date in the future — today's date can't be used.");
        return;
      }
      if (!timeWindow) {
        setFormError('Please choose a delivery time window');
        return;
      }
      if (roomsToMove === null) {
        setFormError('Please let us know how much you are moving');
        return;
      }
      setFormError('');
      animateNextLayout();
      setStep(3);
    }
  };

  const handleSubmit = async () => {
    if (!fromAddress || !toAddress) return;
    // Defense-in-depth: re-validate even on the final submit tap, in case
    // the app was left open past midnight since the user picked the date
    // back on step 2 — the backend's `@Future` moveDate would otherwise
    // reject ("crash") the request with a validation error.
    if (!isFutureDate(moveDate)) {
      setFormError("Please select a move date in the future — today's date can't be used.");
      setStep(2);
      return;
    }

    // Require a Cognito account before anything else — this wizard is
    // browsable as a guest, but there's nothing to check/create a `users`
    // row against without one. Checked ahead of the profile-completion gate
    // below, since `userExists` is meaningless (and `fetchUser()` would
    // just fail unauthenticated) for a signed-out visitor.
    if (!cognitoUser) {
      setFormError('Please create an account before submitting a move request.');
      handleRegister(); // persists the draft before navigating away
      return;
    }

    // Force profile completion before submitting an RFQ — movers need a
    // name/phone number to reach the requester, and without a `users` row
    // the backend has nothing to attach the request to.
    let hasProfile = userExists;
    if (hasProfile === null) {
      // Not checked yet (e.g. UserSync hasn't resolved on a very fast tap)
      // — check now rather than letting a stale null slip through.
      try {
        await dispatch(fetchUser()).unwrap();
        hasProfile = true;
      } catch (err: any) {
        hasProfile = err?.notFound ? false : null;
      }
    }
    if (hasProfile === false) {
      setFormError('Please complete your profile before submitting a move request.');
      handleCreateProfile(); // persists the draft to Redux before navigating away
      return;
    }

    persistDraftToStore();
    try {
      await dispatch(submitMovingRequest()).unwrap();

      // Refresh openRequestSlice so Home's Open Requests feed sees this new
      // RFQ right away, instead of waiting for the next natural sync. Kept
      // in its own try/catch — this is a best-effort UI refresh, not part
      // of the submit itself, so a failure here (e.g. a transient network
      // blip) must not fall through to the outer `catch` and silently
      // swallow the success alert below for an RFQ that *did* submit
      // successfully. `OpenRequestSync` (app/_layout.tsx) will pick it up
      // on the next natural sync if this fails.
      if (backendUser?.id) {
        try {
          await dispatch(fetchOpenRequests(backendUser.id)).unwrap();
        } catch (err) {
          console.log('Failed to refresh open requests after submit', err);
        }
      }

      Alert.alert('Request Submitted!', 'Movers can now start bidding on your move.', [
        {
          text: 'OK',
          onPress: () => {
            // Clears any snapshot saved via `persistDraftToStore` so a
            // future visit to this wizard never resumes a stale, already-
            // submitted draft. Also tells the unmount effect to skip its
            // own persist, so this reset isn't immediately undone by
            // stale local state on the way out.
            skipPersistOnUnmountRef.current = true;
            dispatch(resetMovingRequest());
            // Land back on Home (rather than the bids screen) — Home's
            // Home's Open Requests feed already shows the new RFQ immediately
            // thanks to the `fetchOpenRequests` refresh above, and the
            // bids feed stays reachable from there. Mirrors
            // `SmallMovingWizardScreen.handleSubmit`.
            router.replace('/(app)');
          },
        },
      ]);
    } catch {
      // Error text is surfaced via `selectSubmitError` below. Keep all
      // wizard state intact so the user can retry without re-entering
      // anything.
    }
  };

  const needsAuth = !cognitoUser;
  const needsProfile = userExists === false;

  return (
    <Container style={step === 2 ? styles.scheduleBackground : undefined}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.scrollContent, step === 1 && styles.scrollContentFill]}
          keyboardShouldPersistTaps="handled"
        >
          <BookingHeader
            title={STEP_TITLES[step]}
            step={step}
            totalSteps={TOTAL_STEPS}
            onBack={handleBack}
            onClose={handleClose}
          />
          <Layout spacing={spacing.lg} style={step === 1 && styles.layoutFill}>
            {formError ? (
              <Text variant="caption" style={{ color: '#FF3B30' }}>
                {formError}
              </Text>
            ) : null}

            {step === 1 && (
              <Locations
                fromAddress={fromAddress}
                toAddress={toAddress}
                pickupPropertyType={selectedPropertyTypeBySlot.from}
                destinationPropertyType={selectedPropertyTypeBySlot.to}
                propertyTypes={propertyTypes}
                onSelectPlace={handleSelectPlace}
                onClearPlace={handleClearPlace}
                onSelectPickupPropertyType={handleSelectPickupPropertyType}
                onChangePickupElevator={(hasElevator) => handleChangeElevator('from', hasElevator)}
                onChangePickupStairs={(count) => handleLogisticsChange('from', { stairsFlights: count })}
                onChangePickupParking={(parkingType: ParkingType) =>
                  handleLogisticsChange('from', { parkingType })
                }
                onSelectDestinationPropertyType={handleSelectDestinationPropertyType}
                onChangeDestinationElevator={(hasElevator) => handleChangeElevator('to', hasElevator)}
                onChangeDestinationStairs={(count) =>
                  handleLogisticsChange('to', { stairsFlights: count })
                }
                onChangeDestinationParking={(parkingType: ParkingType) =>
                  handleLogisticsChange('to', { parkingType })
                }
                pickupLabel="Pickup Property Type"
                destinationLabel="Destination Property Type"
              />
            )}

            {step === 2 && (
              <Step2Schedule
                moveDate={moveDate}
                onChangeMoveDate={setMoveDateLocal}
                timeWindow={timeWindow}
                onChangeTimeWindow={setTimeWindowLocal}
                notes={notes}
                onChangeNotes={setNotesLocal}
                specialtyItems={specialtyItems}
                onAddSpecialtyItem={handleAddSpecialtyItem}
                onRemoveSpecialtyItem={handleRemoveSpecialtyItem}
                specialtyItemDraftName={specialtyItemDraftName}
                onChangeSpecialtyItemDraftName={setSpecialtyItemDraftName}
                specialtyItemDraftQuantity={specialtyItemDraftQuantity}
                onChangeSpecialtyItemDraftQuantity={setSpecialtyItemDraftQuantity}
                isFlexibleDate={savedIsFlexibleDate}
                onChangeIsFlexibleDate={(value: boolean) => dispatch(setIsFlexibleDate(value))}
                additionalServices={additionalServices}
                onToggleAdditionalService={(service: AdditionalServiceType) =>
                  dispatch(toggleAdditionalService(service))
                }
                roomsToMove={roomsToMove}
                onChangeRoomsToMove={setRoomsToMoveLocal}
              />
            )}

            {step === 3 && (
              <Step3Review
                fromAddress={fromAddress}
                toAddress={toAddress}
                pickupPropertyType={selectedPropertyTypeBySlot.from}
                destinationPropertyType={selectedPropertyTypeBySlot.to}
                moveDate={moveDate}
                timeWindow={timeWindow}
                notes={notes}
                specialtyItems={specialtyItems}
                roomsToMoveLabel={
                  ROOMS_TO_MOVE_OPTIONS.find((option) => option.value === roomsToMove)?.label ?? null
                }
                submitError={submitError}
                needsProfile={needsProfile}
                needsAuth={needsAuth}
              />
            )}
          </Layout>
        </ScrollView>

        {/* Sticky bottom footer: keeps the Next/Submit action pinned to the
            bottom of every step instead of scrolling away with the content
            above. */}
        <View
          style={[
            styles.footer,
            {
              borderTopWidth: step === 1 ? 1 : StyleSheet.hairlineWidth,
              borderTopColor: step === 1 ? '#E2E8F0' : colors.border,
              backgroundColor: step === 1 ? '#FFFFFF' : colors.background,
              paddingBottom: Math.max(insets.bottom, spacing.md),
            },
          ]}
        >
          {step < TOTAL_STEPS ? (
            <Button
              title={step === 1 ? 'Next: Schedule & Delivery' : 'Next: Review & Request Quotes'}
              onPress={handleNext}
              disabled={step === 2 && (!moveDate || !timeWindow)}
            />
          ) : needsAuth ? (
            <Button title="Create Account" onPress={handleRegister} />
          ) : needsProfile ? (
            <Button title="Create Profile" onPress={handleCreateProfile} />
          ) : (
            <Button
              title={submitting ? 'Submitting...' : 'Submit Move Request'}
              onPress={handleSubmit}
              disabled={submitting}
              loading={submitting}
            />
          )}
        </View>
      </KeyboardAvoidingView>
    </Container>
  );
}

const styles = StyleSheet.create({
  keyboardView: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingVertical: spacing.lg,
  },
  // Only applied on step 1 (`Locations`) — lets its map-preview card grow
  // to fill any leftover vertical space instead of leaving a dead gray
  // gap above the footer (see `Locations`'s `root`/`mapPreviewCard`
  // styles). Other steps keep their natural (non-stretched) scroll height.
  scrollContentFill: {
    flexGrow: 1,
  },
  layoutFill: {
    flex: 1,
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.md,
    marginHorizontal: -16, // Cancels Container's 16px padding so the
    // footer's border/background span the full screen width.
    paddingHorizontal: 16,
  },
  // Step 2 ("Schedule & Details") uses a light gray canvas so its white
  // bordered cards stand out, matching the redesigned card-based layout —
  // other steps keep Container's default themed background.
  scheduleBackground: {
    backgroundColor: '#F9FAFB',
  },
});

