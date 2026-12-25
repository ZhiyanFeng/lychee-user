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
const CHECK_CIRCLE_BORDER = '#CBD5E1';
const CALLOUT_BG = '#F1F5F9';
const CALLOUT_TITLE = '#334155';
const CALLOUT_ICON = '#475569';
const PILL_BG = '#F1F5F9';
const CHECK_GREEN = '#10B981';
const CHECK_TEXT = '#334155';

// Small Moving only ever submits `roomsToMove` as 0 or 1 — any other value
// is a 400 from the backend for this service. Each card's copy/icon/
// "Typical Setup" preview content all live alongside its `value` here so
// the selection UI, the preview card, and the backend payload mapping can
// never drift apart.
const CARDS: {
  value: number;
  label: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconColorUnselected: string;
  iconBgUnselected: string;
  setupLabel: string;
  vehicleLabel: string;
  checklist: string[];
}[] = [
  {
    value: 0,
    label: 'Few Specific Items',
    subtitle: '1–5 individual items (sofa, mattress, desk, or appliance)',
    icon: 'cube-outline',
    iconColorUnselected: '#D97706',
    iconBgUnselected: '#FEF3C7',
    setupLabel: 'TYPICAL SETUP FOR FEW SPECIFIC ITEMS',
    vehicleLabel: 'Cargo Van / Pickup',
    checklist: [
      'Great for store pickups, Marketplace finds, or single appliances',
      'Select exact furniture & appliance pieces in Step 3',
      'Includes moving blankets, straps & basic floor protection',
    ],
  },
  {
    value: 1,
    label: 'Single Room / Dorm',
    subtitle: 'Bedroom furniture + 5–15 boxes or storage bins',
    icon: 'bed-outline',
    iconColorUnselected: '#64748B',
    iconBgUnselected: '#F1F5F9',
    setupLabel: 'TYPICAL SETUP FOR SINGLE ROOM / DORM',
    vehicleLabel: 'Cargo Van / 10ft Truck',
    checklist: [
      'Fits a bed frame, mattress, dresser, desk & up to 15 boxes',
      'Ideal for student dorms, basement suites, or shared rooms',
      'Includes moving blankets, straps & basic floor protection',
    ],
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
 * per-address property type) — via two compact horizontal selection rows
 * (icon, title, 2-line subtitle, radio indicator), a dynamic "Typical
 * Setup" preview card (vehicle/crew pills + 3 reassurance checkmarks) that
 * updates to match whichever option is selected, and a muted callout
 * redirecting customers who actually need a full Residential move to that
 * wizard instead. Only offers the two values the backend accepts for the
 * Small Moving service (0 = few specific items, 1 = single room/dorm), so
 * the UI can't produce an invalid value by construction.
 */
export function MoveSize({ value, onSelectRoomsToMove, onSwitchToResidential }: MoveSizeProps) {
  const selectedCard = CARDS.find((card) => card.value === value) ?? null;

  return (
    <View>
      <Text style={styles.heading}>Tell us what you're moving</Text>
      <Text style={styles.subheading}>Select a scope to tailor your items list and vehicle.</Text>

      <View style={styles.cardStack}>
        {CARDS.map((card) => {
          const selected = card.value === value;
          return (
            <Pressable
              key={card.value}
              onPress={() => onSelectRoomsToMove(card.value)}
              style={[styles.card, selected ? styles.cardSelected : styles.cardUnselected]}
            >
              <View
                style={[
                  styles.iconBadge,
                  { backgroundColor: selected ? '#DBEAFE' : card.iconBgUnselected },
                ]}
              >
                <Ionicons
                  name={card.icon}
                  size={24}
                  color={selected ? ACCENT : card.iconColorUnselected}
                />
              </View>

              <View style={styles.cardTextCol}>
                <Text style={styles.cardTitle}>{card.label}</Text>
                <Text style={styles.cardSubtitle}>{card.subtitle}</Text>
              </View>

              <View
                style={[
                  styles.radio,
                  selected ? styles.radioSelected : styles.radioUnselected,
                ]}
              >
                {selected && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
              </View>
            </Pressable>
          );
        })}
      </View>

      {selectedCard && (
        <View style={styles.setupCard}>
          <Text style={styles.setupLabel}>{selectedCard.setupLabel}</Text>

          <View style={styles.pillRow}>
            <View style={styles.pill}>
              <Ionicons name="car-outline" size={14} color={TEXT_MUTED} />
              <Text style={styles.pillText}>{selectedCard.vehicleLabel}</Text>
            </View>
            <View style={styles.pill}>
              <Ionicons name="people-outline" size={14} color={TEXT_MUTED} />
              <Text style={styles.pillText}>1–2 Movers</Text>
            </View>
          </View>

          <View style={styles.checklist}>
            {selectedCard.checklist.map((line) => (
              <View key={line} style={styles.checklistRow}>
                <Ionicons name="checkmark-circle" size={16} color={CHECK_GREEN} />
                <Text style={styles.checklistText}>{line}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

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
    fontSize: 22,
    fontWeight: '700',
    color: TEXT_PRIMARY,
    marginBottom: 4,
  },
  subheading: {
    fontSize: 14,
    color: TEXT_MUTED,
    marginBottom: 16,
  },
  cardStack: {
    gap: 12,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 16,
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
  iconBadge: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTextCol: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: TEXT_PRIMARY,
    marginBottom: 2,
  },
  cardSubtitle: {
    fontSize: 13,
    lineHeight: 18,
    color: TEXT_MUTED,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    backgroundColor: ACCENT,
  },
  radioUnselected: {
    borderWidth: 1.5,
    borderColor: CHECK_CIRCLE_BORDER,
  },
  setupCard: {
    marginTop: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    padding: 16,
  },
  setupLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: TEXT_MUTED,
  },
  pillRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: PILL_BG,
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
    color: TEXT_MUTED,
  },
  checklist: {
    marginTop: 14,
    gap: 10,
  },
  checklistRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  checklistText: {
    flex: 1,
    fontSize: 13,
    color: CHECK_TEXT,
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
    marginTop: 14,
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
