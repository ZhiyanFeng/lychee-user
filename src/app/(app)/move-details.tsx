import React from 'react';
import { View, StyleSheet, Linking, ScrollView } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Container, Text, Button } from '../../components/ui';
import { useAppSelector } from '../../store';
import { useTheme, useAcceptedBid } from '../../hooks';
import { selectOpenRequests } from '../../store/slices/openRequestSlice';
import { formatBidPrice } from '../../utils/bid';
import { formatDisplayDate } from '../../utils/date';
import { SPACING, FONT_SIZES } from '../../constants';

/**
 * Move Details screen for a single `CONFIRMED` RFQ — reached from the Home
 * feed's Today's/Upcoming Move card and the Bookings tab's "View Move
 * Details" button. Mover name/accepted rate come from whichever bid is
 * `ACCEPTED` on this RFQ (see `useAcceptedBid`); there's no assigned-mover
 * endpoint with phone/crew/truck-size fields yet, so those are omitted.
 */
export default function MoveDetailsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { rfqId } = useLocalSearchParams<{ rfqId: string }>();

  const requests = useAppSelector(selectOpenRequests);
  const rfq = requests.find((item) => item.id === rfqId);
  const acceptedBid = useAcceptedBid(rfqId);

  const handleMessage = () => {
    router.push('/(app)/chat');
  };

  const handleCall = () => {
    Linking.openURL('tel:').catch(() => undefined);
  };

  if (!rfq) {
    return (
      <Container>
        <View style={styles.centered}>
          <Text variant="body">This move could no longer be found.</Text>
        </View>
      </Container>
    );
  }

  return (
    <Container>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.badge, { backgroundColor: colors.success }]}>
          <Text style={styles.badgeText}>{rfq.status}</Text>
        </View>

        <Text variant="title">{rfq.serviceName || 'Moving Request'}</Text>
        <Text variant="body" style={{ color: colors.text }}>
          {formatDisplayDate(rfq.moveDate)}
        </Text>

        <View style={[styles.section, { borderColor: colors.border }]}>
          <Text variant="caption" style={[styles.sectionLabel, { color: colors.text }]}>
            ROUTE
          </Text>
          <Text variant="body">{rfq.originAddress.formattedAddress}</Text>
          <Text variant="body" style={{ opacity: 0.6 }}>
            ↓
          </Text>
          <Text variant="body">{rfq.destinationAddress.formattedAddress}</Text>
        </View>

        <View style={[styles.section, { borderColor: colors.border }]}>
          <Text variant="caption" style={[styles.sectionLabel, { color: colors.text }]}>
            MOVER
          </Text>
          {acceptedBid ? (
            <>
              <Text variant="body" style={styles.moverName}>
                {acceptedBid.moverName}
              </Text>
              <Text style={{ color: colors.primary, fontWeight: '700' }}>
                {formatBidPrice(acceptedBid)}
              </Text>
            </>
          ) : (
            <Text variant="body" style={{ opacity: 0.7 }}>
              Mover details pending
            </Text>
          )}
        </View>

        <View style={styles.actionsRow}>
          <Button title="Call" onPress={handleCall} variant="outline" style={styles.actionButton} />
          <Button title="Message" onPress={handleMessage} style={styles.actionButton} />
        </View>

        <View style={styles.actionsRow}>
          {acceptedBid && (
            <Button
              title="View Mover Reviews"
              variant="outline"
              style={styles.actionButton}
              onPress={() =>
                router.push({
                  pathname: '/(app)/mover-reviews',
                  params: {
                    moverId: acceptedBid.moverId,
                    returnTo: '/(app)/move-details',
                    returnParams: JSON.stringify({ rfqId }),
                  },
                })
              }
            />
          )}
          <Button
            title="Rate Your Move"
            style={styles.actionButton}
            // NOTE: the backend's review feature keys off `moves.id` (the
            // verified booking entity), not the RFQ — but the RN app has no
            // separate "Move" concept client-side yet (see `useAcceptedBid`),
            // so `rfq.id` is used as a stand-in until a real Move
            // entity/endpoint is exposed here. Swap this for the real
            // `moveId` once that lands.
            onPress={() => router.push({ pathname: '/(app)/rate-move', params: { moveId: rfq.id } })}
          />
        </View>
      </ScrollView>
    </Container>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    gap: SPACING.sm,
    paddingBottom: SPACING.xl,
  },
  badge: {
    alignSelf: 'flex-start',
    borderRadius: 16,
    paddingVertical: SPACING.xs / 2,
    paddingHorizontal: SPACING.sm,
    marginBottom: SPACING.xs,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: FONT_SIZES.xs,
    fontWeight: '800',
  },
  section: {
    borderWidth: 1,
    borderRadius: 12,
    padding: SPACING.md,
    gap: SPACING.xs / 2,
    marginTop: SPACING.sm,
  },
  sectionLabel: {
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: SPACING.xs / 2,
    opacity: 0.6,
  },
  moverName: {
    fontWeight: '700',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.md,
  },
  actionButton: {
    flex: 1,
  },
});
