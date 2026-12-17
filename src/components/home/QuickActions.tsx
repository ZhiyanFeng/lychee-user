import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '../ui';

interface QuickActionsProps {
  onPressNewBooking: () => void;
  onPressChat: () => void;
}

/**
 * Home screen's "Quick Actions" section — left-aligned white cards with
 * tinted icon badges (consumer-marketplace style), trimmed to the two
 * actions that still apply (`New Booking`, `Chat`) since `Track Move`/
 * `History`/`Support` are now covered elsewhere (Bookings tab, Help modal).
 */
export function QuickActions({ onPressNewBooking, onPressChat }: QuickActionsProps) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Quick Actions</Text>

      <View style={styles.actionGrid}>
        <TouchableOpacity style={styles.actionCard} onPress={onPressNewBooking} activeOpacity={0.7}>
          <View style={[styles.iconBadge, { backgroundColor: '#DBEAFE' }]}>
            <Ionicons name="cube-outline" size={20} color="#2563EB" />
          </View>
          <Text style={styles.actionTitle}>New Booking</Text>
          <Text style={styles.actionDescription}>Schedule a move</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionCard} onPress={onPressChat} activeOpacity={0.7}>
          <View style={[styles.iconBadge, { backgroundColor: '#CCFBF1' }]}>
            <Ionicons name="chatbubbles-outline" size={20} color="#0D9488" />
          </View>
          <Text style={styles.actionTitle}>Chat</Text>
          <Text style={styles.actionDescription}>Message your movers</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {},
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 10,
  },
  actionGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  actionCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    alignItems: 'flex-start',
    gap: 6,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  actionDescription: {
    fontSize: 12,
    color: '#64748B',
  },
});
