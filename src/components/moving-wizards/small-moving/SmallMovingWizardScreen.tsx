import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Container, Layout, Button, Text, formatPropertyTypeLabel } from '../../ui';
import { useColors } from '../../../hooks/useColors';
import { useAuth } from '../../../hooks';
import {
  BookingHeader,
  Locations,
  Schedule,
  useAddressPair,
  useWizardStepExit,
  animateNextLayout,
} from '../shared';
import { MoveSize, SMALL_MOVING_ROOMS_TO_MOVE_OPTIONS } from './MoveSize';
import { PhotoUpload } from './PhotoUpload';
import { ReviewSubmit } from './ReviewSubmit';
import { spacing } from '../../../../themes';
import { isFutureDate } from '../../../utils/date';
import { useRfqPhotoUpload } from '../../../hooks/useRfqPhotoUpload';
import { useAppDispatch, useAppSelector } from '../../../store';
import { fetchUser, selectUser, selectUserExists } from '../../../store/slices/userSlice';
import { fetchOpenRequests } from '../../../store/slices/openRequestSlice';
import { fetchRfqLookups, selectPropertyTypes } from '../../../store/slices/rfqLookupsSlice';
import { fetchServices, selectServices } from '../../../store/slices/servicesSlice';
import type { ParkingType } from '../../../store/slices/movingRequestSlice';
import type { AdditionalServiceType } from '../../../types';
import {
  setAddress,
  setOriginPropertyTypeId,
  setDestinationPropertyTypeId,
  setRoomsToMove,
  setWizardStep,
  setActiveWizard,
  setServiceId,
  setMoveDate,
  setTimeWindow,
  setDescription,
  setIsFlexibleDate,
  toggleAdditionalService,
  setPhotos,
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
  selectIsFlexibleDate,
  selectAdditionalServices,
  selectPhotos,
  selectSubmitting,
  selectSubmitError,
} from '../../../store/slices/movingRequestSlice';


// rfqs.move_date is a DATE column — validate the plain 'YYYY-MM-DD' shape
// client-side before ever sending it, same guard as BookingFlow.
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TOTAL_STEPS = 5;

const STEP_TITLES: Record<number, string> = {
  1: 'What Are You Moving?',
  2: 'Pickup & Route',
  3: 'Schedule & Details',
  4: 'Photos',
  5: 'Review & Submit',
};

/**
 * 5-step Small Moving RFQ creation wizard using the "Stitch-at-the-End"
 * photo upload pattern: photos are presigned + uploaded straight to S3 as
 * soon as they're picked in Step 4 (see `useRfqPhotoUpload`), and only
 * their resulting `s3ObjectKey`s are "stitched" into the final `POST
 * /rfqs` payload on Step 5's submit.
 *
 * Step 1 ("What Are You Moving?") directly collects the RFQ-level
 * `roomsToMove` field — only offering the two values the backend accepts
 * for this service (0 = few specific items, 1 = single room/dorm), via
 * `SMALL_MOVING_ROOMS_TO_MOVE_OPTIONS`. Property type (House/Townhouse/
 * Apartment/Basement/Storage Unit) is now a fully separate, per-address
 * concept selected independently in Steps 2-3, same as Residential.
 *
 * Steps 2-3 reuse the Residential Moving wizard's `Locations`/
 * `Schedule` components verbatim (same Google Places autocomplete,
 * property-type picker, and Dynamic Conditional Swap access-details
 * logic) — see `moving-wizards/residential/BookingFlow.tsx` for the canonical
 * reference this mirrors, including sharing the same `movingRequestSlice`
 * Redux draft (tagged `activeWizard: 'smallMoving'` so it doesn't collide
 * with Residential's draft — see `ActiveWizard` and `explore.tsx`'s
 * `handleServicePress`). Most fields (addresses, move date, time window,
 * notes, roomsToMove) still live in local state like `BookingFlow`'s do
 * and are only pushed into Redux right before navigating away or
 * submitting (see `persistDraftToStore`) — this means a failed submit can
 * retry instantly without re-uploading any photos. `isFlexibleDate` and
 * `additionalServices` are read/written straight from Redux instead, also
 * mirroring `BookingFlow`.
 *
 * `persistDraftToStore` snapshots the whole draft (addresses, schedule,
 * uploaded photos) into `movingRequestSlice` right before navigating to
 * `/profile/edit` or `/(auth)/login`, and local state is re-seeded from
 * it on mount — otherwise expo-router's `<Slot />` root layout would
 * unmount this screen on that navigation and silently wipe everything the
 * user had entered. See `handleCreateProfile`/`handleRegister` below.
 */
export function SmallMovingWizardScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { serviceId: serviceIdParam } = useLocalSearchParams<{ serviceId?: string }>();
  const { user: cognitoUser } = useAuth();
  const backendUser = useAppSelector(selectUser);
  const userExists = useAppSelector(selectUserExists);

  const savedFromAddress = useAppSelector(selectFromAddress);
  const savedToAddress = useAppSelector(selectToAddress);
  const savedOriginPropertyTypeId = useAppSelector(selectOriginPropertyTypeId);
  const savedDestinationPropertyTypeId = useAppSelector(selectDestinationPropertyTypeId);
  const savedRoomsToMove = useAppSelector(selectRoomsToMove);
  const savedWizardStep = useAppSelector(selectWizardStep);
  const savedMoveDate = useAppSelector(selectMoveDate);
  const savedTimeWindow = useAppSelector(selectTimeWindow);
  const savedDescription = useAppSelector(selectDescription);
  const savedPhotos = useAppSelector(selectPhotos);
  const isFlexibleDate = useAppSelector(selectIsFlexibleDate);
  const additionalServices = useAppSelector(selectAdditionalServices);
  const submitting = useAppSelector(selectSubmitting);
  const submitError = useAppSelector(selectSubmitError);

  // Steps 2-3 now show the FULL property-type catalog (House/Townhouse/
  // Apartment/Basement/Storage Unit) — same as Residential — since
  // property type and "how much are you moving" are fully decoupled
  // concepts under the new backend contract.
  const propertyTypes = useAppSelector(selectPropertyTypes);
  const savedPropertyType =
    propertyTypes.find((pt) => pt.id === savedOriginPropertyTypeId) ?? null;
  const savedDestinationPropertyType =
    propertyTypes.find((pt) => pt.id === savedDestinationPropertyTypeId) ?? null;

  const [step, setStep] = useState(savedWizardStep || 1);
  const [roomsToMove, setRoomsToMoveLocal] = useState<number | null>(savedRoomsToMove);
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
    fromPropertyType: savedPropertyType,
    toPropertyType: savedDestinationPropertyType,
  });
  const [moveDate, setMoveDateLocal] = useState(savedMoveDate);
  const [timeWindow, setTimeWindowLocal] = useState(savedTimeWindow);
  const [notes, setNotes] = useState(savedDescription);
  const [formError, setFormError] = useState('');
  const [pickerError, setPickerError] = useState<string | null>(null);

  const {
    photos,
    isUploading,
    pickFromLibrary,
    takePhoto,
    retryPhoto,
    removePhoto,
    movePhoto,
  } = useRfqPhotoUpload(savedPhotos);

  useEffect(() => {
    dispatch(fetchRfqLookups());
    // Pre-warms `services` (thunk's `condition` guard makes this a no-op if
    // Explore already fetched it) so `handleSwitchToResidential` below can
    // resolve Residential Moving's numeric `serviceId` without a loading
    // state of its own.
    dispatch(fetchServices());
  }, [dispatch]);

  const services = useAppSelector(selectServices);

  const handleSelectRoomsToMove = (value: number) => {
    animateNextLayout();
    setRoomsToMoveLocal(value);
  };

  // Redirects Step 1 to the Residential Moving wizard instead — mirrors
  // Explore's own service-switch flow (`proceedToService`): resets the
  // shared `movingRequestSlice` draft (this wizard's Step 1 selection is
  // the only input so far, so there's nothing worth confirming before
  // discarding it) and hands off `serviceId`/`activeWizard` so Residential's
  // `BookingFlow` starts clean rather than inheriting Small Moving's tag.
  const handleSwitchToResidential = () => {
    const residentialService = services.find((service) => service.code === 'RESIDENTIAL_MOVING');
    dispatch(resetMovingRequest());
    if (residentialService) {
      dispatch(setServiceId(Number(residentialService.id)));
    }
    dispatch(setActiveWizard('residential'));
    router.replace({
      pathname: '/moving-request',
      params: residentialService ? { serviceId: String(residentialService.id) } : undefined,
    } as any);
  };

  const handlePickFromLibrary = async () => {
    setPickerError(null);
    const result = await pickFromLibrary();
    if (result.error) setPickerError(result.error);
  };

  const handleTakePhoto = async () => {
    setPickerError(null);
    const result = await takePhoto();
    if (result.error) setPickerError(result.error);
  };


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
        photos.length > 0
    );

  const handleNext = () => {
    if (step === 1) {
      if (roomsToMove === null) {
        setFormError("Please select what you're moving");
        return;
      }
      setFormError('');
      animateNextLayout();
      setStep(2);
      return;
    }
    if (step === 2) {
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
      setStep(3);
      return;
    }
    if (step === 3) {
      if (!DATE_PATTERN.test(moveDate)) {
        setFormError('Please select your move date');
        return;
      }
      if (!isFutureDate(moveDate)) {
        setFormError("Please select a move date in the future — today's date can't be used.");
        return;
      }
      if (!timeWindow) {
        setFormError('Please choose a delivery time window');
        return;
      }
      setFormError('');
      animateNextLayout();
      setStep(4);
      return;
    }
    if (step === 4) {
      if (isUploading) {
        setFormError('Please wait for all photos to finish uploading.');
        return;
      }
      setFormError('');
      animateNextLayout();
      setStep(5);
    }
  };

  const handleToggleAdditionalService = (service: AdditionalServiceType) => {
    dispatch(toggleAdditionalService(service));
  };

  // Snapshots every field this wizard currently holds in local state into
  // `movingRequestSlice` — called right before navigating away to
  // `/profile/edit` or `/(auth)/login`, since expo-router's `<Slot />`
  // root layout unmounts this screen on that navigation (see the component
  // doc comment above). `isFlexibleDate`/`additionalServices` don't need
  // snapshotting since they're already read/written straight from Redux.
  // `stepOverride` lets the caller pin which step the wizard should resume
  // on next mount, regardless of which step is actually active right now
  // (mirrors `BookingFlow.persistDraftToStore`).
  const persistDraftToStore = (stepOverride?: number) => {
    if (fromAddress) dispatch(setAddress({ slot: 'from', address: fromAddress }));
    if (toAddress) dispatch(setAddress({ slot: 'to', address: toAddress }));
    dispatch(setOriginPropertyTypeId(selectedPropertyTypeBySlot.from?.id ?? null));
    dispatch(setDestinationPropertyTypeId(selectedPropertyTypeBySlot.to?.id ?? null));
    dispatch(setRoomsToMove(roomsToMove));
    dispatch(setMoveDate(moveDate));
    dispatch(setTimeWindow(timeWindow));
    dispatch(setDescription(notes));
    dispatch(setPhotos(photos));
    dispatch(setWizardStep(stepOverride ?? step));
    dispatch(setActiveWizard('smallMoving'));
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
  // the in-progress draft first (see `persistDraftToStore`) so nothing is
  // lost while the user is away completing their profile, and pins the
  // resume point to Step 5 (Review & Submit) so navigating back always
  // lands the user ready to tap "Submit RFQ" again, instead of restarting
  // the wizard from Step 1.
  const returnToWizardPath = `/moving-request/small-moving?serviceId=${serviceIdParam ?? ''}`;

  const handleCreateProfile = () => {
    persistDraftToStore(5);
    // Pass this exact route (with its `serviceId`) as `returnTo` rather
    // than relying on `router.back()` from `/profile/edit` — with two
    // separate wizards sharing similarly-named steps ("Pickup & Route"
    // appears in both), an ambiguous/stale back-stack entry could land the
    // user on the wrong wizard or a blank step instead of resuming here.
    router.push({
      pathname: '/profile/edit',
      params: { returnTo: returnToWizardPath },
    } as any);
  };

  // Navigates to Sign In for a guest (no Cognito account at all) who tries
  // to submit — this is a step *before* `handleCreateProfile` above, since
  // there's no backend `users` row to even check without a signed-in
  // Cognito user. Same draft-snapshot + `returnTo` mechanism: sign-in and
  // sign-up are both the same Google Hosted UI flow now, so `login.tsx`
  // sends them straight back here (Step 5), where tapping "Submit RFQ"
  // again naturally falls through to the profile-completion gate if they
  // still don't have a `users` row.
  const handleRegister = () => {
    persistDraftToStore(5);
    router.push({
      pathname: '/(auth)/login',
      params: { returnTo: returnToWizardPath },
    } as any);
  };

  const handleSubmit = async () => {
    if (!fromAddress || !toAddress) return;
    // Defense-in-depth: re-validate even on the final submit tap, in case
    // the app was left open past midnight since the date was picked back
    // on Step 3 — the backend's `@Future` moveDate would otherwise reject
    // ("crash") the request with a validation error.
    if (!isFutureDate(moveDate)) {
      setFormError("Please select a move date in the future — today's date can't be used.");
      setStep(3);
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
    // the backend has nothing to attach the request to. Mirrors
    // `BookingFlow.handleSubmit`'s gating exactly.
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
      handleCreateProfile(); // persists the draft before navigating away
      return;
    }

    persistDraftToStore();
    try {
      await dispatch(submitMovingRequest()).unwrap();

      // Refresh openRequestSlice so Home's Open Requests feed and the bids
      // screen we're about to navigate to both see this new RFQ right
      // away, instead of waiting for the next natural sync. Kept in its
      // own try/catch — this is a best-effort UI refresh, not part of the
      // submit itself, so a failure here (e.g. a transient network blip)
      // must not fall through to the outer `catch` and silently swallow
      // the success alert below for an RFQ that *did* submit successfully.
      // `OpenRequestSync` (app/_layout.tsx) will pick it up on the next
      // natural sync if this fails.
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
            // thanks to the `fetchOpenRequests` refresh above.
            router.replace('/(app)');
          },
        },
      ]);
    } catch {
      // Error text is surfaced via `selectSubmitError` below. Keep all
      // wizard state (including already-uploaded s3ObjectKeys) intact so
      // the user can retry without re-uploading photos.
    }
  };

  const needsAuth = !cognitoUser;
  const needsProfile = userExists === false;

  return (
    <Container style={step === 1 ? styles.moveSizeBackground : undefined}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.scrollContent, step === 2 && styles.scrollContentFill]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={step === 1 ? styles.moveSizeHeaderWrap : undefined}>
            <BookingHeader
              title={STEP_TITLES[step]}
              step={step}
              totalSteps={TOTAL_STEPS}
              onBack={handleBack}
              onClose={handleClose}
            />
          </View>
          <Layout spacing={spacing.lg} style={step === 2 && styles.layoutFill}>
            {formError ? (
              <Text variant="caption" style={{ color: '#FF3B30' }}>
                {formError}
              </Text>
            ) : null}

            {step === 1 && (
              <MoveSize
                value={roomsToMove}
                onSelectRoomsToMove={handleSelectRoomsToMove}
                onSwitchToResidential={handleSwitchToResidential}
              />
            )}

            {step === 2 && (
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
              />
            )}

            {step === 3 && (
              <Schedule
                moveDate={moveDate}
                onChangeMoveDate={setMoveDateLocal}
                timeWindow={timeWindow}
                onChangeTimeWindow={setTimeWindowLocal}
                notes={notes}
                onChangeNotes={setNotes}
                showSpecialtyItems={false}
                isFlexibleDate={isFlexibleDate}
                onChangeIsFlexibleDate={(value: boolean) => dispatch(setIsFlexibleDate(value))}
                additionalServices={additionalServices}
                onToggleAdditionalService={handleToggleAdditionalService}
              />
            )}

            {step === 4 && (
              <PhotoUpload
                photos={photos}
                onPickFromLibrary={handlePickFromLibrary}
                onTakePhoto={handleTakePhoto}
                onRetry={retryPhoto}
                onRemove={removePhoto}
                onMoveUp={(id) => movePhoto(id, 'up')}
                onMoveDown={(id) => movePhoto(id, 'down')}
                pickerError={pickerError}
              />
            )}

            {step === 5 && (
              <ReviewSubmit
                roomsToMoveLabel={
                  SMALL_MOVING_ROOMS_TO_MOVE_OPTIONS.find((o) => o.value === roomsToMove)?.label ??
                  null
                }
                fromAddress={fromAddress}
                toAddress={toAddress}
                pickupPropertyType={selectedPropertyTypeBySlot.from}
                destinationPropertyType={selectedPropertyTypeBySlot.to}
                moveDate={moveDate}
                timeWindow={timeWindow}
                notes={notes}
                photos={photos}
                submitError={submitError}
                needsProfile={needsProfile}
                needsAuth={needsAuth}
                onEditMoveType={() => setStep(1)}
                onEditAddresses={() => setStep(2)}
                onEditSchedule={() => setStep(3)}
                onEditPhotos={() => setStep(4)}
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
              borderTopWidth: step === 1 || step === 2 ? 1 : StyleSheet.hairlineWidth,
              borderTopColor: step === 1 || step === 2 ? '#E2E8F0' : colors.border,
              backgroundColor: step === 1 || step === 2 ? '#FFFFFF' : colors.background,
              paddingBottom: Math.max(insets.bottom, spacing.md),
            },
          ]}
        >
          {step < TOTAL_STEPS ? (
            <Button
              title={
                step === 1
                  ? 'Next: Pickup & Route'
                  : step === 2
                    ? 'Next: Schedule & Delivery'
                    : step === 3
                      ? 'Next: Photos'
                      : 'Next: Review'
              }
              onPress={handleNext}
              disabled={step === 4 && isUploading}
              style={step === 1 ? styles.moveSizeCta : undefined}
            />
          ) : needsAuth ? (
            <Button title="Create Account" onPress={handleRegister} />
          ) : needsProfile ? (
            <Button title="Create Profile" onPress={handleCreateProfile} />
          ) : (
            <Button
              title={submitting ? 'Submitting...' : 'Submit RFQ'}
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
  // Only applied on step 2 (`Locations`) — lets its map-preview card grow
  // to fill any leftover vertical space instead of leaving a dead gray
  // gap above the footer. Other steps keep their natural scroll height.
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
  // Step 1 ("What Are You Moving?") uses the same cool light-gray canvas
  // as Steps 2-3 (`Locations`/`Schedule`'s panel background) so its white
  // selection cards stand out — other steps keep Container's default
  // themed background.
  moveSizeBackground: {
    backgroundColor: '#F8FAFC',
  },
  // Gives Step 1's header its own solid white bar (contrasting with
  // `moveSizeBackground`'s gray canvas behind it), spanning the full
  // screen width by cancelling Container's 16px padding — same technique
  // `footer` uses above.
  moveSizeHeaderWrap: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: -16,
    paddingHorizontal: 16,
    paddingTop: spacing.sm,
    marginBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  // Overrides the default themed primary-color CTA with Step 1's
  // pixel-mandated `#0066FF` accent, matching `MoveSize`'s own palette.
  moveSizeCta: {
    backgroundColor: '#0066FF',
  },
});
