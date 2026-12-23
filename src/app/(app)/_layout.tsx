import { TouchableOpacity } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../../hooks/useColors';

/**
 * Bid Detail's header-left back button. A plain `router.back()` doesn't
 * work here — this screen is a hidden Tab (`href: null`), and Tab
 * navigators don't keep a real back-stack the way a Stack's header does,
 * so `back()` resolves to the default/Home tab instead of the Bidding Feed
 * that actually opened this screen.
 *
 * `rfqId` (passed alongside `bidId` from open-request-feed.tsx's "View full
 * detail" handler) is passed in as a prop — reading it via
 * `useLocalSearchParams()` inside this component does NOT work, because
 * `headerLeft` is rendered by React Navigation's Header, which sits
 * *outside* expo-router's `<Route>` wrapper (the thing that provides
 * `LocalRouteParamsContext`). So this component would always see an empty
 * params object. Reading `route.params.rfqId` from the `options` function's
 * `route` argument below and passing it in as a prop sidesteps that
 * entirely.
 *
 * Also note this uses `router.navigate()`, not `router.replace()`:
 * expo-router's internal Tab router emulates REPLACE by changing the Tabs
 * navigator's `key`, which makes React Navigation treat it as a brand-new
 * navigator instance and reset to the initial/Home tab — the exact bug this
 * button exists to avoid. `navigate()` dispatches a plain NAVIGATE action
 * instead, which just focuses the target tab with the given params, with no
 * navigator remount.
 */
function BidDetailBackButton({ rfqId }: { rfqId?: string }) {
  const router = useRouter();
  const colors = useColors();

  return (
    <TouchableOpacity
      onPress={() =>
        rfqId
          ? router.navigate({ pathname: '/(app)/open-request-feed', params: { rfqId } })
          : router.back()
      }
      hitSlop={12}
      style={{ paddingHorizontal: 12 }}
    >
      <Ionicons name="chevron-back" size={24} color={colors.text} />
    </TouchableOpacity>
  );
}

/** The only screens that currently link to Mover Reviews — kept as a
 * closed union (rather than a bare `string`) so `router.navigate()` below
 * still gets real route-name type-checking. */
type MoverReviewsReturnTo = '/(app)/bid-detail' | '/(app)/open-request-feed' | '/(app)/move-details';

/**
 * Mover Reviews' header-left back button. Mover Reviews is reached from
 * three different places (a bid card's rating row in the Bidding Feed, the
 * "See all reviews" link on Bid Detail, and the "View Mover Reviews" button
 * on Move Details) — a plain `router.back()` can't know which one to
 * return to (and, per `BidDetailBackButton` above, resolves to the
 * default/Home tab anyway). So every caller instead passes `returnTo`
 * (the origin route name) and `returnParams` (that route's own params,
 * JSON-encoded since route params must be strings) alongside `moverId`.
 */
function MoverReviewsBackButton({
  returnTo,
  returnParams,
}: {
  returnTo?: string;
  returnParams?: string;
}) {
  const router = useRouter();
  const colors = useColors();

  const handlePress = () => {
    if (!returnTo) {
      router.back();
      return;
    }
    let params: Record<string, string> | undefined;
    try {
      params = returnParams ? JSON.parse(returnParams) : undefined;
    } catch {
      params = undefined;
    }
    router.navigate({ pathname: returnTo as MoverReviewsReturnTo, params });
  };

  return (
    <TouchableOpacity onPress={handlePress} hitSlop={12} style={{ paddingHorizontal: 12 }}>
      <Ionicons name="chevron-back" size={24} color={colors.text} />
    </TouchableOpacity>
  );
}

export default function AppLayout() {
  const colors = useColors();
  const router = useRouter();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.text,
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
        },
        headerStyle: {
          backgroundColor: colors.background,
        },
        headerTintColor: colors.text,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
            headerShown: false,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: 'Explore',
            headerShown: false,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'search' : 'search-outline'} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="bookings"
        options={{
          title: 'Bookings',
            headerShown: false,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'calendar' : 'calendar-outline'} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
            headerShown: false,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'person' : 'person-outline'} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="notifications"
        options={{
          title: 'Notifications',
          href: null,
        }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: 'Chat',
          href: null,
        }}
      />
      <Tabs.Screen
        name="move-details"
        options={{
          title: 'Move Details',
          href: null,
        }}
      />
      <Tabs.Screen
        name="open-request-feed"
        options={{
          title: 'Bidding Feed',
          href: null,
        }}
      />
      <Tabs.Screen
        name="bid-detail"
        options={({ route }) => ({
          title: 'Bid Details',
          // `href: null`'s hide-this-tab shortcut is only applied by
          // expo-router when `options` is a plain object (see
          // node_modules/expo-router/build/layouts/TabsClient.js) — it's
          // silently skipped for the function form `options` used here (we
          // need the function form to read `route.params` for the back
          // button below), so it must be done manually instead.
          tabBarItemStyle: { display: 'none' },
          tabBarButton: () => null,
          // The new sticky Accept/Decline bar needs to sit flush at the
          // bottom of the screen — `display: 'none'` here hides the tab
          // bar only while Bid Detail is the focused screen, restoring to
          // normal for every other hidden/visible tab.
          tabBarStyle: { display: 'none' },
          headerLeft: () => (
            <BidDetailBackButton rfqId={(route.params as { rfqId?: string } | undefined)?.rfqId} />
          ),
        })}
      />
      <Tabs.Screen
        name="rate-move"
        options={{
          title: 'Rate your move',
          href: null,
        }}
      />
      <Tabs.Screen
        name="mover-reviews"
        options={({ route }) => {
          const params = route.params as { returnTo?: string; returnParams?: string } | undefined;
          return {
            title: 'Mover Reviews',
            // Same `href: null` function-form limitation as bid-detail
            // above — hidden manually instead.
            tabBarItemStyle: { display: 'none' },
            tabBarButton: () => null,
            headerLeft: () => (
              <MoverReviewsBackButton returnTo={params?.returnTo} returnParams={params?.returnParams} />
            ),
          };
        }}
      />
    </Tabs>
  );
}
