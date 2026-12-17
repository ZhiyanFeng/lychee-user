import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '../ui';

interface HomeHeaderProps {
  onPressHelp: () => void;
  onPressNotifications: () => void;
  /** Unread notification count — omitted/0 hides the badge dot. Not wired
   * to real data yet (no notifications-list endpoint exists), but kept as
   * a prop so a future caller can pass a real count without touching this
   * component's layout. */
  unreadNotificationsCount?: number;
}

/**
 * Customer Home screen's top header bar: the app's brand wordmark on the
 * left, paired with a matched pair of circular Help & Support /
 * Notifications icon buttons on the right.
 */
export function HomeHeader({
  onPressHelp,
  onPressNotifications,
  unreadNotificationsCount = 0,
}: HomeHeaderProps) {
  return (
    <View style={styles.row}>
      <View style={styles.brandContainer}>
        <Text style={styles.brand} numberOfLines={1} ellipsizeMode="tail">
          Lychee Move
        </Text>
      </View>

      <View style={styles.iconGroup}>
        <TouchableOpacity
          style={styles.iconButton}
          onPress={onPressHelp}
          activeOpacity={0.7}
          accessibilityLabel="Help & Support"
        >
          <Ionicons name="help-circle-outline" size={20} color="#1E293B" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.iconButton}
          onPress={onPressNotifications}
          activeOpacity={0.7}
          accessibilityLabel="Notifications"
        >
          <Ionicons name="notifications-outline" size={20} color="#1E293B" />
          {unreadNotificationsCount > 0 ? <View style={styles.badge} /> : null}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    paddingBottom: 14,
  },
  brandContainer: {
    flex: 1,
    marginRight: 12,
  },
  brand: {
    fontSize: 23,
    fontWeight: '800',
    letterSpacing: -0.5,
    color: '#0F172A',
  },
  iconGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },
});

