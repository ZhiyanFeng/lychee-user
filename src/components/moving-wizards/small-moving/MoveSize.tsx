import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// Pixel-mandated palette for this screen specifically (matches the "What
// Are You Moving?" mockup exactly), mirroring `Locations`/`Schedule`'s own
// ACCENT/CARD_BORDER constants so every step of the Small Moving wizard
// reads as one consistent design language.
const ACCENT = '#0066FF';
const ACCENT_BG = '#EFF6FF';
const CARD_BORDER = '#E2E8F0';
const TEXT_PRIMARY = '#0F172A';
const TEXT_MUTED = '#64748B';
const DESCRIPTION_TEXT = '#475569';
const ICON_BADGE_BG_ACTIVE = '#DBEAFE';
const ICON_BADGE_BG_INACTIVE = '#F1F5F9';
const CHECK_CIRCLE_BORDER = '#CBD5E1';
const CALLOUT_BG = '#F1F5F9';
const CALLOUT_TITLE = '#334155';
const CALLOUT_ICON = '#475569';

// Small Moving only ever submits `roomsToMove` as 0 or 1 — any other value
// is a 400 from the backend for this service. Each card's copy/icon lives
// alongside its `value`/`label` here so the selection UI and the backend
// payload mapping can never drift apart.
const CARDS: {
  value: number;
  label: string;
  description: string;
  tagline: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    value: 0,
    label: 'Few Specific Items',
    description: '1–5 individual items like a sofa, mattress, desk, or appliance.',
    tagline: 'Best for single pieces or store pickups',
    icon: 'cube-outline',
  },
  {
    value: 1,
    label: 'Single Room / Dorm',
    description: 'Bedroom furniture plus 5–15 boxes or storage bins.',
    tagline: 'Fits a bed frame, dresser, desk & personal items',
    icon: 'bed-outline',
  },
];

// Exported so `ReviewSubmit` can map the stored `roomsToMove` number back
// to the same label without duplicating this list.
export const SMALL_MOVING_ROOMS_TO_MOVE_OPTIONS: { label: string; value: number }[] = CARDS.map(
  ({ value, label }) => ({ value, label })
);

interface MoveSizeProps {
  value: number | null;
  onSelectRoomsToMove: (value: number) => void;
  /**
   * Redirects the whole wizard to Residential Moving instead — handled by
   * the parent (`SmallMovingWizardScreen`) since it owns navigation/Redux
   * dispatch, same division of responsibility as `useWizardStepExit`'s
   * `onBack`/`onClose`.
   */
  onSwitchToResidential: () => void;
}

/**
 * Step 1 of `SmallMovingWizardScreen`: lets the customer pick what kind of
 * small move this is — directly the RFQ-level `roomsToMove` field (not a
 * per-address property type) — via two rich, self-explanatory selection
 * cards (icon, title, description, tagline) rather than a plain pill row,
 * plus a muted callout redirecting customers who actually need a full
 * Residential move to that wizard instead. Only offers the two values the
 * backend accepts for the Small Moving service (0 = few specific items,
 * 1 = single room/dorm), so the UI can't produce an invalid value by
 * construction.
 */
export function MoveSize({ value, onSelectRoomsToMove, onSwitchToResidential }: MoveSizeProps) {
  return (
    <View>
      <Text style={styles.heading}>Tell us what you're moving</Text>
      <Text style={styles.subheading}>We'll tailor your items list and truck size next.</Text>

      <View style={styles.cardStack}>
        {CARDS.map((card) => {
          const selected = card.value === value;
          return (
            <Pressable
              key={card.value}
              onPress={() => onSelectRoomsToMove(card.value)}
              style={[styles.card, selected ? styles.cardSelected : styles.cardUnselected]}
            >
              <View style={styles.cardTopRow}>
                <View
                  style={[
                    styles.iconBadge,
                    selected ? styles.iconBadgeSelected : styles.iconBadgeUnselected,
                  ]}
                >
                  <Ionicons name={card.icon} size={24} color={selected ? ACCENT : TEXT_MUTED} />
                </View>
                <View
                  style={[
                    styles.checkCircle,
                    selected ? styles.checkCircleSelected : styles.checkCircleUnselected,
                  ]}
                >
                  {selected && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                </View>
              </View>
              <Text style={styles.cardTitle}>{card.label}</Text>
              <Text style={styles.cardDescription}>{card.description}</Text>
              <Text style={styles.cardTagline}>{card.tagline}</Text>
            </Pressable>
          );
        })}
      </View>

      <Pressable onPress={onSwitchToResidential} style={styles.callout}>
        <Ionicons name="home-outline" size={20} color={CALLOUT_ICON} />
        <View style={styles.calloutTextCol}>
          <Text style={styles.calloutTitle}>Need to move a full apartment or house?</Text>
          <Text style={styles.calloutAction}>Switch to Residential Moving →</Text>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  heading: {
    fontSize: 20,
    fontWeight: '700',
    color: TEXT_PRIMARY,
    marginBottom: 4,
  },
  subheading: {
    fontSize: 14,
    color: TEXT_MUTED,
    marginBottom: 20,
  },
  cardStack: {
    gap: 14,
  },
  card: {
    borderRadius: 16,
    padding: 18,
    borderWidth: 1.5,
  },
  cardSelected: {
    backgroundColor: ACCENT_BG,
    borderColor: ACCENT,
  },
  cardUnselected: {
    backgroundColor: '#FFFFFF',
    borderColor: CARD_BORDER,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  iconBadge: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadgeSelected: {
    backgroundColor: ICON_BADGE_BG_ACTIVE,
  },
  iconBadgeUnselected: {
    backgroundColor: ICON_BADGE_BG_INACTIVE,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleSelected: {
    backgroundColor: ACCENT,
  },
  checkCircleUnselected: {
    borderWidth: 1.5,
    borderColor: CHECK_CIRCLE_BORDER,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: TEXT_PRIMARY,
    marginBottom: 4,
  },
  cardDescription: {
    fontSize: 14,
    color: DESCRIPTION_TEXT,
    marginBottom: 6,
  },
  cardTagline: {
    fontSize: 12,
    color: TEXT_MUTED,
  },
  callout: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: CALLOUT_BG,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    marginTop: 8,
  },
  calloutTextCol: {
    flex: 1,
  },
  calloutTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: CALLOUT_TITLE,
  },
  calloutAction: {
    fontSize: 13,
    fontWeight: '700',
    color: ACCENT,
    marginTop: 2,
  },
});
