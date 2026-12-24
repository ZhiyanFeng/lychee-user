import React, { useCallback } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, Alert, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Text } from '../../components/ui';
import { useAppDispatch, useAppSelector } from '../../store';
import { fetchServices, selectServices, MovingService } from '../../store/slices/servicesSlice';
import { fetchRfqLookups } from '../../store/slices/rfqLookupsSlice';
import { fetchBidsForRfq, selectBidsForRfq } from '../../store/slices/bidSlice';
import { selectBiddingRequests } from '../../store/slices/openRequestSlice';
import {
  resetMovingRequest,
  setServiceId,
  setActiveWizard,
  selectActiveWizard,
  selectHasDraftData,
  type ActiveWizard,
} from '../../store/slices/movingRequestSlice';

/**
 * Fixed "Select a Service" tiles — unlike the old screen (which rendered
 * one card per `moving_services` row returned by the backend), product
 * only wants these 3 promoted here; everything else the backend may also
 * return (trash/garbage, pickup/dropoff, commercial, storage) stays
 * reachable elsewhere rather than cluttering this screen. `code` is
 * matched against the fetched `services` list purely to resolve the
 * numeric `serviceId` the RFQ wizard requires.
 */
const SERVICE_CARDS: {
  code: string;
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  badgeColor: string;
}[] = [
  {
    code: 'RESIDENTIAL_MOVING',
    title: 'Residential Moving',
    subtitle: 'Full-home & apartment moves with truck and crew',
    icon: 'home-outline',
    iconColor: '#2563EB',
    badgeColor: '#EFF6FF',
  },
  {
    code: 'SMALL_MOVING',
    title: 'Small Moving & Delivery',
    subtitle: 'Furniture, appliances, store & Marketplace pickups',
    icon: 'cube-outline',
    iconColor: '#D97706',
    badgeColor: '#FEF3C7',
  },
  {
    code: 'ASSEMBLY_DISASSEMBLY',
    title: 'Furniture Assembly',
    subtitle: 'IKEA, beds, wardrobes, desks & gym equipment setup',
    icon: 'build-outline',
    iconColor: '#7C3AED',
    badgeColor: '#F3E8FF',
  },
];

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
  const router = useRouter();
  const dispatch = useAppDispatch();
  const services = useAppSelector(selectServices);
  const activeWizard = useAppSelector(selectActiveWizard);
  const hasDraftData = useAppSelector(selectHasDraftData);
  const biddingRequests = useAppSelector(selectBiddingRequests);
  const activeRfq = biddingRequests[0] ?? null;
  const bidCount = useAppSelector(selectBidsForRfq(activeRfq?.id)).length;

  React.useEffect(() => {
    dispatch(fetchServices());
    // Pre-warms the "create RFQ" wizard lookups (propertyTypes/parkingTypes/
    // geography) so they're already loaded by the time the user reaches the
    // moving-request wizard (thunk's `condition` guard makes this a no-op
    // if already fetched/in flight).
    dispatch(fetchRfqLookups());
  }, [dispatch]);

  // Keeps the active-quote card's bid count fresh (mirrors Home's own
  // refetch-on-focus — see index.tsx) without requiring the user to have
  // already opened that RFQ's Live Bidding Feed once to warm the cache.
  useFocusEffect(
    useCallback(() => {
      if (activeRfq) {
        dispatch(fetchBidsForRfq(activeRfq.id));
      }
    }, [dispatch, activeRfq])
  );

  // Shared by both branches of `handleServicePress` below: stores which
  // service/wizard was picked and navigates to its route. Pulled out so
  // the "discard draft?" confirmation can delay this exact sequence until
  // the user confirms, instead of duplicating it in both the confirm and
  // no-op-reset paths. `shouldReset` is false when resuming the same
  // in-progress wizard, so its draft survives the round trip.
  const proceedToService = (
    service: MovingService,
    route: string,
    wizard?: Exclude<ActiveWizard, null>,
    shouldReset?: boolean
  ) => {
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

  const handleServicePress = (code: string) => {
    const route = SERVICE_ROUTES[code];
    if (!route) {
      // No wizard built yet for this service (e.g. Furniture Assembly) —
      // tell the user rather than silently doing nothing.
      Alert.alert('Coming soon', "This service isn't available to book yet — check back soon!");
      return;
    }
    const service = services.find((s) => s.code === code);
    if (!service) {
      // Services list hasn't loaded yet (or the backend doesn't have this
      // code registered) — nothing we can navigate to with a real serviceId.
      Alert.alert('Please try again', "We're still loading services — try again in a moment.");
      return;
    }
    const wizard = SERVICE_WIZARDS[code];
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
              onPress: () => proceedToService(service, route, wizard, true),
            },
          ]
        );
        return;
      }
      proceedToService(service, route, wizard, needsReset);
      return;
    }
    // Other wizards (not yet wired to a shared draft) just get handed off
    // which service was picked via the route's params.
    router.push({ pathname: route, params: { serviceId: String(service.id) } } as any);
  };

  const handleOpenActiveQuote = () => {
    if (!activeRfq) return;
    router.push({ pathname: '/(app)/open-request-feed', params: { rfqId: activeRfq.id } });
  };

  return (
    <View style={styles.screen}>
      <SafeAreaView style={styles.brandSafeArea} edges={['top']}>
        <View style={styles.brandBar}>
          <Image source={require('../../assets/lychee.png')} style={styles.brandLogo} />
          <Text style={styles.brandWordmark}>Lychee Move</Text>
        </View>
      </SafeAreaView>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Page title */}
        <Text style={styles.title}>Explore Services</Text>
        <Text style={styles.subtitle}>Compare upfront quotes from verified local movers</Text>

        {/* Active quote status card — only rendered when the user has an
            open/bidding RFQ; no placeholder/promo banner otherwise. */}
        {activeRfq ? (
          <TouchableOpacity
            style={styles.activeQuoteCard}
            onPress={handleOpenActiveQuote}
            activeOpacity={0.7}
          >
            <View style={styles.activeQuoteTextColumn}>
              <Text style={styles.activeQuoteTitle} numberOfLines={1}>
                Active Quote: {activeRfq.serviceName}
              </Text>
              <Text style={styles.activeQuoteSubtitle}>
                {bidCount} Bid{bidCount === 1 ? '' : 's'} Received
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color="#2563EB" />
          </TouchableOpacity>
        ) : null}

        {/* Select a Service */}
        <Text style={styles.sectionTitle}>Select a Service</Text>
        <View style={styles.serviceList}>
          {SERVICE_CARDS.map((card) => (
            <TouchableOpacity
              key={card.code}
              style={styles.serviceCard}
              onPress={() => handleServicePress(card.code)}
              activeOpacity={0.7}
            >
              <View style={[styles.iconBadge, { backgroundColor: card.badgeColor }]}>
                <Ionicons name={card.icon} size={26} color={card.iconColor} />
              </View>
              <View style={styles.serviceTextColumn}>
                <Text style={styles.serviceTitle}>{card.title}</Text>
                <Text style={styles.serviceSubtitle} numberOfLines={2}>
                  {card.subtitle}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
            </TouchableOpacity>
          ))}
        </View>

        {/* Why book with us */}
        <View style={styles.trustCard}>
          <Text style={styles.trustTitle}>Why book with us</Text>

          <View style={styles.trustRow}>
            <Ionicons name="shield-checkmark" size={20} color="#16A34A" style={styles.trustIcon} />
            <Text style={styles.trustText}>Background-checked & insured movers</Text>
          </View>

          <View style={styles.trustRow}>
            <Ionicons name="pricetag" size={20} color="#2563EB" style={styles.trustIcon} />
            <Text style={styles.trustText}>Compare multiple quotes with no obligation</Text>
          </View>

          <View style={styles.trustRow}>
            <Ionicons name="chatbubbles" size={20} color="#7C3AED" style={styles.trustIcon} />
            <Text style={styles.trustText}>Direct in-app messaging with your crew</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  brandSafeArea: {
    backgroundColor: '#FFFFFF',
  },
  brandBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  brandLogo: {
    width: 28,
    height: 28,
    borderRadius: 8,
    marginRight: 10,
  },
  brandWordmark: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 32,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: '#111827',
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 4,
    marginBottom: 20,
  },
  activeQuoteCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#EFF6FF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    marginBottom: 20,
  },
  activeQuoteTextColumn: {
    flex: 1,
    marginRight: 12,
  },
  activeQuoteTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1E3A8A',
  },
  activeQuoteSubtitle: {
    fontSize: 13,
    color: '#2563EB',
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 10,
  },
  serviceList: {
    gap: 12,
    marginBottom: 20,
  },
  serviceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  iconBadge: {
    width: 50,
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  serviceTextColumn: {
    flex: 1,
    marginRight: 8,
  },
  serviceTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },
  serviceSubtitle: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 2,
  },
  trustCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  trustTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 12,
  },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  trustIcon: {
    marginRight: 10,
  },
  trustText: {
    fontSize: 13,
    color: '#374151',
    flex: 1,
  },
});
