import { Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { animateNextLayout } from './wizardAnimation';

export interface UseWizardStepExitOptions {
  step: number;
  setStep: (updater: number | ((current: number) => number)) => void;
  setFormError: (message: string) => void;
  /**
   * Mirrors `selectHasDraftData`, but should read *local* wizard state
   * directly instead of the Redux draft — the Redux copy is only as fresh
   * as the last `persistDraftToStore()` call, so it can't be trusted to
   * reflect whatever's been typed/selected since then. Decides whether ✕
   * needs to confirm before discarding.
   */
  isDraftDirty: () => boolean;
  /** Snapshots current local state into Redux, pinning the resume step to 1. */
  persistDraftAtStep1: () => void;
  /** Clears the Redux draft (and flags the unmount-persist effect to skip itself). */
  discardDraft: () => void;
}

/**
 * Shared Step-1 "back"/"close" navigation for both booking wizards
 * (`BookingFlow` and `SmallMovingWizardScreen`) — both are only ever
 * entered from Explore's service cards, so leaving either one at Step 1
 * (whether via the back arrow or the ✕ close button) should return the
 * user to Explore specifically, not `/(app)`'s default Home tab. See
 * `BidDetailBackButton`'s doc comment in `app/(app)/_layout.tsx` for the
 * general pitfall this works around (tab navigators don't keep a real
 * back-stack, so `replace('/(app)')` always resolves to Home).
 */
export function useWizardStepExit({
  step,
  setStep,
  setFormError,
  isDraftDirty,
  persistDraftAtStep1,
  discardDraft,
}: UseWizardStepExitOptions) {
  const router = useRouter();

  const handleBack = () => {
    animateNextLayout();
    if (step > 1) {
      setFormError('');
      setStep((current) => current - 1);
      return;
    }
    // Leaving the wizard entirely at Step 1 — snapshot whatever's been
    // entered so far into Redux first, since the root layout's <Slot />
    // unmounts this screen on navigation and would otherwise silently wipe
    // it. Never destructive (and never prompts) — unlike the ✕ close
    // button, this is a "save and exit", not a "discard", so the draft
    // stays resumable.
    persistDraftAtStep1();
    router.replace('/(app)/explore');
  };

  // Cancels the booking flow outright (as opposed to `handleBack`'s "save
  // and exit"): if nothing's been entered yet there's nothing to lose, so
  // exit straight back to Explore; otherwise confirm first, since this
  // wipes the draft rather than leaving it resumable.
  const handleClose = () => {
    if (!isDraftDirty()) {
      router.replace('/(app)/explore');
      return;
    }
    Alert.alert('Discard booking?', "Your moving details won't be saved.", [
      { text: 'Keep Editing', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          discardDraft();
          router.replace('/(app)/explore');
        },
      },
    ]);
  };

  return { handleBack, handleClose };
}
