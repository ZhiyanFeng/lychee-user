import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '../ui';

interface StatusStyle {
  background: string;
  text: string;
}

// `status` is a plain, backend-defined string (not a fixed TS enum) — new
// values can show up without a client update, so anything not in this map
// falls back to `DEFAULT_STYLE` below rather than throwing/looking broken.
const KNOWN_STATUS_STYLES: Record<string, StatusStyle> = {
  PENDING: { background: '#FEF3C7', text: '#92400E' },
  ACCEPTED: { background: '#DCFCE7', text: '#15803D' },
  REJECTED: { background: '#FEE2E2', text: '#B91C1C' },
  DECLINED: { background: '#FEE2E2', text: '#B91C1C' },
  WITHDRAWN: { background: '#F1F5F9', text: '#475569' },
};

const DEFAULT_STYLE: StatusStyle = { background: '#F1F5F9', text: '#475569' };

interface BidStatusBadgeProps {
  status: string;
}

/** Small pill badge for a bid's `status` — gracefully falls back to a
 * neutral style for any status string it doesn't recognize. */
export function BidStatusBadge({ status }: BidStatusBadgeProps) {
  const style = KNOWN_STATUS_STYLES[status?.toUpperCase?.()] ?? DEFAULT_STYLE;

  return (
    <View style={[styles.badge, { backgroundColor: style.background }]}>
      <Text style={[styles.text, { color: style.text }]}>{status || 'UNKNOWN'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: 16,
    paddingVertical: 3,
    paddingHorizontal: 8,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 11,
    fontWeight: '700',
  },
});
