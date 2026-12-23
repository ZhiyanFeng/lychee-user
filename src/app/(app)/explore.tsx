import React, { useEffect } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Container, Text, Layout } from '../../components/ui';
import { useColors } from '../../hooks/useColors';
import { spacing } from '../../../themes';
import { useAppDispatch, useAppSelector } from '../../store';
import { fetchServices, selectServices, MovingService } from '../../store/slices/servicesSlice';
import { fetchRfqLookups } from '../../store/slices/rfqLookupsSlice';
import {
  resetMovingRequest,
  setServiceId,
  setActiveWizard,
  selectActiveWizard,
  selectHasDraftData,
  type ActiveWizard,
} from '../../store/slices/movingRequestSlice';

// Local icon lookup keyed by `moving_services.code`, since the backend row
// has no icon column.
const SERVICE_ICONS: Record<string, string> = {
  RESIDENTIAL_MOVING: '🏠',
  SMALL_MOVING: '📦',
  TRASH_GARBAGE: 'dump-truck', // rendered via MaterialCommunityIcons
  PICKUP_DROPOFF: '🚗',
  COMMERCIAL_MOVING: '🏢',
  STORAGE_SOLUTIONS: '📥',
  ASSEMBLY_DISASSEMBLY: 'hammer-wrench', // rendered via MaterialCommunityIcons
};

// Codes whose `SERVICE_ICONS` value is a MaterialCommunityIcons glyph name
// rather than an emoji, so `renderIcon` knows which renderer to use.
const VECTOR_ICON_CODES = new Set(['dump-truck', 'hammer-wrench']);

// Services that kick off a step-by-step moving-request wizard when tapped.
const SERVICE_ROUTES: Record<string, string> = {
  RESIDENTIAL_MOVING: '/moving-request',
  SMALL_MOVING: '/moving-request/small-moving',
};

// Both wizards share one `movingRequestSlice` draft — this maps each
// service code to the `ActiveWizard` tag it owns (see
// `movingRequestSlice.ActiveWizard`), so only one wizard's in-progress
// state can be "live" in Redux at a time.
const SERVICE_WIZARDS: Record<string, Exclude<ActiveWizard, null>> = {
  RESIDENTIAL_MOVING: 'residential',
  SMALL_MOVING: 'smallMoving',
};

export default function ExploreScreen() {
  const colors = useColors();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const services = useAppSelector(selectServices);
  const activeWizard = useAppSelector(selectActiveWizard);
  const hasDraftData = useAppSelector(selectHasDraftData);
  const { loading, error } = useAppSelector((state) => state.services);

  useEffect(() => {
    dispatch(fetchServices());
    // Pre-warms the "create RFQ" wizard lookups (propertyTypes/parkingTypes/
    // geography) so they're already loaded by the time the user reaches the
    // moving-request wizard (thunk's `condition` guard makes this a no-op
    // if already fetched/in flight).
    dispatch(fetchRfqLookups());
  }, [dispatch]);

  // Shared by both branches of `handleServicePress` below: stores which
  // service/wizard was picked and navigates to its route. Pulled out so
  // the "discard draft?" confirmation can delay this exact sequence until
  // the user confirms, instead of duplicating it in both the confirm and
  // no-op-reset paths. `shouldReset` is false when resuming the same
  // in-progress wizard, so its draft survives the round trip.
  const proceedToService = (
    service: MovingService,
    wizard?: Exclude<ActiveWizard, null>,
    shouldReset?: boolean
  ) => {
    const route = SERVICE_ROUTES[service.code];
    if (wizard) {
      if (shouldReset) {
        dispatch(resetMovingRequest());
      }
      // Record which service/wizard the user picked so movingRequestSlice
      // already has it by the time they reach the moving-request screen.
      // The backend's createRfq contract expects a numeric serviceId.
      dispatch(setServiceId(Number(service.id)));
      dispatch(setActiveWizard(wizard));
    }
    router.push({ pathname: route, params: { serviceId: String(service.id) } } as any);
  };

  const handleServicePress = (service: MovingService) => {
    const route = SERVICE_ROUTES[service.code];
    if (!route) return;
    const wizard = SERVICE_WIZARDS[service.code];
    if (wizard) {
      // Only one wizard's draft can be resumable at a time once they share
      // one Redux tree. Reset only when the tapped service belongs to a
      // *different* wizard than whatever draft is currently stored — its
      // fields would otherwise leak into this wizard's submit payload.
      // Tapping the *same* service never resets (and never prompts),
      // regardless of `wizardStep`, so returning from a mid-wizard detour
      // (e.g. the "Create Profile" step, or backing out to Explore and
      // tapping back in) resumes exactly where the user left off instead
      // of landing back on a blank Step 1. An already-submitted draft is
      // never an issue here since submitting already calls
      // `resetMovingRequest` itself.
      const needsReset = activeWizard !== wizard;
      if (needsReset && hasDraftData) {
        // The user has actually typed/selected something into the current
        // draft — confirm before silently wiping it out from underneath
        // them, rather than losing their in-progress input.
        Alert.alert(
          'Discard your in-progress request?',
          "You've already entered some details for your current move request. Switching services will discard that input.",
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Discard',
              style: 'destructive',
              onPress: () => proceedToService(service, wizard, true),
            },
          ]
        );
        return;
      }
      proceedToService(service, wizard, needsReset);
      return;
    }
    // Other wizards (not yet wired to a shared draft) just get handed off
    // which service was picked via the route's params.
    router.push({ pathname: route, params: { serviceId: String(service.id) } } as any);
  };

  const renderIcon = (code: string) => {
    const icon = SERVICE_ICONS[code];
    if (icon && VECTOR_ICON_CODES.has(icon)) {
      return (
        <MaterialCommunityIcons
          name={icon as any}
          size={48}
          color={colors.primary}
          style={styles.serviceIconVector}
        />
      );
    }
    return <Text style={styles.serviceIcon}>{icon ?? '📦'}</Text>;
  };

  return (
    <Container>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <Layout spacing={spacing.lg}>
          <Text variant="title">Explore Services</Text>

          {loading && (
            <Text variant="caption" style={{ color: colors.text }}>
              Loading services...
            </Text>
          )}

          {error && (
            <Text variant="caption" style={{ color: '#FF3B30' }}>
              {error}
            </Text>
          )}

          {!loading && !error && services.length === 0 && (
            <Text variant="caption" style={{ color: colors.text, opacity: 0.7 }}>
              No services available right now.
            </Text>
          )}

          {services.map((service) => {
            const isPressable = Boolean(SERVICE_ROUTES[service.code]);
            const CardWrapper = isPressable ? TouchableOpacity : View;
            return (
              <CardWrapper
                key={service.id}
                style={[styles.serviceCard, { borderColor: colors.border }]}
                {...(isPressable
                  ? { onPress: () => handleServicePress(service), activeOpacity: 0.7 }
                  : {})}
              >
                {renderIcon(service.code)}
                <Text variant="body" style={styles.serviceTitle}>{service.name}</Text>
                <Text variant="caption" style={[styles.serviceDescription, { color: colors.text }]}>
                  {service.description}
                </Text>
              </CardWrapper>
            );
          })}
        </Layout>
      </ScrollView>
    </Container>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingVertical: spacing.lg,
  },
  serviceCard: {
    padding: spacing.lg,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    gap: spacing.sm,
  },
  serviceIcon: {
    fontSize: 48,
    marginBottom: spacing.sm,
  },
  serviceIconVector: {
    marginBottom: spacing.sm,
  },
  serviceTitle: {
    fontWeight: '600',
    fontSize: 18,
  },
  serviceDescription: {
    textAlign: 'center',
    opacity: 0.7,
  },
});
